import './env.js';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, parseJsonSafe, serializePublicReport } from './db.js';
import {
  ALLOWED_CATEGORIES,
  CAMPUS_ZONES,
  cleanText,
  generateId,
  validateReportPayload,
} from './utils/validation.js';
import { isGeminiConfigured, runVisionAgent } from './agents/visionAgent.js';
import {
  orchestrateFullMatchScan,
  orchestrateHandover,
  orchestrateRecoveryComplete,
  orchestrateReportSubmission,
  orchestrateVerificationReview,
  orchestrateVerificationStart,
  orchestrateVerificationSubmit,
} from './agents/orchestrator.js';
import { ensureDemoAssets } from './demoAssets.js';
import { seedDemoData } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');
const bundledUploadDir = path.join(serverRoot, 'uploads');
const uploadDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'findora-uploads')
  : bundledUploadDir;
const clientDistDir = path.resolve(serverRoot, '../client/dist');

fs.mkdirSync(uploadDir, { recursive: true });
if (!process.env.VERCEL) {
  ensureDemoAssets(uploadDir);
}
seedDemoData(false);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN
      ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim())
      : true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(uploadDir));
if (bundledUploadDir !== uploadDir) {
  app.use('/uploads', express.static(bundledUploadDir));
}
app.get('/uploads/:filename', (req, res, next) => {
  const safeName = path.basename(req.params.filename || '');
  const row = db
    .prepare('SELECT mime_type, data FROM uploads_store WHERE filename = ?')
    .get(safeName);
  if (!row) return next();
  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(Buffer.from(row.data));
});

