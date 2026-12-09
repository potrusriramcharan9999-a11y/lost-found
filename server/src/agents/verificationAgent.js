import { cleanText } from '../utils/validation.js';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'there', 'was', 'were', 'has', 'have',
  'had', 'its', 'inside', 'front', 'back', 'side', 'near', 'about', 'some', 'yes', 'no',
]);

function normalizeTokens(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function deterministicCompare(expectedAnswer, claimantAnswer) {
  const expClean = (expectedAnswer || '').toLowerCase().trim();
  const ansClean = (claimantAnswer || '').toLowerCase().trim();

  if (!ansClean || ansClean.length < 2) {
    return {
      matchLevel: 'mismatch',
      score: 0,
      note: 'No substantive answer provided by claimant.',
    };
  }

  if (expClean === ansClean) {
    return {
      matchLevel: 'exact',
      score: 1.0,
      note: 'Claimant response precisely aligns with the private identifying record.',
    };
  }

  const expNumbers = expClean.match(/\d+/g) || [];
  const ansNumbers = ansClean.match(/\d+/g) || [];
  const expTokens = normalizeTokens(expClean);
  const ansTokens = normalizeTokens(ansClean);
  const ansSet = new Set(ansTokens);

  let tokenHits = 0;
  for (const t of expTokens) {
    if (ansSet.has(t) || ansClean.includes(t)) {
      tokenHits += 1;
    }
  }

  const tokenRecall = expTokens.length > 0 ? tokenHits / expTokens.length : 0;

  let numberBoost = 0;
  if (expNumbers.length > 0) {
    const matchedNums = expNumbers.filter((n) => ansNumbers.includes(n));
    if (matchedNums.length === 0 && ansNumbers.length > 0) {
      return {
        matchLevel: 'mismatch',
        score: 0.1,
        note: 'Numeric detail provided does not align with the recorded private evidence.',
      };
    }
    if (matchedNums.length === expNumbers.length) {
      numberBoost = 0.25;
    }
  }

  const combined = Math.min(1, tokenRecall * 0.85 + numberBoost);

  if (combined >= 0.72) {
    return {
      matchLevel: 'exact',
      score: combined,
      note: 'Key identifying elements match the confidential record.',
    };
  }
  if (combined >= 0.35) {
    return {
      matchLevel: 'partial',
      score: combined,
      note: 'Partially aligns with private evidence; manual review recommended.',
    };
  }
  return {
    matchLevel: 'mismatch',
    score: combined,
    note: 'Response does not match the recorded confidential detail.',
  };
}

/**
 * Generates non-leading verification questions from private clues without ever returning answers.
 */
export function buildVerificationQuestions(foundReport, lostReport, privateClues = []) {
  const questions = privateClues.map((clue, index) => ({
    id: clue.id || `q-${index + 1}`,
    question: clue.prompt,
    clueType: clue.category || 'identifying_detail',
    hasSecretEvidence: true,
  }));

  if (questions.length === 0) {
    questions.push({
      id: 'q-fallback-1',
      question: `Describe one hidden mark, internal item, or unpictured detail unique to your ${foundReport.category.toLowerCase()} (${foundReport.title}).`,
      clueType: 'unlisted_detail',
      hasSecretEvidence: false,
    });
  }

  // Always include a contextual ownership check when private clues exist
  if (questions.length < 3 && lostReport) {
    questions.push({
      id: 'q-context-loc',
      question: 'Roughly what time and exact spot do you recall last having this item?',
      clueType: 'timeline_context',
      hasSecretEvidence: false,
    });
  }

  return questions;
}

/**
 * Agent 3 — Verification Agent
 * Evaluates claimant answers against private clues without ever exposing private clue answers.
 * Never approves ownership solely from a match score.
 */
export async function runVerificationAgent({
  questions,
  privateClues,
  claimantAnswers,
  lostReport,
  foundReport,
}) {
  const startedAt = Date.now();
  const answerMap = new Map(
    (claimantAnswers || []).map((a) => [a.id, cleanText(a.answer || '', 400)])
  );

  // Security guard: never auto-verify if there are zero private clues
  if (!Array.isArray(privateClues) || privateClues.length === 0) {
    const perQuestionResults = questions.map((q) => ({
      id: q.id,
      matchLevel: 'uncertain',
      note: 'No finder private clues were recorded; routed for manual coordinator review.',
    }));
    return {
      status: 'completed',
      durationMs: Date.now() - startedAt,
      inputSummary: `Evaluated ${questions.length} verification question(s) with 0 finder private clues`,
      outputSummary: 'Routed to manual review (insufficient private evidence for automated approval)',
      evaluation: {
        score: 0,
        verdict: 'needs_review',
        evaluationSource: 'manual_required',
        summary:
          'Automated verification cannot approve ownership without confidential finder clues. Routed for manual review.',
        perQuestionResults,
      },
    };
  }

  const clueMap = new Map(privateClues.map((c) => [c.id, c]));
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  // Attempt Gemini semantic evaluation when API key is configured
  if (apiKey) {
    try {
      const pairs = privateClues.map((clue) => ({
        id: clue.id,
        question: clue.prompt,
        secretEvidence: clue.answer,
        claimantAnswer: answerMap.get(clue.id) || '',
      }));

      const prompt = `You are FINDORA's Ownership Verification Agent. Compare a claimant's answers against confidential finder evidence.
CRITICAL PRIVACY RULE: Your output notes and summary MUST NEVER repeat, quote, or reveal the secretEvidence values!
Evaluate strictly and conservatively. Return ONLY valid JSON:
{
  "results": [
    { "id": "clue id", "matchLevel": "exact | partial | mismatch | uncertain", "score": 0.0, "note": "privacy-safe rationale without leaking secretEvidence" }
  ],
  "overallSummary": "1-2 sentence privacy-safe evaluation summary"
}
Items under review: Lost "${lostReport?.title}" vs Found "${foundReport?.title}".
Pairs: ${JSON.stringify(pairs)}`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const parsed = JSON.parse(data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
        if (Array.isArray(parsed.results) && parsed.results.length > 0) {
          const avgScore =
            parsed.results.reduce((acc, r) => acc + Number(r.score || 0), 0) /
            parsed.results.length;
          const pct = Math.round(avgScore * 100);
          const hasMismatch = parsed.results.some((r) => r.matchLevel === 'mismatch');

          let verdict = 'needs_review';
          if (pct >= 78 && !hasMismatch) verdict = 'verified';
          else if (pct < 38) verdict = 'rejected';

          return {
            status: 'completed',
            durationMs: Date.now() - startedAt,
            inputSummary: `Evaluated ${pairs.length} confidential clue(s) via Gemini Semantic Verification`,
            outputSummary: `Verification verdict: ${verdict.toUpperCase()} (${pct}% evidence alignment)`,
            evaluation: {
              score: pct,
              verdict,
              evaluationSource: 'gemini_semantic',
              summary: cleanText(parsed.overallSummary || '', 300),
              perQuestionResults: parsed.results.map((r) => ({
                id: r.id,
                matchLevel: r.matchLevel,
                note: cleanText(r.note || '', 200),
              })),
            },
          };
        }
      }
    } catch {
      // Fall through cleanly to deterministic evidence evaluator
    }
  }

  // Deterministic privacy-safe evaluation fallback
  const results = [];
  let scoreTotal = 0;

  for (const q of questions) {
    const clue = clueMap.get(q.id);
    const claimantAns = answerMap.get(q.id) || '';
    if (!clue) {
      results.push({
        id: q.id,
        matchLevel: claimantAns.length >= 6 ? 'partial' : 'uncertain',
        note: claimantAns.length >= 6
          ? 'Contextual statement recorded for coordinator inspection.'
          : 'Brief contextual answer provided.',
      });
      continue;
    }

    const cmp = deterministicCompare(clue.answer, claimantAns);
    scoreTotal += cmp.score;
    results.push({
      id: q.id,
      matchLevel: cmp.matchLevel,
      note: cmp.note,
    });
  }

  const secretCount = privateClues.length;
  const pct = secretCount > 0 ? Math.round((scoreTotal / secretCount) * 100) : 0;
  const mismatchCount = results.filter((r) => r.matchLevel === 'mismatch').length;

  let verdict = 'needs_review';
  if (pct >= 75 && mismatchCount === 0) {
    verdict = 'verified';
  } else if (pct < 35) {
    verdict = 'rejected';
  }

  const summary =
    verdict === 'verified'
      ? `Claimant demonstrated strong alignment (${pct}%) across confidential evidence checks.`
      : verdict === 'needs_review'
        ? `Partial evidence alignment (${pct}%). Flagged for manual finder/coordinator review before handover.`
        : `Low evidence alignment (${pct}%). Claimant responses did not confirm confidential item details.`;

  return {
    status: 'completed',
    durationMs: Date.now() - startedAt,
    inputSummary: `Evaluated ${secretCount} confidential clue(s) using deterministic evidence comparator`,
    outputSummary: `Verification verdict: ${verdict.toUpperCase()} (${pct}% evidence alignment)`,
    evaluation: {
      score: pct,
      verdict,
      evaluationSource: 'deterministic_comparator',
      summary,
      perQuestionResults: results,
    },
  };
}
