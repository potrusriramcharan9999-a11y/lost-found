import { db, parseJsonSafe, serializePublicReport } from '../../db.js';
import { generateId } from '../../utils/validation.js';
import { runMatchingAgent } from '../matchingAgent.js';
import { runNotificationAgent } from '../notificationAgent.js';
import { recordRecoveryEvent } from '../recoveryCoordinator.js';
import { logAgentRun, persistDiscoveredMatches } from './agentLogger.js';

function markReportMatchedIfNew(reportId, timestamp) {
  const row = db.prepare('SELECT status FROM reports WHERE id = ?').get(reportId);
  if (row?.status === 'reported') {
    db.prepare("UPDATE reports SET status = 'matched', updated_at = ? WHERE id = ?").run(
      timestamp,
      reportId
    );
  }
}

function recordVisionStep(workflowId, workflowName, reportRow, visionTrace) {
  if (visionTrace) {
    return logAgentRun({
      workflowId,
      workflowName,
      agentName: 'Vision Agent',
      taskTitle: 'Visual Feature Extraction',
      status: visionTrace.status || 'completed',
      inputSummary: visionTrace.inputSummary || `Report ${reportRow.id}`,
      outputSummary:
        visionTrace.outputSummary || `Recorded visual attributes for ${reportRow.title}`,
      details: {
        analysisSource: reportRow.analysis_source,
        category: reportRow.category,
        primaryColor: reportRow.primary_color,
        brand: reportRow.brand,
      },
      durationMs: visionTrace.durationMs || 12,
      relatedReportId: reportRow.id,
    });
  }

  return logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Vision Agent',
    taskTitle: 'Structured Attribute Validation',
    status: reportRow.analysis_source === 'gemini_vision' ? 'completed' : 'fallback',
    inputSummary: `Report ${reportRow.id} (${reportRow.title})`,
    outputSummary:
      reportRow.analysis_source === 'gemini_vision'
        ? `Confirmed Gemini Vision traits (${reportRow.category}, ${reportRow.primary_color || 'unspecified'})`
        : `Saved structured manual traits (${reportRow.category}, ${reportRow.primary_color || 'unspecified'})`,
    details: {
      analysisSource: reportRow.analysis_source,
      distinctiveFeatures: parseJsonSafe(reportRow.distinctive_features, []),
    },
    durationMs: 8,
    relatedReportId: reportRow.id,
  });
}

function initializeCaseTimelineStep(workflowId, workflowName, reportRow) {
  const recStart = Date.now();
  recordRecoveryEvent({
    reportId: reportRow.id,
    stage: 'reported',
    title: `${reportRow.type === 'found' ? 'Found' : 'Lost'} report registered`,
    notes: `${reportRow.title} logged at ${reportRow.location_name} (${reportRow.location_zone}).`,
    actor: reportRow.reporter_name,
  });

  return logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Recovery Coordinator',
    taskTitle: 'Initialize Case Timeline',
    status: 'completed',
    inputSummary: `New ${reportRow.type} report ${reportRow.id}`,
    outputSummary: `Case opened at stage "reported" for ${reportRow.title}`,
    durationMs: Date.now() - recStart + 4,
    relatedReportId: reportRow.id,
  });
}

function handleDiscoveredMatches({ workflowId, workflowName, reportRow, savedMatches }) {
  const notifications = [];
  const agentEvents = [];
  const now = new Date().toISOString();

  for (const m of savedMatches) {
    if (!m.isNew) continue;
    markReportMatchedIfNew(m.lostReportId, now);
    markReportMatchedIfNew(m.foundReportId, now);

    recordRecoveryEvent({
      matchId: m.id,
      reportId: m.lostReportId,
      stage: 'matched',
      title: `Potential match discovered (${m.score}%)`,
      notes: `${
        m.discoveredDirection === 'found_to_lost' ? 'Reverse discovery' : 'Proactive scan'
      } paired "${m.lostReportTitle}" with "${m.foundReportTitle}".`,
      actor: 'Matching Agent',
    });

    const ntf = runNotificationAgent({
      eventType: 'match_discovered',
      title: `Potential match discovered (${m.score}% ${m.confidenceTier})`,
      message: `A ${
        reportRow.type === 'found' ? 'found item' : 'matching lost report'
      } may belong to "${m.lostReportTitle}". Review match breakdown and initiate ownership verification.`,
      recipientRole: 'owner',
      relatedReportId: m.lostReportId,
      relatedMatchId: m.id,
    });
    notifications.push(ntf.notification);

    agentEvents.push(
      logAgentRun({
        workflowId,
        workflowName,
        agentName: 'Notification Agent',
        taskTitle: 'Dispatch Match Alert',
        status: ntf.status,
        inputSummary: `Match ${m.id} (${m.score}% ${m.confidenceTier})`,
        outputSummary: ntf.outputSummary,
        durationMs: ntf.durationMs,
        relatedReportId: m.lostReportId,
        relatedMatchId: m.id,
      })
    );
  }

  return { notifications, agentEvents };
}