// Strict image upload configuration
const ALLOWED_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || '.bin';
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    cb(null, `user-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      return cb(new Error('Only JPEG, PNG, and WebP photographs up to 5 MB are allowed.'));
    }
    cb(null, true);
  },
});

function serializeVerification(row) {
  if (!row) return null;
  // Security rule: NEVER include private clue answers in serialized output
  const questions = parseJsonSafe(row.questions_json, []).map((q) => ({
    id: q.id,
    question: q.question,
    clueType: q.clueType,
    hasSecretEvidence: Boolean(q.hasSecretEvidence),
  }));
  return {
    id: row.id,
    matchId: row.match_id,
    claimantName: row.claimant_name,
    questions,
    claimantAnswers: parseJsonSafe(row.claimant_answers_json, []),
    evaluation: parseJsonSafe(row.evaluation_json, {}),
    status: row.status,
    reviewerNote: row.reviewer_note || '',
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function enrichMatchRow(m) {
  const lostRow = db.prepare('SELECT * FROM reports WHERE id = ?').get(m.lost_report_id);
  const foundRow = db.prepare('SELECT * FROM reports WHERE id = ?').get(m.found_report_id);
  const latestVer = db
    .prepare('SELECT * FROM verifications WHERE match_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(m.id);

  return {
    id: m.id,
    lostReportId: m.lost_report_id,
    foundReportId: m.found_report_id,
    score: m.score,
    confidenceTier: m.confidence_tier,
    breakdown: parseJsonSafe(m.breakdown_json, []),
    matchingCharacteristics: parseJsonSafe(m.matching_characteristics, []),
    conflictingCharacteristics: parseJsonSafe(m.conflicting_characteristics, []),
    explanation: m.explanation,
    discoveredDirection: m.discovered_direction,
    status: m.status,
    isDemo: Boolean(m.is_demo),
    createdAt: m.created_at,
    updatedAt: m.updated_at,
    lostReport: serializePublicReport(lostRow),
    foundReport: serializePublicReport(foundRow),
    latestVerification: serializeVerification(latestVer),
  };
}

// Health & System Config
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    aiAvailable: isGeminiConfigured(),
    aiModel: isGeminiConfigured() ? process.env.GEMINI_MODEL || 'gemini-2.5-flash' : null,
    categories: ALLOWED_CATEGORIES,
    zones: CAMPUS_ZONES,
  });
});

// Dashboard / Workspace live metrics
app.get('/api/dashboard', (_req, res) => {
  const lostCount = db.prepare("SELECT COUNT(*) AS c FROM reports WHERE type = 'lost'").get().c;
  const foundCount = db.prepare("SELECT COUNT(*) AS c FROM reports WHERE type = 'found'").get().c;
  const matchesCount = db
    .prepare("SELECT COUNT(*) AS c FROM matches WHERE status != 'dismissed'")
    .get().c;
  const pendingVerificationsCount = db
    .prepare(
      "SELECT COUNT(*) AS c FROM verifications WHERE status IN ('awaiting_claimant', 'needs_review')"
    )
    .get().c;
  const recoveredCount = db
    .prepare("SELECT COUNT(*) AS c FROM matches WHERE status = 'recovered'")
    .get().c;
  const unreadNotificationsCount = db
    .prepare('SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0')
    .get().c;

  const recentMatches = db
    .prepare('SELECT * FROM matches ORDER BY created_at DESC LIMIT 6')
    .all()
    .map(enrichMatchRow);

  const recentAgentRuns = db
    .prepare('SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT 12')
    .all()
    .map((r) => ({
      id: r.id,
      workflowId: r.workflow_id,
      workflowName: r.workflow_name,
      agentName: r.agent_name,
      taskTitle: r.task_title,
      status: r.status,
      inputSummary: r.input_summary,
      outputSummary: r.output_summary,
      details: parseJsonSafe(r.details_json, {}),
      durationMs: r.duration_ms,
      relatedReportId: r.related_report_id,
      relatedMatchId: r.related_match_id,
      isDemo: Boolean(r.is_demo),
      createdAt: r.created_at,
    }));

  const recentNotifications = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 6')
    .all()
    .map((n) => ({
      id: n.id,
      eventType: n.event_type,
      title: n.title,
      message: n.message,
      recipientRole: n.recipient_role,
      relatedReportId: n.related_report_id,
      relatedMatchId: n.related_match_id,
      relatedVerificationId: n.related_verification_id,
      isRead: Boolean(n.is_read),
      isDemo: Boolean(n.is_demo),
      createdAt: n.created_at,
    }));

  res.json({
    metrics: {
      lostCount,
      foundCount,
      matchesCount,
      pendingVerificationsCount,
      recoveredCount,
      unreadNotificationsCount,
    },
    aiAvailable: isGeminiConfigured(),
    recentMatches,
    recentAgentRuns,
    recentNotifications,
  });
});

// Vision Detective Upload & Analysis (Agent 1)
app.post('/api/vision/analyze', (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please attach a JPEG, PNG, or WebP photograph.' });
      }
      const fileBuffer = fs.readFileSync(file.path);
      db.prepare(`
        INSERT OR REPLACE INTO uploads_store (filename, mime_type, data, created_at)
        VALUES (?, ?, ?, ?)
      `).run(file.filename, file.mimetype, fileBuffer, new Date().toISOString());

      const userHints = parseJsonSafe(req.body?.hints, {});
      const visionTrace = await runVisionAgent({
        filePath: file.path,
        mimeType: file.mimetype,
        originalName: file.originalname,
        userHints,
      });

      res.json({
        imageUrl: `/uploads/${file.filename}`,
        imageMime: file.mimetype,
        visionTrace: {
          status: visionTrace.status,
          durationMs: visionTrace.durationMs,
          inputSummary: visionTrace.inputSummary,
          outputSummary: visionTrace.outputSummary,
        },
        ...visionTrace.result,
      });
    } catch (error) {
      res.status(500).json({ error: error.message || 'Vision analysis failed.' });
    }
  });
});

// Reports CRUD & Search
app.get('/api/reports', (req, res) => {
  const { type, category, zone, status, q } = req.query;
  const clauses = [];
  const params = [];

  if (type === 'lost' || type === 'found') {
    clauses.push('type = ?');
    params.push(type);
  }
  if (category && category !== 'all') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (zone && zone !== 'all') {
    clauses.push('location_zone = ?');
    params.push(zone);
  }
  if (status && status !== 'all') {
    clauses.push('status = ?');
    params.push(status);
  }
  if (q && typeof q === 'string' && q.trim()) {
    const like = `%${q.trim()}%`;
    clauses.push(
      '(title LIKE ? OR description LIKE ? OR brand LIKE ? OR primary_color LIKE ? OR location_name LIKE ?)'
    );
    params.push(like, like, like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM reports ${where} ORDER BY created_at DESC`)
    .all(...params);

  res.json({ reports: rows.map(serializePublicReport) });
});

