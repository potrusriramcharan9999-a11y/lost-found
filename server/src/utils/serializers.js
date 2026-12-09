import { db, parseJsonSafe, serializePublicReport } from '../db.js';

/**
 * Serializes a verification database row while strictly omitting finder secret answers.
 */
export function serializeVerification(row) {
  if (!row) return null;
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

/**
 * Enriches a match row with public lost/found reports and latest verification state.
 */
export function enrichMatchRow(m) {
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

/**
 * Serializes a recovery_events row for timeline responses.
 */
export function serializeRecoveryEvent(e) {
  return {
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
  };
}

/**
 * Serializes an agent_runs row for orchestrator telemetry responses.
 */
export function serializeAgentRun(r) {
  return {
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
  };
}

/**
 * Serializes an in-app notification database row.
 */
export function serializeNotification(n) {
  return {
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
  };
}
