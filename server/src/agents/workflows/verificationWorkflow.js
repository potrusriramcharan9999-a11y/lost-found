import { db, parseJsonSafe } from '../../db.js';
import { generateId } from '../../utils/validation.js';
import { buildVerificationQuestions, runVerificationAgent } from '../verificationAgent.js';
import { recordRecoveryEvent } from '../recoveryCoordinator.js';
import { logAgentRun, notifyAndLog, transitionAndLog } from './agentLogger.js';

/**
 * Initiates ownership verification for a matched pair without exposing private clues.
 */
export function orchestrateVerificationStart({ matchId, claimantName, claimantContact }) {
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
      id, match_id, claimant_name, claimant_contact, questions_json,
      claimant_answers_json, evaluation_json, status, reviewer_note, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, '[]', '{}', 'awaiting_claimant', '', 0, ?, ?)
  `).run(
    verificationId,
    matchId,
    claimantName,
    claimantContact,
    JSON.stringify(questions),
    now,
    now
  );

  if (match.status === 'active' || match.status === 'matched') {
    transitionAndLog({
      workflowId,
      workflowName,
      taskTitle: 'Transition to Verification Pending',
      relatedReportId: lostReport.id,
      transitionInput: {
        matchId,
        targetStage: 'verification_pending',
        title: 'Ownership verification initiated',
        notes: `${claimantName} started verification for "${foundReport.title}".`,
        actor: 'Recovery Coordinator',
      },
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

  notifyAndLog({
    workflowId,
    workflowName,
    taskTitle: 'Alert Verification Pending',
    inputSummary: `Verification ${verificationId}`,
    notificationInput: {
      eventType: 'verification_requested',
      title: 'Ownership verification pending',
      message: `${claimantName} initiated an ownership verification check for "${foundReport.title}".`,
      recipientRole: 'owner',
      relatedMatchId: matchId,
      relatedReportId: foundReport.id,
      relatedVerificationId: verificationId,
    },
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
    transitionAndLog({
      workflowId,
      workflowName,
      taskTitle: 'Advance Case to Verified',
      transitionInput: {
        matchId: match.id,
        targetStage: 'verified',
        title: 'Ownership verified',
        notes: `Claimant "${ver.claimant_name}" passed confidential verification (${evaluation.score}% alignment).`,
        actor: 'Verification Agent',
      },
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

  notifyAndLog({
    workflowId,
    workflowName,
    taskTitle: 'Send Verification Result Alert',
    inputSummary: `Verdict: ${evaluation.verdict}`,
    notificationInput: {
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
    },
  });

  return {
    verificationId,
    status: evaluation.verdict,
    evaluation,
  };
}

/**
 * Records a manual review decision when automated verification is uncertain.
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

  const isApproved = decision === 'verified';
  transitionAndLog({
    workflowId,
    workflowName,
    taskTitle: isApproved ? 'Advance Case to Verified' : 'Return Match to Pool',
    transitionInput: {
      matchId: match.id,
      targetStage: isApproved ? 'verified' : 'matched',
      title: isApproved
        ? 'Ownership verified via manual review'
        : 'Claim rejected — returned to matched pool',
      notes:
        reviewerNote ||
        (isApproved
          ? `Approved for claimant ${ver.claimant_name}.`
          : 'Claimant could not verify private identifying evidence.'),
      actor: 'Campus Desk Reviewer',
    },
  });

  notifyAndLog({
    workflowId,
    workflowName,
    taskTitle: 'Notify Review Outcome',
    inputSummary: `Verification ${verificationId}`,
    notificationInput: {
      eventType: 'verification_updated',
      title: isApproved ? 'Ownership verified' : 'Claim declined after review',
      message: isApproved
        ? `Manual review approved ownership for ${ver.claimant_name}. Handover is ready to schedule.`
        : `Manual review declined claim on match ${match.id}.`,
      recipientRole: 'all',
      relatedMatchId: match.id,
      relatedVerificationId: verificationId,
    },
  });

  return { verificationId, status: decision };
}
