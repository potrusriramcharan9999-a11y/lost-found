import { db } from '../../db.js';
import { generateId } from '../../utils/validation.js';
import { runNotificationAgent } from '../notificationAgent.js';
import { transitionMatchWorkflow } from '../recoveryCoordinator.js';

/**
 * Persists an agent execution telemetry record in agent_runs.
 */
export function logAgentRun({
  workflowId,
  workflowName,
  agentName,
  taskTitle,
  status,
  inputSummary,
  outputSummary,
  details = {},
  durationMs = 0,
  relatedReportId = '',
  relatedMatchId = '',
  isDemo = false,
}) {
  const id = generateId('AGT');
  const now = new Date().toISOString();
  const safeDuration = Math.max(1, Math.round(durationMs));

  db.prepare(`
    INSERT INTO agent_runs (
      id, workflow_id, workflow_name, agent_name, task_title, status,
      input_summary, output_summary, details_json, duration_ms,
      related_report_id, related_match_id, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    workflowId,
    workflowName,
    agentName,
    taskTitle,
    status,
    inputSummary,
    outputSummary,
    JSON.stringify(details),
    safeDuration,
    relatedReportId,
    relatedMatchId,
    isDemo ? 1 : 0,
    now
  );

  return {
    id,
    workflowId,
    workflowName,
    agentName,
    taskTitle,
    status,
    inputSummary,
    outputSummary,
    details,
    durationMs: safeDuration,
    relatedReportId,
    relatedMatchId,
    createdAt: now,
  };
}

/**
 * Upserts qualified candidate match pairs while guaranteeing no duplicate (lost, found) pairs.
 */
export function persistDiscoveredMatches(candidates, isDemo = false) {
  const now = new Date().toISOString();
  const createdOrUpdated = [];

  for (const cand of candidates) {
    const existing = db
      .prepare('SELECT id, status FROM matches WHERE lost_report_id = ? AND found_report_id = ?')
      .get(cand.lostReportId, cand.foundReportId);

    if (existing) {
      db.prepare(`
        UPDATE matches
        SET score = ?, confidence_tier = ?, breakdown_json = ?,
            matching_characteristics = ?, conflicting_characteristics = ?,
            explanation = ?, updated_at = ?
        WHERE id = ?
      `).run(
        cand.score,
        cand.confidenceTier,
        JSON.stringify(cand.breakdown),
        JSON.stringify(cand.matchingCharacteristics),
        JSON.stringify(cand.conflictingCharacteristics),
        cand.explanation,
        now,
        existing.id
      );
      createdOrUpdated.push({ ...cand, id: existing.id, isNew: false });
    } else {
      const matchId = generateId('MAT');
      db.prepare(`
        INSERT INTO matches (
          id, lost_report_id, found_report_id, score, confidence_tier,
          breakdown_json, matching_characteristics, conflicting_characteristics,
          explanation, discovered_direction, status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
      `).run(
        matchId,
        cand.lostReportId,
        cand.foundReportId,
        cand.score,
        cand.confidenceTier,
        JSON.stringify(cand.breakdown),
        JSON.stringify(cand.matchingCharacteristics),
        JSON.stringify(cand.conflictingCharacteristics),
        cand.explanation,
        cand.discoveredDirection,
        isDemo ? 1 : 0,
        now,
        now
      );
      createdOrUpdated.push({ ...cand, id: matchId, isNew: true });
    }
  }

  return createdOrUpdated;
}

/**
 * Invokes Notification Agent and appends a corresponding agent_runs telemetry entry.
 */
export function notifyAndLog({
  workflowId,
  workflowName,
  taskTitle,
  inputSummary,
  notificationInput,
}) {
  const ntf = runNotificationAgent(notificationInput);
  const run = logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Notification Agent',
    taskTitle,
    status: ntf.status,
    inputSummary,
    outputSummary: ntf.outputSummary,
    durationMs: ntf.durationMs,
    relatedReportId: notificationInput.relatedReportId || '',
    relatedMatchId: notificationInput.relatedMatchId || '',
  });
  return { ntf, run };
}

/**
 * Transitions recovery stage via Recovery Coordinator and logs execution telemetry.
 */
export function transitionAndLog({
  workflowId,
  workflowName,
  taskTitle,
  transitionInput,
  details = {},
  relatedReportId = '',
}) {
  const recRes = transitionMatchWorkflow(transitionInput);
  const mergedDetails = recRes.event?.handoverCode
    ? { ...details, handoverCode: recRes.event.handoverCode }
    : details;
  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Recovery Coordinator',
    taskTitle,
    status: recRes.status,
    inputSummary: recRes.inputSummary,
    outputSummary: recRes.outputSummary,
    details: mergedDetails,
    durationMs: recRes.durationMs,
    relatedMatchId: transitionInput.matchId,
    relatedReportId,
  });
  return recRes;
}
