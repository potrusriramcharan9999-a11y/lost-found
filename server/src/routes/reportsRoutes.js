import { Router } from 'express';
import { db, parseJsonSafe, serializePublicReport } from '../db.js';
import { validateReportPayload } from '../utils/validation.js';
import { enrichMatchRow, serializeRecoveryEvent } from '../utils/serializers.js';
import {
  applyReportVisionResult,
  createReportRecord,
  findPublicReports,
  updateReportManualTraits,
} from '../repositories/reportsRepository.js';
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
  res.json({ reports: findPublicReports(req.query) });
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

  const reportRow = createReportRecord(data);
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

  const updated = updateReportManualTraits(existing, req.body);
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

  const updated = applyReportVisionResult(existing.id, visionTrace.result);
  const scan = orchestrateFullMatchScan();
  res.json({
    report: serializePublicReport(updated),
    vision: visionTrace.result,
    scan,
  });
});

export default router;
