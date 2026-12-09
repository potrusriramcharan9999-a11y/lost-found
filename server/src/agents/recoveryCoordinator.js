import { db } from '../db.js';
import { cleanText, generateId, VALID_STAGE_TRANSITIONS } from '../utils/validation.js';

/**
 * Agent 5 — Recovery Coordinator
 * Enforces valid workflow transitions, logs timestamped recovery history, and coordinates handovers.
 */
export function recordRecoveryEvent({
  matchId = '',
  reportId = '',
  stage,
  title,
  notes,
  handoverLocation = '',
  handoverTime = '',
  handoverCode = '',
  actor = 'Recovery Coordinator',
  isDemo = false,
}) {
  const id = generateId('REC');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO recovery_events (
      id, match_id, report_id, stage, title, notes,
      handover_location, handover_time, handover_code, actor, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    matchId,
    reportId,
    stage,
    cleanText(title, 120),
    cleanText(notes, 400),
    cleanText(handoverLocation, 140),
    cleanText(handoverTime, 80),
    cleanText(handoverCode, 24),
    cleanText(actor, 80),
    isDemo ? 1 : 0,
    now
  );
  return { id, stage, title, notes, handoverLocation, handoverTime, handoverCode, actor, createdAt: now };
}

export function transitionMatchWorkflow({
  matchId,
  targetStage,
  title,
  notes,
  handoverLocation = '',
  handoverTime = '',
  actor = 'Recovery Coordinator',
}) {
  const startedAt = Date.now();
  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
  if (!match) {
    throw new Error(`Match ${matchId} not found.`);
  }

  const currentStage = match.status === 'active' ? 'matched' : match.status;
  const allowed = VALID_STAGE_TRANSITIONS[currentStage] || [];
  if (currentStage !== targetStage && !allowed.includes(targetStage)) {
    throw new Error(
      `Invalid recovery transition from "${currentStage}" to "${targetStage}". Allowed: ${
        allowed.join(', ') || 'none'
      }.`
    );
  }

  const now = new Date().toISOString();
  const handoverCode =
    targetStage === 'handover_arranged' ? generateId('FND') : '';

  db.prepare('UPDATE matches SET status = ?, updated_at = ? WHERE id = ?').run(
    targetStage,
    now,
    matchId
  );

  // Sync both linked reports to reflect the active recovery stage
  db.prepare('UPDATE reports SET status = ?, updated_at = ? WHERE id IN (?, ?)').run(
    targetStage,
    now,
    match.lost_report_id,
    match.found_report_id
  );

  const event = recordRecoveryEvent({
    matchId,
    reportId: match.lost_report_id,
    stage: targetStage,
    title,
    notes,
    handoverLocation,
    handoverTime,
    handoverCode,
    actor,
    isDemo: Boolean(match.is_demo),
  });

  return {
    status: 'completed',
    durationMs: Date.now() - startedAt,
    inputSummary: `Transition match ${matchId}: ${currentStage} -> ${targetStage}`,
    outputSummary: handoverCode
      ? `Updated status to ${targetStage}; issued pickup code ${handoverCode}`
      : `Updated status of match ${matchId} and linked reports to ${targetStage}`,
    event,
    match,
  };
}
