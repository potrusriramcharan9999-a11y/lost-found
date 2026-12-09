import {
  MATCH_WEIGHTS,
  scoreBrandAndAttributes,
  scoreColor,
  scoreDescriptionAndFeatures,
  scoreLocation,
  scoreTime,
} from './scoringSignals.js';

/**
 * Evaluates a (lostReport, foundReport) pair across six weighted signals and returns
 * a normalized percentage score, confidence tier, breakdown, and explainable reasons.
 */
export function evaluateMatchPair(lostReport, foundReport) {
  const matchingCharacteristics = [];
  const conflictingCharacteristics = [];

  const sameCategory = lostReport.category === foundReport.category;
  const catScore = sameCategory ? 1 : 0;
  if (sameCategory) {
    matchingCharacteristics.push(`Category matches: ${lostReport.category}`);
  } else {
    conflictingCharacteristics.push(
      `Category differs (${lostReport.category} vs ${foundReport.category})`
    );
  }

  const colorRes = scoreColor(lostReport, foundReport);
  const descRes = scoreDescriptionAndFeatures(lostReport, foundReport);
  const locRes = scoreLocation(lostReport, foundReport);
  const timeRes = scoreTime(lostReport, foundReport);
  const brandRes = scoreBrandAndAttributes(lostReport, foundReport);

  for (const signal of [colorRes, descRes, locRes, timeRes, brandRes]) {
    if (signal.matched) matchingCharacteristics.push(signal.matched);
    if (signal.conflict) conflictingCharacteristics.push(signal.conflict);
  }

  const components = [
    { key: 'category', label: 'Category', weight: MATCH_WEIGHTS.category, available: true, rawScore: catScore },
    { key: 'color', label: 'Color', weight: MATCH_WEIGHTS.color, available: colorRes.available, rawScore: colorRes.score },
    { key: 'description', label: 'Description & Features', weight: MATCH_WEIGHTS.description, available: true, rawScore: descRes.score },
    { key: 'location', label: 'Location Proximity', weight: MATCH_WEIGHTS.location, available: true, rawScore: locRes.score },
    { key: 'time', label: 'Time Proximity', weight: MATCH_WEIGHTS.time, available: timeRes.available, rawScore: timeRes.score },
    { key: 'brandAttributes', label: 'Brand & Attributes', weight: MATCH_WEIGHTS.brandAttributes, available: brandRes.available, rawScore: brandRes.score },
  ];

  const activeWeightSum = components
    .filter((c) => c.available)
    .reduce((sum, c) => sum + c.weight, 0);

  const normalizedSum = components.reduce((sum, c) => {
    if (!c.available || activeWeightSum === 0) return sum;
    return sum + (c.weight / activeWeightSum) * c.rawScore;
  }, 0);

  const finalRatio = sameCategory ? normalizedSum : normalizedSum * 0.45;
  const score = Math.round(finalRatio * 1000) / 10;

  let confidenceTier = 'Low';
  if (score >= 74) confidenceTier = 'High';
  else if (score >= 52) confidenceTier = 'Moderate';

  const breakdown = components.map((c) => ({
    key: c.key,
    label: c.label,
    weightPercent: Math.round(c.weight * 100),
    normalizedWeightPercent:
      c.available && activeWeightSum > 0
        ? Math.round((c.weight / activeWeightSum) * 100)
        : 0,
    available: c.available,
    scorePercent: Math.round(c.rawScore * 100),
  }));

  const explanationParts = [
    sameCategory
      ? `Both reports fall under ${lostReport.category}.`
      : `Categories differ (${lostReport.category} vs ${foundReport.category}), lowering overall confidence.`,
  ];
  if (descRes.sharedTokens.length > 0) {
    explanationParts.push(
      `Matched ${descRes.sharedTokens.length} specific attribute keyword(s) (${descRes.sharedTokens.slice(0, 4).join(', ')}).`
    );
  }
  if (locRes.matched) explanationParts.push(`${locRes.matched}.`);
  if (conflictingCharacteristics.length > 0) {
    explanationParts.push(`Note: ${conflictingCharacteristics[0]}.`);
  }
  explanationParts.push('Ownership still requires private clue verification before handover.');

  return {
    score,
    confidenceTier,
    breakdown,
    matchingCharacteristics,
    conflictingCharacteristics,
    explanation: explanationParts.join(' '),
  };
}

/**
 * Agent 2 — Matching Agent
 * Runs bidirectional Reverse Discovery for a target report against all unresolved opposite-type reports.
 */
export function runMatchingAgent({ targetReport, candidateReports }) {
  const startedAt = Date.now();
  const direction = targetReport.type === 'found' ? 'found_to_lost' : 'lost_to_found';

  const candidates = [];
  for (const candidate of candidateReports) {
    if (candidate.id === targetReport.id || candidate.status === 'recovered') continue;

    const lostReport = targetReport.type === 'lost' ? targetReport : candidate;
    const foundReport = targetReport.type === 'found' ? targetReport : candidate;

    const evaluation = evaluateMatchPair(lostReport, foundReport);
    if (evaluation.score >= 38) {
      candidates.push({
        lostReportId: lostReport.id,
        foundReportId: foundReport.id,
        lostReportTitle: lostReport.title,
        foundReportTitle: foundReport.title,
        discoveredDirection: direction,
        ...evaluation,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const topCandidates = candidates.slice(0, 5);

  return {
    status: 'completed',
    durationMs: Date.now() - startedAt,
    inputSummary: `Scanned ${candidateReports.length} unresolved ${
      targetReport.type === 'found' ? 'lost' : 'found'
    } report(s) for ${targetReport.id} (${direction})`,
    outputSummary:
      topCandidates.length > 0
        ? `Discovered ${topCandidates.length} candidate match(es); top score ${topCandidates[0].score}% (${topCandidates[0].confidenceTier})`
        : 'No candidate matches exceeded the 38% similarity threshold',
    candidates: topCandidates,
  };
}
