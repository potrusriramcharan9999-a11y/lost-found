import './env.js';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { db, parseJsonSafe, serializePublicReport } from './db.js';
import {
  attachUser,
  clearAuthCookie,
  hashPassword,
  isGoogleOAuthConfigured,
  requireAuth,
  serializeUser,
  setAuthCookie,
  signAuthToken,
  verifyGoogleIdToken,
  verifyPassword,
} from './auth.js';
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
const uploadDir = path.join(serverRoot, 'uploads');
const clientDistDir = path.resolve(serverRoot, '../client/dist');

ensureDemoAssets(uploadDir);
seedDemoData(false);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(attachUser);
app.use('/uploads', express.static(uploadDir));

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
    claimantUserId: row.claimant_user_id || '',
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

function canParticipateInMatch(user, matchRow) {
  if (!user || !matchRow) return false;
  if (user.role === 'coordinator') return true;
  const lost = db.prepare('SELECT user_id FROM reports WHERE id = ?').get(matchRow.lost_report_id);
  const found = db.prepare('SELECT user_id FROM reports WHERE id = ?').get(matchRow.found_report_id);
  const ver = db
    .prepare('SELECT claimant_user_id FROM verifications WHERE match_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(matchRow.id);
  return (
    lost?.user_id === user.id ||
    found?.user_id === user.id ||
    ver?.claimant_user_id === user.id ||
    Boolean(matchRow.is_demo)
  );
}

// ============================================================================
// AUTHENTICATION & USER PROFILE ROUTES
// ============================================================================

app.get('/api/auth/config', (_req, res) => {
  res.json({
    googleEnabled: isGoogleOAuthConfigured(),
    googleClientId: isGoogleOAuthConfigured() ? process.env.GOOGLE_CLIENT_ID.trim() : '',
  });
});

app.post('/api/auth/register', (req, res) => {
  const name = cleanText(req.body?.name, 80);
  const email = cleanText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const id = generateId('USR');
  const now = new Date().toISOString();
  const { salt, hash } = hashPassword(password);

  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, password_salt, google_sub, avatar_url, role, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, NULL, '', 'user', ?, ?)
  `).run(id, name, email, hash, salt, now, now);

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  const user = serializeUser(userRow);
  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.status(201).json({ user, token });
});

app.post('/api/auth/login', (req, res) => {
  const email = cleanText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!userRow || !userRow.password_hash) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const valid = verifyPassword(password, userRow.password_salt, userRow.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = serializeUser(userRow);
  const token = signAuthToken(user);
  setAuthCookie(res, token);

  res.json({ user, token });
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const credential = req.body?.credential;
    const googleProfile = await verifyGoogleIdToken(credential);

    const now = new Date().toISOString();
    let userRow = db
      .prepare('SELECT * FROM users WHERE google_sub = ? OR email = ?')
      .get(googleProfile.googleSub, googleProfile.email);

    if (userRow) {
      db.prepare(`
        UPDATE users
        SET google_sub = COALESCE(google_sub, ?),
            avatar_url = CASE WHEN ? != '' THEN ? ELSE avatar_url END,
            updated_at = ?
        WHERE id = ?
      `).run(
        googleProfile.googleSub,
        googleProfile.avatarUrl,
        googleProfile.avatarUrl,
        now,
        userRow.id
      );
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userRow.id);
    } else {
      const id = generateId('USR');
      db.prepare(`
        INSERT INTO users (id, name, email, password_hash, password_salt, google_sub, avatar_url, role, created_at, updated_at)
        VALUES (?, ?, ?, '', '', ?, ?, 'user', ?, ?)
      `).run(
        id,
        cleanText(googleProfile.name, 80),
        googleProfile.email,
        googleProfile.googleSub,
        cleanText(googleProfile.avatarUrl, 300),
        now,
        now
      );
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    }

    const user = serializeUser(userRow);
    const token = signAuthToken(user);
    setAuthCookie(res, token);

    res.json({ user, token });
  } catch (error) {
    res.status(401).json({ error: error.message || 'Google authentication failed.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated.' });
  }
  res.json({ user: req.user });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const name = cleanText(req.body?.name, 80);
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const now = new Date().toISOString();

  if (name && name.length < 2) {
    return res.status(400).json({ error: 'Name must be at least 2 characters.' });
  }
  if (newPassword && newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }

  if (name) {
    db.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?').run(name, now, req.user.id);
  }
  if (newPassword) {
    const { salt, hash } = hashPassword(newPassword);
    db.prepare(
      'UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?'
    ).run(hash, salt, now, req.user.id);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: serializeUser(updated) });
});

app.get('/api/profile/summary', requireAuth, (req, res) => {
  const myReports = db
    .prepare('SELECT * FROM reports WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.id)
    .map(serializePublicReport);

  const myVerifications = db
    .prepare('SELECT * FROM verifications WHERE claimant_user_id = ? ORDER BY created_at DESC')
    .all(req.user.id)
    .map((v) => {
      const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(v.match_id);
      return {
        ...serializeVerification(v),
        match: match ? enrichMatchRow(match) : null,
      };
    });

  res.json({
    user: req.user,
    reports: myReports,
    verifications: myVerifications,
  });
});

// ============================================================================
// SYSTEM HEALTH & DASHBOARD
// ============================================================================

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    aiAvailable: isGeminiConfigured(),
    aiModel: isGeminiConfigured() ? process.env.GEMINI_MODEL || 'gemini-2.5-flash' : null,
    googleAuthAvailable: isGoogleOAuthConfigured(),
    categories: ALLOWED_CATEGORIES,
    zones: CAMPUS_ZONES,
  });
});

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

// ============================================================================
// VISION DETECTIVE (AGENT 1)
// ============================================================================

app.post('/api/vision/analyze', requireAuth, (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please attach a JPEG, PNG, or WebP photograph.' });
      }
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

// ============================================================================
// REPORTS CRUD & OWNERSHIP AUTHORIZATION
// ============================================================================

app.get('/api/reports', (req, res) => {
  const { type, category, zone, status, q, mine } = req.query;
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
  if (mine === 'true' && req.user) {
    clauses.push('user_id = ?');
    params.push(req.user.id);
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

app.post('/api/reports', requireAuth, (req, res) => {
  const { errors, data } = validateReportPayload({
    ...req.body,
    reporterName: req.body?.reporterName || req.user.name,
    reporterContact: req.body?.reporterContact || req.user.email,
  });
  if (errors.length > 0) {
    return res.status(400).json({ error: errors.join(' ') });
  }

  const id = generateId(data.type === 'found' ? 'REP-F' : 'REP-L');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO reports (
      id, user_id, type, title, category, description, primary_color, secondary_colors,
      brand, shape, material, distinctive_features, location_name, location_zone,
      event_time, reporter_name, reporter_contact, image_url, image_mime,
      image_analysis_json, analysis_source, private_clues, status, is_demo,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reported', 0, ?, ?)
  `).run(
    id,
    req.user.id,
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

app.patch('/api/reports/:id/analysis', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Report not found.' });
  }
  if (existing.user_id && existing.user_id !== req.user.id && req.user.role !== 'coordinator') {
    return res.status(403).json({ error: 'Only the report owner or coordinator can edit this report.' });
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

app.post('/api/reports/:id/reanalyze', requireAuth, async (req, res) => {
  const existing = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Report not found.' });
  }
  if (existing.user_id && existing.user_id !== req.user.id && req.user.role !== 'coordinator') {
    return res.status(403).json({ error: 'Only the report owner can re-run image analysis.' });
  }
  if (!existing.image_url || !existing.image_url.startsWith('/uploads/')) {
    return res.status(400).json({ error: 'No uploaded photograph is attached to this report.' });
  }

  const filename = path.basename(existing.image_url);
  const fullPath = path.join(uploadDir, filename);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Image file could not be found on disk.' });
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

// ============================================================================
// MATCHES & INVESTIGATIONS
// ============================================================================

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

app.post('/api/matches/scan', requireAuth, (_req, res) => {
  const result = orchestrateFullMatchScan();
  res.json(result);
});

// ============================================================================
// OWNERSHIP VERIFICATION (AGENT 3)
// ============================================================================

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

app.post('/api/verifications/start', requireAuth, (req, res) => {
  try {
    const matchId = cleanText(req.body?.matchId, 40);
    const claimantName = cleanText(req.body?.claimantName || req.user.name, 80);
    const claimantContact = cleanText(req.body?.claimantContact || req.user.email, 120);

    if (!matchId || claimantName.length < 2 || claimantContact.length < 3) {
      return res
        .status(400)
        .json({ error: 'matchId, claimantName, and claimantContact are required.' });
    }

    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }

    const foundReport = db.prepare('SELECT user_id FROM reports WHERE id = ?').get(match.found_report_id);
    if (
      foundReport?.user_id &&
      foundReport.user_id === req.user.id &&
      req.user.role !== 'coordinator'
    ) {
      return res
        .status(403)
        .json({ error: 'The finder of an item cannot initiate a claimant challenge on their own found report.' });
    }

    const result = orchestrateVerificationStart({
      matchId,
      claimantUserId: req.user.id,
      claimantName,
      claimantContact,
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/verifications/:id/submit', requireAuth, async (req, res) => {
  try {
    const ver = db.prepare('SELECT * FROM verifications WHERE id = ?').get(req.params.id);
    if (!ver) {
      return res.status(404).json({ error: 'Verification record not found.' });
    }
    if (
      ver.claimant_user_id &&
      ver.claimant_user_id !== req.user.id &&
      req.user.role !== 'coordinator'
    ) {
      return res
        .status(403)
        .json({ error: 'Only the claimant who opened this verification can submit answers.' });
    }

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

app.post('/api/verifications/:id/review', requireAuth, (req, res) => {
  try {
    const ver = db.prepare('SELECT * FROM verifications WHERE id = ?').get(req.params.id);
    if (!ver) {
      return res.status(404).json({ error: 'Verification record not found.' });
    }
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(ver.match_id);
    const foundReport = db
      .prepare('SELECT user_id FROM reports WHERE id = ?')
      .get(match?.found_report_id);

    if (
      foundReport?.user_id !== req.user.id &&
      req.user.role !== 'coordinator'
    ) {
      return res
        .status(403)
        .json({ error: 'Only the item finder or a recovery coordinator can manually review claims.' });
    }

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

// ============================================================================
// RECOVERY COORDINATION & HANDOVER (AGENT 5)
// ============================================================================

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

app.post('/api/recovery/:matchId/handover', requireAuth, (req, res) => {
  try {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (!canParticipateInMatch(req.user, match)) {
      return res.status(403).json({ error: 'Not authorized to schedule handover for this case.' });
    }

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

app.post('/api/recovery/:matchId/complete', requireAuth, (req, res) => {
  try {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.matchId);
    if (!match) {
      return res.status(404).json({ error: 'Match not found.' });
    }
    if (!canParticipateInMatch(req.user, match)) {
      return res.status(403).json({ error: 'Not authorized to close this recovery case.' });
    }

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

// ============================================================================
// NOTIFICATIONS & AGENT LOGS
// ============================================================================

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

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (_req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1').run();
  res.json({ ok: true });
});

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

app.post('/api/demo/reset', requireAuth, (_req, res) => {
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

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(
      `FINDORA server listening on http://localhost:${PORT} (Gemini Vision: ${
        isGeminiConfigured() ? 'enabled' : 'manual fallback mode'
      } | Google OAuth: ${isGoogleOAuthConfigured() ? 'enabled' : 'not configured'})`
    );
  });
}

export { app };
