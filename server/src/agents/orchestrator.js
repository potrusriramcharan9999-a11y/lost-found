import { db, parseJsonSafe, serializePublicReport } from '../db.js';
import { generateId } from '../utils/validation.js';
import { runMatchingAgent } from './matchingAgent.js';
import {
  buildVerificationQuestions,
  runVerificationAgent,
} from './verificationAgent.js';
import { runNotificationAgent } from './notificationAgent.js';
import {
  recordRecoveryEvent,
  transitionMatchWorkflow,
} from './recoveryCoordinator.js';

function logAgentRun({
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
    Math.max(1, Math.round(durationMs)),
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
    durationMs: Math.max(1, Math.round(durationMs)),
    relatedReportId,
    relatedMatchId,
    createdAt: now,
  };
}

function persistDiscoveredMatches(candidates, isDemo = false) {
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
 * Orchestrates full workflow when a new lost or found report is submitted:
 * 1. Logs Vision Agent outcome
 * 2. Records initial Recovery Coordinator event ("reported")
 * 3. Triggers Matching Agent for bidirectional Reverse Discovery
 * 4. Updates recovery status for strong matches + invokes Notification Agent
 */
export function orchestrateReportSubmission({ reportRow, visionTrace = null }) {
  const workflowId = generateId('WF');
  const workflowName =
    reportRow.type === 'found'
      ? 'Found Item Intake & Reverse Discovery'
      : 'Lost Item Intake & Proactive Scan';
  const agentEvents = [];

  // Step 1: Vision Agent record
  if (visionTrace) {
    agentEvents.push(
      logAgentRun({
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
      })
    );
  } else {
    agentEvents.push(
      logAgentRun({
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
      })
    );
  }

  // Step 2: Recovery Coordinator records initial submission
  const recStart = Date.now();
  recordRecoveryEvent({
    reportId: reportRow.id,
    stage: 'reported',
    title: `${reportRow.type === 'found' ? 'Found' : 'Lost'} report registered`,
    notes: `${reportRow.title} logged at ${reportRow.location_name} (${reportRow.location_zone}).`,
    actor: reportRow.reporter_name,
  });
  agentEvents.push(
    logAgentRun({
      workflowId,
      workflowName,
      agentName: 'Recovery Coordinator',
      taskTitle: 'Initialize Case Timeline',
      status: 'completed',
      inputSummary: `New ${reportRow.type} report ${reportRow.id}`,
      outputSummary: `Case opened at stage "reported" for ${reportRow.title}`,
      durationMs: Date.now() - recStart + 4,
      relatedReportId: reportRow.id,
    })
  );

  // Step 3: Matching Agent bidirectional discovery
  const oppositeType = reportRow.type === 'found' ? 'lost' : 'found';
  const candidates = db
    .prepare("SELECT * FROM reports WHERE type = ? AND status != 'recovered'")
    .all(oppositeType);

  const matchResult = runMatchingAgent({
    targetReport: reportRow,
    candidateReports: candidates,
  });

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

  // Step 4: Transition status & trigger Notification Agent for newly discovered matches
  const createdNotifications = [];
  for (const m of savedMatches) {
    if (m.isNew) {
      // Transition reports still in 'reported' to 'matched'
      const lostRow = db.prepare('SELECT status FROM reports WHERE id = ?').get(m.lostReportId);
      const foundRow = db.prepare('SELECT status FROM reports WHERE id = ?').get(m.foundReportId);
      const now = new Date().toISOString();

      if (lostRow?.status === 'reported') {
        db.prepare("UPDATE reports SET status = 'matched', updated_at = ? WHERE id = ?").run(
          now,
          m.lostReportId
        );
      }
      if (foundRow?.status === 'reported') {
        db.prepare("UPDATE reports SET status = 'matched', updated_at = ? WHERE id = ?").run(
          now,
          m.foundReportId
        );
      }

      recordRecoveryEvent({
        matchId: m.id,
        reportId: m.lostReportId,
        stage: 'matched',
        title: `Potential match discovered (${m.score}%)`,
        notes: `${m.discoveredDirection === 'found_to_lost' ? 'Reverse discovery' : 'Proactive scan'} paired "${m.lostReportTitle}" with "${m.foundReportTitle}".`,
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
      createdNotifications.push(ntf.notification);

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
  }

  return {
    workflowId,
    report: serializePublicReport(reportRow),
    discoveredMatches: savedMatches,
    notifications: createdNotifications,
    agentEvents,
  };
}

/**
 * Re-runs Matching Agent across all unresolved reports to surface any new pairs.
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

  let allSaved = [];
  for (const found of foundReports) {
    const res = runMatchingAgent({
      targetReport: found,
      candidateReports: lostReports,
    });
    const saved = persistDiscoveredMatches(res.candidates, Boolean(found.is_demo));
    allSaved = allSaved.concat(saved);
  }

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

/**
 * Initiates ownership verification for a match without revealing private clues.
 */
export function orchestrateVerificationStart({
  matchId,
  claimantUserId = '',
  claimantName,
  claimantContact,
}) {
  const workflowId = generateId('WF');
  const workflowName = 'Ownership Verification Initiation';

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
  if (!match) throw new Error('Match not found.');

  const lostReport = db.prepare('SELECT * FROM reports WHERE id = ?').get(match.lost_report_id);
  const foundReport = db.prepare('SELECT * FROM reports WHERE id = ?').get(match.found_report_id);
  const privateClues = parseJsonSafe(foundReport?.private_clues, []);

  const questions = buildVerificationQuestions(foundReport, lostReport, privateClues);
  const verificationId = generateId('VER');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO verifications (
      id, match_id, claimant_user_id, claimant_name, claimant_contact, questions_json,
      claimant_answers_json, evaluation_json, status, reviewer_note, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, '[]', '{}', 'awaiting_claimant', '', 0, ?, ?)
  `).run(
    verificationId,
    matchId,
    claimantUserId,
    claimantName,
    claimantContact,
    JSON.stringify(questions),
    now,
    now
  );

  // Move recovery stage to verification_pending if currently matched/active
  if (match.status === 'active' || match.status === 'matched') {
    const recRes = transitionMatchWorkflow({
      matchId,
      targetStage: 'verification_pending',
      title: 'Ownership verification initiated',
      notes: `${claimantName} started verification for "${foundReport.title}".`,
      actor: 'Recovery Coordinator',
    });
    logAgentRun({
      workflowId,
      workflowName,
      agentName: 'Recovery Coordinator',
      taskTitle: 'Transition to Verification Pending',
      status: recRes.status,
      inputSummary: recRes.inputSummary,
      outputSummary: recRes.outputSummary,
      durationMs: recRes.durationMs,
      relatedMatchId: matchId,
      relatedReportId: lostReport.id,
    });
  }

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Verification Agent',
    taskTitle: 'Generate Privacy-Safe Verification Prompts',
    status: 'completed',
    inputSummary: `Match ${matchId}; ${privateClues.length} confidential finder clue(s)`,
    outputSummary: `Issued ${questions.length} non-leading verification question(s); private answers sealed`,
    durationMs: 14,
    relatedMatchId: matchId,
    relatedReportId: foundReport.id,
  });

  const ntf = runNotificationAgent({
    eventType: 'verification_requested',
    title: 'Ownership verification pending',
    message: `${claimantName} initiated an ownership verification check for "${foundReport.title}".`,
    recipientRole: 'owner',
    relatedMatchId: matchId,
    relatedReportId: foundReport.id,
    relatedVerificationId: verificationId,
  });

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Notification Agent',
    taskTitle: 'Alert Verification Pending',
    status: ntf.status,
    inputSummary: `Verification ${verificationId}`,
    outputSummary: ntf.outputSummary,
    durationMs: ntf.durationMs,
    relatedMatchId: matchId,
  });

  return {
    verificationId,
    matchId,
    status: 'awaiting_claimant',
    questions,
  };
}

/**
 * Evaluates claimant answers against sealed finder clues via Verification Agent.
 */
export async function orchestrateVerificationSubmit({ verificationId, answers }) {
  const workflowId = generateId('WF');
  const workflowName = 'Confidential Evidence Evaluation';

  const ver = db.prepare('SELECT * FROM verifications WHERE id = ?').get(verificationId);
  if (!ver) throw new Error('Verification record not found.');

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(ver.match_id);
  const lostReport = db.prepare('SELECT * FROM reports WHERE id = ?').get(match.lost_report_id);
  const foundReport = db.prepare('SELECT * FROM reports WHERE id = ?').get(match.found_report_id);

  const questions = parseJsonSafe(ver.questions_json, []);
  const privateClues = parseJsonSafe(foundReport?.private_clues, []);

  const agentResult = await runVerificationAgent({
    questions,
    privateClues,
    claimantAnswers: answers,
    lostReport,
    foundReport,
  });

  const evaluation = agentResult.evaluation;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE verifications
    SET claimant_answers_json = ?, evaluation_json = ?, status = ?, updated_at = ?
    WHERE id = ?
  `).run(
    JSON.stringify(answers),
    JSON.stringify(evaluation),
    evaluation.verdict,
    now,
    verificationId
  );

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Verification Agent',
    taskTitle: 'Compare Answers Against Sealed Evidence',
    status: agentResult.status,
    inputSummary: agentResult.inputSummary,
    outputSummary: agentResult.outputSummary,
    details: {
      verdict: evaluation.verdict,
      score: evaluation.score,
      evaluationSource: evaluation.evaluationSource,
    },
    durationMs: agentResult.durationMs,
    relatedMatchId: match.id,
    relatedReportId: foundReport.id,
  });

  if (evaluation.verdict === 'verified') {
    const recRes = transitionMatchWorkflow({
      matchId: match.id,
      targetStage: 'verified',
      title: 'Ownership verified',
      notes: `Claimant "${ver.claimant_name}" passed confidential verification (${evaluation.score}% alignment).`,
      actor: 'Verification Agent',
    });
    logAgentRun({
      workflowId,
      workflowName,
      agentName: 'Recovery Coordinator',
      taskTitle: 'Advance Case to Verified',
      status: recRes.status,
      inputSummary: recRes.inputSummary,
      outputSummary: recRes.outputSummary,
      durationMs: recRes.durationMs,
      relatedMatchId: match.id,
    });
  } else {
    recordRecoveryEvent({
      matchId: match.id,
      reportId: lostReport.id,
      stage: 'verification_pending',
      title:
        evaluation.verdict === 'needs_review'
          ? 'Verification flagged for manual review'
          : 'Verification unsuccessful',
      notes: evaluation.summary,
      actor: 'Verification Agent',
    });
  }

  const ntf = runNotificationAgent({
    eventType: 'verification_updated',
    title:
      evaluation.verdict === 'verified'
        ? 'Ownership verified'
        : evaluation.verdict === 'needs_review'
          ? 'Manual ownership review needed'
          : 'Verification check did not match',
    message:
      evaluation.verdict === 'verified'
        ? `Ownership confirmed for "${foundReport.title}". You may now arrange campus handover.`
        : evaluation.summary,
    recipientRole: 'all',
    relatedMatchId: match.id,
    relatedReportId: foundReport.id,
    relatedVerificationId: verificationId,
  });

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Notification Agent',
    taskTitle: 'Send Verification Result Alert',
    status: ntf.status,
    inputSummary: `Verdict: ${evaluation.verdict}`,
    outputSummary: ntf.outputSummary,
    durationMs: ntf.durationMs,
    relatedMatchId: match.id,
  });

  return {
    verificationId,
    status: evaluation.verdict,
    evaluation,
  };
}

