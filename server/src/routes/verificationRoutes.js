import { Router } from 'express';
import { db } from '../db.js';
import { cleanText } from '../utils/validation.js';
import { enrichMatchRow, serializeVerification } from '../utils/serializers.js';
import {
  orchestrateVerificationReview,
  orchestrateVerificationStart,
  orchestrateVerificationSubmit,
} from '../agents/orchestrator.js';

const router = Router();

/**
 * Lists all ownership verification sessions without exposing private finder answers.
 */
router.get('/verifications', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM verifications ORDER BY created_at DESC')
    .all()
    .map((v) => {
      const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(v.match_id);
      return {
        ...serializeVerification(v),
        match: match ? enrichMatchRow(match) : null,
      };
    });
  res.json({ verifications: rows });
});

/**
 * Initiates a verification challenge for a matched pair.
 */
router.post('/verifications/start', (req, res) => {
  try {
    const matchId = cleanText(req.body?.matchId, 40);
    const claimantName = cleanText(req.body?.claimantName, 80);
    const claimantContact = cleanText(req.body?.claimantContact, 120);

    if (!matchId || claimantName.length < 2 || claimantContact.length < 3) {
      return res
        .status(400)
        .json({ error: 'matchId, claimantName, and claimantContact are required.' });
    }

    const result = orchestrateVerificationStart({
      matchId,
      claimantName,
      claimantContact,
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * Evaluates claimant answers against sealed finder evidence via Verification Agent.
 */
router.post('/verifications/:id/submit', async (req, res) => {
  try {
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const result = await orchestrateVerificationSubmit({
      verificationId: req.params.id,
      answers,
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

/**
 * Records a manual review decision when automated verification is uncertain.
 */
router.post('/verifications/:id/review', (req, res) => {
  try {
    const decision = req.body?.decision;
    const reviewerNote = cleanText(req.body?.reviewerNote || '', 300);
    const result = orchestrateVerificationReview({
      verificationId: req.params.id,
      decision,
      reviewerNote,
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

export default router;
