import { Router } from 'express';
import { db } from '../db.js';
import {
  enrichMatchRow,
  serializeAgentRun,
  serializeRecoveryEvent,
  serializeVerification,
} from '../utils/serializers.js';
import { orchestrateFullMatchScan } from '../agents/orchestrator.js';

const router = Router();

/**
 * Lists qualified candidate matches with optional status and confidence tier filters.
 */
router.get('/matches', (req, res) => {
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

/**
 * Returns full investigation details for a match, including verifications, recovery events, and agent runs.
 */
router.get('/matches/:id', (req, res) => {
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
    .prepare(
      'SELECT * FROM recovery_events WHERE match_id = ? OR report_id IN (?, ?) ORDER BY created_at ASC'
    )
    .all(row.id, row.lost_report_id, row.found_report_id)
    .map(serializeRecoveryEvent);

  const agentRuns = db
    .prepare(
      'SELECT * FROM agent_runs WHERE related_match_id = ? OR related_report_id IN (?, ?) ORDER BY created_at DESC'
    )
    .all(row.id, row.lost_report_id, row.found_report_id)
    .map(serializeAgentRun);

  res.json({
    match: enriched,
    verifications,
    recoveryEvents,
    agentRuns,
  });
});

/**
 * Triggers a campus-wide Matching Agent sweep across all unresolved reports.
 */
router.post('/matches/scan', (_req, res) => {
  const result = orchestrateFullMatchScan();
  res.json(result);
});

export default router;