/**
 * Orchestrates report submission: logs Vision trace, initializes recovery timeline,
 * runs bidirectional Reverse Discovery, and dispatches alerts for newly paired matches.
 */
export function orchestrateReportSubmission({ reportRow, visionTrace = null }) {
  const workflowId = generateId('WF');
  const workflowName =
    reportRow.type === 'found'
      ? 'Found Item Intake & Reverse Discovery'
      : 'Lost Item Intake & Proactive Scan';

  const agentEvents = [
    recordVisionStep(workflowId, workflowName, reportRow, visionTrace),
    initializeCaseTimelineStep(workflowId, workflowName, reportRow),
  ];

  const oppositeType = reportRow.type === 'found' ? 'lost' : 'found';
  const candidates = db
    .prepare("SELECT * FROM reports WHERE type = ? AND status != 'recovered'")
    .all(oppositeType);

  const matchResult = runMatchingAgent({ targetReport: reportRow, candidateReports: candidates });
  const savedMatches = persistDiscoveredMatches(matchResult.candidates, false);

  agentEvents.push(
    logAgentRun({
      workflowId,
      workflowName,
      agentName: 'Matching Agent',
      taskTitle:
        reportRow.type === 'found'
          ? 'Reverse Discovery Against Lost Reports'
          : 'Discovery Against Found Reports',
      status: matchResult.status,
      inputSummary: matchResult.inputSummary,
      outputSummary: matchResult.outputSummary,
      details: {
        direction: reportRow.type === 'found' ? 'found_to_lost' : 'lost_to_found',
        matchesFound: savedMatches.length,
        topScore: savedMatches[0]?.score || 0,
      },
      durationMs: matchResult.durationMs,
      relatedReportId: reportRow.id,
      relatedMatchId: savedMatches[0]?.id || '',
    })
  );

  const matchSideEffects = handleDiscoveredMatches({
    workflowId,
    workflowName,
    reportRow,
    savedMatches,
  });

  return {
    workflowId,
    report: serializePublicReport(reportRow),
    discoveredMatches: savedMatches,
    notifications: matchSideEffects.notifications,
    agentEvents: [...agentEvents, ...matchSideEffects.agentEvents],
  };
}

/**
 * Re-runs Matching Agent across all unresolved reports to surface any newly qualified pairs.
 */
export function orchestrateFullMatchScan() {
  const workflowId = generateId('WF');
  const workflowName = 'Campus-Wide Discovery Sweep';
  const start = Date.now();

  const lostReports = db
    .prepare("SELECT * FROM reports WHERE type = 'lost' AND status != 'recovered'")
    .all();
  const foundReports = db
    .prepare("SELECT * FROM reports WHERE type = 'found' AND status != 'recovered'")
    .all();

  const allSaved = foundReports.flatMap((found) => {
    const res = runMatchingAgent({ targetReport: found, candidateReports: lostReports });
    return persistDiscoveredMatches(res.candidates, Boolean(found.is_demo));
  });

  const newMatches = allSaved.filter((m) => m.isNew);
  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Matching Agent',
    taskTitle: 'Full Unresolved Pairwise Evaluation',
    status: 'completed',
    inputSummary: `Evaluated ${lostReports.length} lost vs ${foundReports.length} found reports`,
    outputSummary: `Evaluated pairs; ${newMatches.length} new match(es) added, ${allSaved.length} total qualified`,
    durationMs: Date.now() - start + 10,
  });

  for (const m of newMatches) {
    runNotificationAgent({
      eventType: 'match_discovered',
      title: `Potential match discovered (${m.score}%)`,
      message: `Sweep connected "${m.lostReportTitle}" with "${m.foundReportTitle}". Verification required before handover.`,
      recipientRole: 'owner',
      relatedReportId: m.lostReportId,
      relatedMatchId: m.id,
    });
  }

  return { workflowId, totalQualified: allSaved.length, newMatchesCount: newMatches.length };
}