app.get('/api/reports/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Report not found.' });
  }
  const matches = db
    .prepare(
      'SELECT * FROM matches WHERE lost_report_id = ? OR found_report_id = ? ORDER BY score DESC'
    )
    .all(row.id, row.id)
    .map(enrichMatchRow);

  const recoveryEvents = db
    .prepare('SELECT * FROM recovery_events WHERE report_id = ? ORDER BY created_at ASC')
    .all(row.id)
    .map((e) => ({
      id: e.id,
      matchId: e.match_id,
      reportId: e.report_id,
      stage: e.stage,
      title: e.title,
      notes: e.notes,
      handoverLocation: e.handover_location,
      handoverTime: e.handover_time,
      handoverCode: e.handover_code,
      actor: e.actor,
      isDemo: Boolean(e.is_demo),
      createdAt: e.created_at,
    }));

  res.json({
    report: serializePublicReport(row),
    matches,
    recoveryEvents,
  });
});

app.post('/api/reports', (req, res) => {
  const { errors, data } = validateReportPayload(req.body);
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  const id = generateId(data.type === 'found' ? 'REP-F' : 'REP-L');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO reports (
      id, type, title, category, description, primary_color, secondary_colors,
      brand, shape, material, distinctive_features, location_name, location_zone,
      event_time, reporter_name, reporter_contact, image_url, image_mime,
      image_analysis_json, analysis_source, private_clues, status, is_demo,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reported', 0, ?, ?)
  `).run(
    id,
    data.type,
    data.title,
    data.category,
    data.description,
    data.primaryColor,
    JSON.stringify(data.secondaryColors),
    data.brand,
    data.shape,
    data.material,
    JSON.stringify(data.distinctiveFeatures),
    data.locationName,
    data.locationZone,
    data.eventTime,
    data.reporterName,
    data.reporterContact,
    data.imageUrl,
    data.imageMime,
    JSON.stringify(data.imageAnalysis),
    data.analysisSource,
    JSON.stringify(data.privateClues),
    now,
    now
  );

  const reportRow = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
  const orchestration = orchestrateReportSubmission({
    reportRow,
    visionTrace: req.body?.visionTrace || null,
  });

  res.status(201).json(orchestration);
});

// Allow users to correct visual traits after submission
app.patch('/api/reports/:id/analysis', (req, res) => {
  const existing = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Report not found.' });
  }

  const now = new Date().toISOString();
  const category = ALLOWED_CATEGORIES.includes(req.body?.category)
    ? req.body.category
    : existing.category;
  const primaryColor = cleanText(req.body?.primaryColor ?? existing.primary_color, 40);
  const brand = cleanText(req.body?.brand ?? existing.brand, 60);
  const material = cleanText(req.body?.material ?? existing.material, 60);
  const shape = cleanText(req.body?.shape ?? existing.shape, 60);
  const features = Array.isArray(req.body?.distinctiveFeatures)
    ? req.body.distinctiveFeatures.map((f) => cleanText(f, 100)).filter(Boolean)
    : parseJsonSafe(existing.distinctive_features, []);

  db.prepare(`
    UPDATE reports
    SET category = ?, primary_color = ?, brand = ?, material = ?, shape = ?,
        distinctive_features = ?, analysis_source = 'manual_edited', updated_at = ?
    WHERE id = ?
  `).run(
    category,
    primaryColor,
    brand,
    material,
    shape,
    JSON.stringify(features),
    now,
    existing.id
  );

  const updated = db.prepare('SELECT * FROM reports WHERE id = ?').get(existing.id);
  const scan = orchestrateFullMatchScan();
  res.json({ report: serializePublicReport(updated), scan });
});

app.post('/api/reports/:id/reanalyze', async (req, res) => {
  const existing = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Report not found.' });
  }
  if (!existing.image_url || !existing.image_url.startsWith('/uploads/')) {
    return res.status(400).json({ error: 'No uploaded photograph is attached to this report.' });
  }

  const filename = path.basename(existing.image_url);
  const fullPath = path.join(uploadDir, filename);
  if (!fs.existsSync(fullPath)) {
    const stored = db
      .prepare('SELECT data FROM uploads_store WHERE filename = ?')
      .get(filename);
    if (!stored) {
      return res.status(404).json({ error: 'Image file could not be found on disk or in database.' });
    }
    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(fullPath, Buffer.from(stored.data));
  }

  const visionTrace = await runVisionAgent({
    filePath: fullPath,
    mimeType: existing.image_mime || 'image/jpeg',
    originalName: filename,
    userHints: {
      title: existing.title,
      category: existing.category,
      primaryColor: existing.primary_color,
    },
  });

  const ext = visionTrace.result.extracted || {};
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE reports
    SET primary_color = CASE WHEN ? != '' THEN ? ELSE primary_color END,
        brand = CASE WHEN ? != '' THEN ? ELSE brand END,
        material = CASE WHEN ? != '' THEN ? ELSE material END,
        shape = CASE WHEN ? != '' THEN ? ELSE shape END,
        image_analysis_json = ?,
        analysis_source = ?,
        updated_at = ?
    WHERE id = ?
  `).run(
    ext.primaryColor || '',
    ext.primaryColor || '',
    ext.brand || '',
    ext.brand || '',
    ext.material || '',
    ext.material || '',
    ext.shape || '',
    ext.shape || '',
    JSON.stringify(visionTrace.result),
    visionTrace.result.analysisSource,
    now,
    existing.id
  );

  const updated = db.prepare('SELECT * FROM reports WHERE id = ?').get(existing.id);
  const scan = orchestrateFullMatchScan();
  res.json({
    report: serializePublicReport(updated),
    vision: visionTrace.result,
    scan,
  });
});

