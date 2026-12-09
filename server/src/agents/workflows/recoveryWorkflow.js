import { generateId } from '../../utils/validation.js';
import { notifyAndLog, transitionAndLog } from './agentLogger.js';

/**
 * Coordinates campus handover scheduling and issues a pickup confirmation code.
 */
export function orchestrateHandover({ matchId, handoverLocation, handoverTime, notes }) {
  const workflowId = generateId('WF');
  const workflowName = 'Campus Handover Coordination';

  const recRes = transitionAndLog({
    workflowId,
    workflowName,
    taskTitle: 'Schedule Safe Campus Handover',
    transitionInput: {
      matchId,
      targetStage: 'handover_arranged',
      title: 'Handover arranged',
      notes: notes || `Scheduled campus handover at ${handoverLocation}.`,
      handoverLocation,
      handoverTime,
      actor: 'Recovery Coordinator',
    },
    details: { handoverLocation, handoverTime },
  });

  notifyAndLog({
    workflowId,
    workflowName,
    taskTitle: 'Send Handover Instructions',
    inputSummary: `Match ${matchId}`,
    notificationInput: {
      eventType: 'handover_arranged',
      title: 'Handover arranged',
      message: `Meet at ${handoverLocation} (${handoverTime}). Present pickup code ${recRes.event.handoverCode} to complete recovery.`,
      recipientRole: 'all',
      relatedMatchId: matchId,
    },
  });

  return recRes.event;
}

/**
 * Finalizes recovery and closes both linked lost and found reports.
 */
export function orchestrateRecoveryComplete({ matchId, notes }) {
  const workflowId = generateId('WF');
  const workflowName = 'Case Closure & Recovery Confirmation';

  const recRes = transitionAndLog({
    workflowId,
    workflowName,
    taskTitle: 'Finalize Recovery & Close Reports',
    transitionInput: {
      matchId,
      targetStage: 'recovered',
      title: 'Item successfully recovered',
      notes: notes || 'Owner confirmed possession and signed off on campus handover.',
      actor: 'Recovery Coordinator',
    },
  });

  notifyAndLog({
    workflowId,
    workflowName,
    taskTitle: 'Archive Case & Send Confirmation',
    inputSummary: `Match ${matchId}`,
    notificationInput: {
      eventType: 'item_recovered',
      title: 'Item successfully recovered',
      message: `Case ${matchId} has been resolved and marked recovered. Both lost and found reports are closed.`,
      recipientRole: 'all',
      relatedMatchId: matchId,
    },
  });

  return recRes.event;
}
