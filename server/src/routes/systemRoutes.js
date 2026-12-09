import { Router } from 'express';
import { db } from '../db.js';
import { ALLOWED_CATEGORIES, CAMPUS_ZONES } from '../utils/validation.js';
import { getGeminiModel, isGeminiConfigured } from '../utils/geminiClient.js';
import {
  enrichMatchRow,
  serializeAgentRun,
  serializeNotification,
} from '../utils/serializers.js';
import { initUploadStorage } from '../utils/uploadConfig.js';
import { seedDemoData } from '../seed.js';

const router = Router();

/**
 * Returns server health, Gemini AI availability, and campus taxonomy lists.
 */
router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    aiAvailable: isGeminiConfigured(),
    aiModel: isGeminiConfigured() ? getGeminiModel() : null,
    categories: ALLOWED_CATEGORIES,
    zones: CAMPUS_ZONES,
  });
});

/**
 * Aggregates live workspace metrics, recent matches, agent executions, and alerts.
 */
router.get('/dashboard', (_req, res) => {
  const lostCount = db.prepare("SELECT COUNT(*) AS c FROM reports WHERE type = 'lost'").get().c;
  const foundCount = db.prepare("SELECT COUNT(*) AS c FROM reports WHERE type = 'found'").get().c;
  const matchesCount = db
    .prepare("SELECT COUNT(*) AS c FROM matches WHERE status != 'dismissed'")
    .get().c;
  const pendingVerificationsCount = db
    .prepare(
      "SELECT COUNT(*) AS c FROM verifications WHERE status IN ('awaiting_claimant', 'needs_review')"
    )
    .get().c;
  const recoveredCount = db
    .prepare("SELECT COUNT(*) AS c FROM matches WHERE status = 'recovered'")
    .get().c;
  const unreadNotificationsCount = db
    .prepare('SELECT COUNT(*) AS c FROM notifications WHERE is_read = 0')
    .get().c;

  const recentMatches = db
    .prepare('SELECT * FROM matches ORDER BY created_at DESC LIMIT 6')
    .all()
    .map(enrichMatchRow);

  const recentAgentRuns = db
    .prepare('SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT 12')
    .all()
    .map(serializeAgentRun);

  const recentNotifications = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 6')
    .all()
    .map(serializeNotification);

  res.json({
    metrics: {
      lostCount,
      foundCount,
      matchesCount,
      pendingVerificationsCount,
      recoveredCount,
      unreadNotificationsCount,
    },
    aiAvailable: isGeminiConfigured(),
    recentMatches,
    recentAgentRuns,
    recentNotifications,
  });
});

/**
 * Lists all in-app notifications and unread count.
 */
router.get('/notifications', (_req, res) => {
  const notifications = db
    .prepare('SELECT * FROM notifications ORDER BY created_at DESC')
    .all()
    .map(serializeNotification);
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  res.json({ notifications, unreadCount });
});

router.patch('/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

router.post('/notifications/read-all', (_req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1').run();
  res.json({ ok: true });
});

/**
 * Returns recent multi-agent orchestrator execution records.
 */
router.get('/agents/runs', (req, res) => {
  const limit = Math.min(100, Number(req.query.limit) || 40);
  const runs = db
    .prepare('SELECT * FROM agent_runs ORDER BY created_at DESC LIMIT ?')
    .all(limit)
    .map(serializeAgentRun);
  res.json({ runs });
});

/**
 * Restores the campus demonstration dataset cleanly.
 */
router.post('/demo/reset', (_req, res) => {
  initUploadStorage();
  const resSeed = seedDemoData(true);
  res.json({ ok: true, ...resSeed });
});

export default router;