// Matches & Investigations
app.get('/api/matches', (req, res) => {
  const { status, tier } = req.query;
  const clauses = ["status != 'dismissed'"];
  const params = [];

  if (status && status !== 'all') {
    clauses.push('status = ?');
    params.push(status);
  }
  if (tier && tier !== 'all') {
    clauses.push('confidence_tier = ?');
    params.push(tier);
  }

  const rows = db
    .prepare(`SELECT * FROM matches WHERE ${clauses.join(' AND ')} ORDER BY score DESC, created_at DESC`)
    .all(...params);

  res.json({ matches: rows.map(enrichMatchRow) });
});

app.get('/api/matches/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
  if (!row) {
    return res.status(404).json({ error: 'Investigation match not found.' });
  }

  const enriched = enrichMatchRow(row);
  const verifications = db
    .prepare('SELECT * FROM verifications WHERE match_id = ? ORDER BY created_at DESC')
    .all(row.id)
    .map(serializeVerification);

  const recoveryEvents = db
    .prepare('SELECT * FROM recovery_events WHERE match_id = ? OR report_id IN (?, ?) ORDER BY created_at ASC')
    .all(row.id, row.lost_report_id, row.found_report_id)
    .map((e) => ({
      id: e.id,
      matchId: e.match_id,
      reportId: e.report_id,
      stage: e.stage,
      title: e.title,
      notes: e.notes,
      handoverLocation: e.handover_location,
      handoverTime: e.handover_time,
      handoverCode: e.handover_code,
      actor: e.actor,
      isDemo: Boolean(e.is_demo),
      createdAt: e.created_at,
    }));

  const agentRuns = db
    .prepare(
      'SELECT * FROM agent_runs WHERE related_match_id = ? OR related_report_id IN (?, ?) ORDER BY created_at DESC'
    )
    .all(row.id, row.lost_report_id, row.found_report_id)
    .map((r) => ({
      id: r.id,
      workflowId: r.workflow_id,
      workflowName: r.workflow_name,
      agentName: r.agent_name,
      taskTitle: r.task_title,
      status: r.status,
      inputSummary: r.input_summary,
      outputSummary: r.output_summary,
      details: parseJsonSafe(r.details_json, {}),
      durationMs: r.duration_ms,
      relatedReportId: r.related_report_id,
      relatedMatchId: r.related_match_id,
      isDemo: Boolean(r.is_demo),
      createdAt: r.created_at,
    }));

  res.json({
    match: enriched,
    verifications,
    recoveryEvents,
    agentRuns,
  });
});

app.post('/api/matches/scan', (_req, res) => {
  const result = orchestrateFullMatchScan();
  res.json(result);
});

// Ownership Verification (Agent 3)
app.get('/api/verifications', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM verifications ORDER BY created_at DESC')
    .all()
    .map((v) => {
      const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(v.match_id);
      return {
        ...serializeVerification(v),
        match: match ? enrichMatchRow(match) : null,
      };
    });
  res.json({ verifications: rows });
});

