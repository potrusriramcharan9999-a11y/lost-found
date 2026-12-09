import { Router } from 'express';
import { db, parseJsonSafe, serializePublicReport } from '../db.js';
import {
  ALLOWED_CATEGORIES,
  cleanText,
  generateId,
  validateReportPayload,
} from '../utils/validation.js';
import {
  enrichMatchRow,
  serializeRecoveryEvent,
} from '../utils/serializers.js';
import {
  persistUploadBinary,
  resolveUploadFilePath,
  uploadMiddleware,
} from '../utils/uploadConfig.js';
import { runVisionAgent } from '../agents/visionAgent.js';
import {
  orchestrateFullMatchScan,
  orchestrateReportSubmission,
} from '../agents/orchestrator.js';

const router = Router();

/**
 * Uploads an image and runs Agent 1 (Vision Agent) to extract structured attributes.
 */
router.post('/vision/analyze', (req, res) => {
  uploadMiddleware.single('image')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Image upload failed.' });
    }
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please attach a JPEG, PNG, or WebP photograph.' });
      }
      persistUploadBinary(file.filename, file.mimetype, file.path);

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

/**
 * Lists public lost/found reports with optional type, category, zone, status, and search filters.
 */
router.get('/reports', (req, res) => {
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

/**
 * Returns a single public report along with its matched investigations and timeline events.
 */
router.get('/reports/:id', (req, res) => {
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
    .map(serializeRecoveryEvent);

  res.json({
    report: serializePublicReport(row),
    matches,
    recoveryEvents,
  });
});

/**
 * Registers a new lost or found report and invokes the multi-agent submission orchestrator.
 */
router.post('/reports', (req, res) => {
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

/**
 * Allows manual editing of visual traits after submission and triggers a discovery re-scan.
 */
router.patch('/reports/:id/analysis', (req, res) => {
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

/**
 * Re-runs Agent 1 (Vision Agent) on an existing report's stored photograph.
 */
router.post('/reports/:id/reanalyze', async (req, res) => {
  const existing = db.prepare('SELECT * FROM reports WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Report not found.' });
  }
  if (!existing.image_url || !existing.image_url.startsWith('/uploads/')) {
    return res.status(400).json({ error: 'No uploaded photograph is attached to this report.' });
  }

  const resolved = resolveUploadFilePath(existing.image_url);
  if (!resolved) {
    return res.status(404).json({ error: 'Image file could not be found on disk or in database.' });
  }

  const visionTrace = await runVisionAgent({
    filePath: resolved.fullPath,
    mimeType: existing.image_mime || 'image/jpeg',
    originalName: resolved.filename,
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

export default router;
