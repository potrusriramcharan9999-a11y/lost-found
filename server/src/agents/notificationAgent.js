import { db } from '../db.js';
import { cleanText, generateId } from '../utils/validation.js';

/**
 * Agent 4 — Notification Agent
 * Creates persisted in-app alerts tied strictly to real application events.
 */
export function runNotificationAgent({
  eventType,
  title,
  message,
  recipientRole = 'all',
  relatedReportId = '',
  relatedMatchId = '',
  relatedVerificationId = '',
  isDemo = false,
}) {
  const startedAt = Date.now();
  const id = generateId('NTF');
  const now = new Date().toISOString();

  const safeTitle = cleanText(title, 120);
  const safeMessage = cleanText(message, 400);

  db.prepare(`
    INSERT INTO notifications (
      id, event_type, title, message, recipient_role,
      related_report_id, related_match_id, related_verification_id,
      is_read, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    id,
    eventType,
    safeTitle,
    safeMessage,
    recipientRole,
    relatedReportId,
    relatedMatchId,
    relatedVerificationId,
    isDemo ? 1 : 0,
    now
  );

  return {
    status: 'completed',
    durationMs: Date.now() - startedAt,
    inputSummary: `Event "${eventType}" for ${recipientRole}`,
    outputSummary: `Created in-app notification ${id}: "${safeTitle}"`,
    notification: {
      id,
      eventType,
      title: safeTitle,
      message: safeMessage,
      recipientRole,
      relatedReportId,
      relatedMatchId,
      relatedVerificationId,
      isRead: false,
      createdAt: now,
    },
  };
}