app.post('/api/verifications/start', (req, res) => {
  try {
    const matchId = cleanText(req.body?.matchId, 40);
    const claimantName = cleanText(req.body?.claimantName, 80);
    const claimantContact = cleanText(req.body?.claimantContact, 120);

    if (!matchId || claimantName.length < 2 || claimantContact.length < 3) {
      return res
        .status(400)
        .json({ error: 'matchId, claimantName, and claimantContact are required.' });
    }

    const result = orchestrateVerificationStart({
      matchId,
      claimantName,
      claimantContact,
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/verifications/:id/submit', async (req, res) => {
  try {
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const result = await orchestrateVerificationSubmit({
      verificationId: req.params.id,
      answers,
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/verifications/:id/review', (req, res) => {
  try {
    const decision = req.body?.decision;
    const reviewerNote = cleanText(req.body?.reviewerNote || '', 300);
    const result = orchestrateVerificationReview({
      verificationId: req.params.id,
      decision,
      reviewerNote,
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Recovery Coordination & Handover (Agent 5)
app.get('/api/recovery', (_req, res) => {
  const matches = db
    .prepare("SELECT * FROM matches WHERE status != 'dismissed' ORDER BY updated_at DESC")
    .all()
    .map((m) => {
      const enriched = enrichMatchRow(m);
      const events = db
        .prepare('SELECT * FROM recovery_events WHERE match_id = ? OR report_id IN (?, ?) ORDER BY created_at ASC')
        .all(m.id, m.lost_report_id, m.found_report_id)
        .map((e) => ({
          id: e.id,
          stage: e.stage,
          title: e.title,
          notes: e.notes,
          handoverLocation: e.handover_location,
          handoverTime: e.handover_time,
          handoverCode: e.handover_code,
          actor: e.actor,
          createdAt: e.created_at,
        }));
      return { ...enriched, events };
    });

  res.json({ cases: matches });
});

app.post('/api/recovery/:matchId/handover', (req, res) => {
  try {
    const handoverLocation = cleanText(req.body?.handoverLocation, 140);
    const handoverTime = cleanText(req.body?.handoverTime, 80);
    const notes = cleanText(req.body?.notes || '', 300);

    if (handoverLocation.length < 3 || handoverTime.length < 2) {
      return res
        .status(400)
        .json({ error: 'Handover campus location and time slot are required.' });
    }

    const event = orchestrateHandover({
      matchId: req.params.matchId,
      handoverLocation,
      handoverTime,
      notes,
    });
    res.json({ event });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/recovery/:matchId/complete', (req, res) => {
  try {
    const notes = cleanText(req.body?.notes || '', 300);
    const event = orchestrateRecoveryComplete({
      matchId: req.params.matchId,
      notes,
    });
    res.json({ event });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Notifications (Agent 4)
app.get('/api/notifications', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC')
    .all()
    .map((n) => ({
      id: n.id,
      eventType: n.event_type,
      title: n.title,
      message: n.message,
      recipientRole: n.recipient_role,
      relatedReportId: n.related_report_id,
      relatedMatchId: n.related_match_id,
      relatedVerificationId: n.related_verification_id,
      isRead: Boolean(n.is_read),
      isDemo: Boolean(n.is_demo),
      createdAt: n.created_at,
    }));

  const unreadCount = rows.filter((n) => !n.isRead).length;
  res.json({ notifications: rows, unreadCount });
});

app.patch('/api/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', (_req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1').run();
  res.json({ ok: true });
});

// Agent Execution Log
app.get('/api/agents/runs', (req, res) => {
  const limit = Math.min(100, Number(req.query.limit) || 40);
  const rows = db
    .prepare('SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT ?')
    .all(limit)
    .map((r) => ({
      id: r.id,
      workflowId: r.workflow_id,
      workflowName: r.workflow_name,
      agentName: r.agent_name,
      taskTitle: r.task_title,
      status: r.status,
      inputSummary: r.input_summary,
      outputSummary: r.output_summary,
      details: parseJsonSafe(r.details_json, {}),
      durationMs: r.duration_ms,
      relatedReportId: r.related_report_id,
      relatedMatchId: r.related_match_id,
      isDemo: Boolean(r.is_demo),
      createdAt: r.created_at,
    }));

  res.json({ runs: rows });
});

// Reset demo data for repeatable walkthroughs
app.post('/api/demo/reset', (_req, res) => {
  ensureDemoAssets(uploadDir);
  const resSeed = seedDemoData(true);
  res.json({ ok: true, ...resSeed });
});

// Serve built client in production if present
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `FINDORA server listening on http://0.0.0.0:${PORT} (Gemini Vision: ${
        isGeminiConfigured() ? 'enabled' : 'manual fallback mode'
      })`
    );
  });
}

export { app };
