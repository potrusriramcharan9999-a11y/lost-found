import { Router } from 'express';
import { db } from '../db.js';
import { cleanText } from '../utils/validation.js';
import { enrichMatchRow, serializeRecoveryEvent } from '../utils/serializers.js';
import {
  orchestrateHandover,
  orchestrateRecoveryComplete,
} from '../agents/orchestrator.js';

const router = Router();

/**
 * Lists all active and resolved recovery cases with their timeline events.
 */
router.get('/recovery', (_req, res) => {
  const matches = db
    .prepare("SELECT * FROM matches WHERE status != 'dismissed' ORDER BY updated_at DESC")
    .all()
    .map((m) => {
      const enriched = enrichMatchRow(m);
      const events = db
        .prepare(
          'SELECT * FROM recovery_events WHERE match_id = ? OR report_id IN (?, ?) ORDER BY created_at ASC'
        )
        .all(m.id, m.lost_report_id, m.found_report_id)
        .map(serializeRecoveryEvent);
      return { ...enriched, events };
    });

  res.json({ cases: matches });
});

/**
 * Schedules a verified campus handover and issues a confirmation pickup code.
 */
router.post('/recovery/:matchId/handover', (req, res) => {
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

/**
 * Completes the handover and marks the case and linked reports as recovered.
 */
router.post('/recovery/:matchId/complete', (req, res) => {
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

export default router;