/**
 * Manual coordinator/finder review when verification is uncertain.
 */
export function orchestrateVerificationReview({ verificationId, decision, reviewerNote }) {
  const workflowId = generateId('WF');
  const workflowName = 'Manual Ownership Review';

  const ver = db.prepare('SELECT * FROM verifications WHERE id = ?').get(verificationId);
  if (!ver) throw new Error('Verification not found.');
  if (decision !== 'verified' && decision !== 'rejected') {
    throw new Error('Decision must be "verified" or "rejected".');
  }

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(ver.match_id);
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE verifications
    SET status = ?, reviewer_note = ?, updated_at = ?
    WHERE id = ?
  `).run(decision, reviewerNote || '', now, verificationId);

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Verification Agent',
    taskTitle: 'Record Manual Review Decision',
    status: 'completed',
    inputSummary: `Manual review on ${verificationId}`,
    outputSummary: `Reviewer marked verification as ${decision.toUpperCase()}`,
    durationMs: 9,
    relatedMatchId: match.id,
  });

  if (decision === 'verified') {
    const recRes = transitionMatchWorkflow({
      matchId: match.id,
      targetStage: 'verified',
      title: 'Ownership verified via manual review',
      notes: reviewerNote || `Approved for claimant ${ver.claimant_name}.`,
      actor: 'Campus Desk Reviewer',
    });
    logAgentRun({
      workflowId,
      workflowName,
      agentName: 'Recovery Coordinator',
      taskTitle: 'Advance Case to Verified',
      status: recRes.status,
      inputSummary: recRes.inputSummary,
      outputSummary: recRes.outputSummary,
      durationMs: recRes.durationMs,
      relatedMatchId: match.id,
    });
  } else {
    const recRes = transitionMatchWorkflow({
      matchId: match.id,
      targetStage: 'matched',
      title: 'Claim rejected — returned to matched pool',
      notes: reviewerNote || 'Claimant could not verify private identifying evidence.',
      actor: 'Campus Desk Reviewer',
    });
    logAgentRun({
      workflowId,
      workflowName,
      agentName: 'Recovery Coordinator',
      taskTitle: 'Return Match to Pool',
      status: recRes.status,
      inputSummary: recRes.inputSummary,
      outputSummary: recRes.outputSummary,
      durationMs: recRes.durationMs,
      relatedMatchId: match.id,
    });
  }

  const ntf = runNotificationAgent({
    eventType: 'verification_updated',
    title: decision === 'verified' ? 'Ownership verified' : 'Claim declined after review',
    message:
      decision === 'verified'
        ? `Manual review approved ownership for ${ver.claimant_name}. Handover is ready to schedule.`
        : `Manual review declined claim on match ${match.id}.`,
    recipientRole: 'all',
    relatedMatchId: match.id,
    relatedVerificationId: verificationId,
  });

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Notification Agent',
    taskTitle: 'Notify Review Outcome',
    status: ntf.status,
    inputSummary: `Verification ${verificationId}`,
    outputSummary: ntf.outputSummary,
    durationMs: ntf.durationMs,
    relatedMatchId: match.id,
  });

  return { verificationId, status: decision };
}

export function orchestrateHandover({ matchId, handoverLocation, handoverTime, notes }) {
  const workflowId = generateId('WF');
  const workflowName = 'Campus Handover Coordination';

  const recRes = transitionMatchWorkflow({
    matchId,
    targetStage: 'handover_arranged',
    title: 'Handover arranged',
    notes: notes || `Scheduled campus handover at ${handoverLocation}.`,
    handoverLocation,
    handoverTime,
    actor: 'Recovery Coordinator',
  });

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Recovery Coordinator',
    taskTitle: 'Schedule Safe Campus Handover',
    status: recRes.status,
    inputSummary: recRes.inputSummary,
    outputSummary: recRes.outputSummary,
    details: {
      handoverLocation,
      handoverTime,
      handoverCode: recRes.event.handoverCode,
    },
    durationMs: recRes.durationMs,
    relatedMatchId: matchId,
  });

  const ntf = runNotificationAgent({
    eventType: 'handover_arranged',
    title: 'Handover arranged',
    message: `Meet at ${handoverLocation} (${handoverTime}). Present pickup code ${recRes.event.handoverCode} to complete recovery.`,
    recipientRole: 'all',
    relatedMatchId: matchId,
  });

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Notification Agent',
    taskTitle: 'Send Handover Instructions',
    status: ntf.status,
    inputSummary: `Match ${matchId}`,
    outputSummary: ntf.outputSummary,
    durationMs: ntf.durationMs,
    relatedMatchId: matchId,
  });

  return recRes.event;
}

export function orchestrateRecoveryComplete({ matchId, notes }) {
  const workflowId = generateId('WF');
  const workflowName = 'Case Closure & Recovery Confirmation';

  const recRes = transitionMatchWorkflow({
    matchId,
    targetStage: 'recovered',
    title: 'Item successfully recovered',
    notes: notes || 'Owner confirmed possession and signed off on campus handover.',
    actor: 'Recovery Coordinator',
  });

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Recovery Coordinator',
    taskTitle: 'Finalize Recovery & Close Reports',
    status: recRes.status,
    inputSummary: recRes.inputSummary,
    outputSummary: recRes.outputSummary,
    durationMs: recRes.durationMs,
    relatedMatchId: matchId,
  });

  const ntf = runNotificationAgent({
    eventType: 'item_recovered',
    title: 'Item successfully recovered',
    message: `Case ${matchId} has been resolved and marked recovered. Both lost and found reports are closed.`,
    recipientRole: 'all',
    relatedMatchId: matchId,
  });

  logAgentRun({
    workflowId,
    workflowName,
    agentName: 'Notification Agent',
    taskTitle: 'Archive Case & Send Confirmation',
    status: ntf.status,
    inputSummary: `Match ${matchId}`,
    outputSummary: ntf.outputSummary,
    durationMs: ntf.durationMs,
    relatedMatchId: matchId,
  });

  return recRes.event;
}
