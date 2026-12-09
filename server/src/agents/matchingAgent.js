import { parseJsonSafe } from '../db.js';

const WEIGHTS = {
  category: 0.25,
  color: 0.15,
  description: 0.25,
  location: 0.15,
  time: 0.10,
  brandAttributes: 0.10,
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'with', 'without', 'in', 'on', 'at', 'near',
  'by', 'for', 'of', 'to', 'from', 'is', 'was', 'has', 'have', 'it', 'its', 'this',
  'that', 'my', 'lost', 'found', 'item', 'left', 'inside', 'outside', 'around', 'very',
  'small', 'large', 'some', 'few', 'one', 'two', 'approx', 'approximately',
]);

const COLOR_SYNONYMS = {
  cobalt: ['blue', 'royal', 'cobalt', 'sapphire'],
  navy: ['blue', 'navy', 'dark blue'],
  blue: ['blue', 'cobalt', 'navy', 'teal', 'azure', 'sky'],
  charcoal: ['black', 'gray', 'grey', 'charcoal', 'dark'],
  black: ['black', 'charcoal', 'matte black', 'onyx'],
  grey: ['gray', 'grey', 'silver', 'slate', 'charcoal'],
  gray: ['gray', 'grey', 'silver', 'slate', 'charcoal'],
  silver: ['silver', 'gray', 'grey', 'metallic', 'chrome'],
  tan: ['tan', 'beige', 'brown', 'camel', 'khaki'],
  brown: ['brown', 'tan', 'leather', 'espresso', 'chestnut'],
  white: ['white', 'ivory', 'cream', 'off-white'],
  ivory: ['white', 'ivory', 'cream'],
};

const ADJACENT_ZONES = {
  'Library & Commons': ['Engineering Quad', 'Student Union', 'Science Center'],
  'Engineering Quad': ['Library & Commons', 'Science Center', 'Transit & Parking'],
  'Student Union': ['Library & Commons', 'Dining & Cafes', 'Athletics & Rec'],
  'Science Center': ['Library & Commons', 'Engineering Quad', 'Dining & Cafes'],
  'Athletics & Rec': ['Student Union', 'Residence Halls', 'Transit & Parking'],
  'Dining & Cafes': ['Student Union', 'Science Center', 'Residence Halls'],
  'Residence Halls': ['Dining & Cafes', 'Athletics & Rec'],
  'Transit & Parking': ['Engineering Quad', 'Athletics & Rec'],
};

function tokenize(text) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function jaccardSimilarity(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

function getColorFamily(color) {
  const c = (color || '').toLowerCase().trim();
  if (!c) return [];
  for (const [key, fam] of Object.entries(COLOR_SYNONYMS)) {
    if (c.includes(key)) return fam;
  }
  return [c];
}

function scoreColor(reportA, reportB) {
  const pA = (reportA.primary_color || '').toLowerCase().trim();
  const pB = (reportB.primary_color || '').toLowerCase().trim();
  if (!pA || !pB) {
    return { available: false, score: 0, matched: null, conflict: null };
  }
  if (pA === pB) {
    return {
      available: true,
      score: 1,
      matched: `Primary color matches (${reportA.primary_color})`,
      conflict: null,
    };
  }
  const famA = getColorFamily(pA);
  const famB = getColorFamily(pB);
  const overlap = famA.filter((c) => famB.includes(c));
  if (overlap.length > 0) {
    return {
      available: true,
      score: 0.78,
      matched: `Closely aligned color palette (${reportA.primary_color} vs ${reportB.primary_color})`,
      conflict: null,
    };
  }
  return {
    available: true,
    score: 0.05,
    matched: null,
    conflict: `Primary color differs (${reportA.primary_color} vs ${reportB.primary_color})`,
  };
}

function scoreLocation(reportA, reportB) {
  const locA = (reportA.location_name || '').toLowerCase();
  const locB = (reportB.location_name || '').toLowerCase();
  const zoneA = reportA.location_zone || '';
  const zoneB = reportB.location_zone || '';

  const tokensA = tokenize(locA);
  const tokensB = tokenize(locB);
  const nameOverlap = jaccardSimilarity(tokensA, tokensB);

  if (locA && locB && (locA === locB || nameOverlap >= 0.6)) {
    return {
      score: 1.0,
      matched: `Same campus location (${reportA.location_name} / ${reportB.location_name})`,
      conflict: null,
    };
  }
  if (zoneA && zoneB && zoneA === zoneB) {
    return {
      score: 0.78,
      matched: `Same campus zone (${zoneA})`,
      conflict: null,
    };
  }
  if (ADJACENT_ZONES[zoneA]?.includes(zoneB)) {
    return {
      score: 0.48,
      matched: `Adjacent campus zones (${zoneA} & ${zoneB})`,
      conflict: null,
    };
  }
  return {
    score: 0.15,
    matched: null,
    conflict: `Different campus zones (${zoneA} vs ${zoneB})`,
  };
}

function scoreTime(lostReport, foundReport) {
  const lostMs = Date.parse(lostReport.event_time);
  const foundMs = Date.parse(foundReport.event_time);
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return { available: false, score: 0, matched: null, conflict: null };
  }

  const diffHours = (foundMs - lostMs) / (1000 * 60 * 60);
  const absHours = Math.abs(diffHours);

  // If found item was logged more than 12 hours BEFORE item was reported lost, flag timeline conflict
  if (diffHours < -12) {
    return {
      available: true,
      score: 0.15,
      matched: null,
      conflict: `Found timestamp is ${Math.round(absHours)}h before reported lost time`,
    };
  }

  let score = 0.15;
  if (absHours <= 3) score = 1.0;
  else if (absHours <= 12) score = 0.88;
  else if (absHours <= 24) score = 0.75;
  else if (absHours <= 72) score = 0.58;
  else if (absHours <= 168) score = 0.35;

  const formattedDiff =
    absHours < 1
      ? `${Math.max(5, Math.round(absHours * 60))} minutes`
      : absHours < 48
        ? `${absHours.toFixed(1)} hours`
        : `${Math.round(absHours / 24)} days`;

  return {
    available: true,
    score,
    matched:
      score >= 0.58
        ? `Plausible timeline (${formattedDiff} between reports)`
        : null,
    conflict:
      score < 0.35
        ? `Large time gap between reports (${formattedDiff})`
        : null,
  };
}

function scoreDescriptionAndFeatures(reportA, reportB) {
  const featA = parseJsonSafe(reportA.distinctive_features, []);
  const featB = parseJsonSafe(reportB.distinctive_features, []);

  const textA = `${reportA.title} ${reportA.description} ${featA.join(' ')}`;
  const textB = `${reportB.title} ${reportB.description} ${featB.join(' ')}`;

  const tokensA = tokenize(textA);
  const tokensB = tokenize(textB);
  const setB = new Set(tokensB);
  const sharedTokens = [...new Set(tokensA)].filter((t) => setB.has(t));

  // Weighted overlap: Jaccard + bonus for multiple concrete shared descriptors
  const jaccard = jaccardSimilarity(tokensA, tokensB);
  const bonus = Math.min(0.45, sharedTokens.length * 0.08);
  const score = Math.min(1, jaccard * 0.75 + bonus);

  const matched =
    sharedTokens.length > 0
      ? `Shared visual/text descriptors: ${sharedTokens.slice(0, 6).join(', ')}`
      : null;

  const conflict =
    sharedTokens.length === 0
      ? 'No overlapping distinctive features or description keywords'
      : null;

  return { score, matched, conflict, sharedTokens };
}

function scoreBrandAndAttributes(reportA, reportB) {
  const brandA = (reportA.brand || '').toLowerCase().trim();
  const brandB = (reportB.brand || '').toLowerCase().trim();
  const matA = (reportA.material || '').toLowerCase().trim();
  const matB = (reportB.material || '').toLowerCase().trim();
  const shapeA = (reportA.shape || '').toLowerCase().trim();
  const shapeB = (reportB.shape || '').toLowerCase().trim();

  let checks = 0;
  let total = 0;
  const matchedParts = [];
  const conflictParts = [];

  if (brandA && brandB) {
    checks += 1;
    if (brandA === brandB || brandA.includes(brandB) || brandB.includes(brandA)) {
      total += 1;
      matchedParts.push(`Brand matches (${reportA.brand})`);
    } else {
      conflictParts.push(`Brand mismatch (${reportA.brand} vs ${reportB.brand})`);
    }
  }

  if (matA && matB) {
    checks += 1;
    const sim = jaccardSimilarity(tokenize(matA), tokenize(matB));
    if (sim >= 0.4 || matA === matB) {
      total += 1;
      matchedParts.push(`Material matches (${reportA.material})`);
    } else {
      total += 0.1;
      conflictParts.push(`Material differs (${reportA.material} vs ${reportB.material})`);
    }
  }

  if (shapeA && shapeB) {
    checks += 1;
    const sim = jaccardSimilarity(tokenize(shapeA), tokenize(shapeB));
    if (sim >= 0.4 || shapeA === shapeB) {
      total += 1;
    } else {
      total += 0.2;
    }
  }

  if (checks === 0) {
    return { available: false, score: 0, matched: null, conflict: null };
  }

  return {
    available: true,
    score: total / checks,
    matched: matchedParts[0] || null,
    conflict: conflictParts[0] || null,
  };
}

export function evaluateMatchPair(lostReport, foundReport) {
  const matchingCharacteristics = [];
  const conflictingCharacteristics = [];

  // 1. Category (25%)
  const sameCategory = lostReport.category === foundReport.category;
  const catScore = sameCategory ? 1 : 0;
  if (sameCategory) {
    matchingCharacteristics.push(`Category matches: ${lostReport.category}`);
  } else {
    conflictingCharacteristics.push(
      `Category differs (${lostReport.category} vs ${foundReport.category})`
    );
  }

  // 2. Color (15%)
  const colorRes = scoreColor(lostReport, foundReport);
  if (colorRes.matched) matchingCharacteristics.push(colorRes.matched);
  if (colorRes.conflict) conflictingCharacteristics.push(colorRes.conflict);

  // 3. Description & Distinctive Features (25%)
  const descRes = scoreDescriptionAndFeatures(lostReport, foundReport);
  if (descRes.matched) matchingCharacteristics.push(descRes.matched);
  if (descRes.conflict) conflictingCharacteristics.push(descRes.conflict);

  // 4. Location Proximity (15%)
  const locRes = scoreLocation(lostReport, foundReport);
  if (locRes.matched) matchingCharacteristics.push(locRes.matched);
  if (locRes.conflict) conflictingCharacteristics.push(locRes.conflict);

  // 5. Time Proximity (10%)
  const timeRes = scoreTime(lostReport, foundReport);
  if (timeRes.matched) matchingCharacteristics.push(timeRes.matched);
  if (timeRes.conflict) conflictingCharacteristics.push(timeRes.conflict);

  // 6. Brand & Material/Shape (10%)
  const brandRes = scoreBrandAndAttributes(lostReport, foundReport);
  if (brandRes.matched) matchingCharacteristics.push(brandRes.matched);
  if (brandRes.conflict) conflictingCharacteristics.push(brandRes.conflict);

  // Normalize weights over available criteria so missing optional fields don't distort percentages
  const components = [
    { key: 'category', label: 'Category', weight: WEIGHTS.category, available: true, rawScore: catScore },
    { key: 'color', label: 'Color', weight: WEIGHTS.color, available: colorRes.available, rawScore: colorRes.score },
    { key: 'description', label: 'Description & Features', weight: WEIGHTS.description, available: true, rawScore: descRes.score },
    { key: 'location', label: 'Location Proximity', weight: WEIGHTS.location, available: true, rawScore: locRes.score },
    { key: 'time', label: 'Time Proximity', weight: WEIGHTS.time, available: timeRes.available, rawScore: timeRes.score },
    { key: 'brandAttributes', label: 'Brand & Attributes', weight: WEIGHTS.brandAttributes, available: brandRes.available, rawScore: brandRes.score },
  ];

  const activeWeightSum = components
    .filter((c) => c.available)
    .reduce((sum, c) => sum + c.weight, 0);

  const normalizedSum = components.reduce((sum, c) => {
    if (!c.available || activeWeightSum === 0) return sum;
    return sum + (c.weight / activeWeightSum) * c.rawScore;
  }, 0);

  // Hard penalty if category differs so unrelated items cannot score artificially high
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

  const explanationParts = [];
  if (sameCategory) {
    explanationParts.push(`Both reports fall under ${lostReport.category}.`);
  } else {
    explanationParts.push(
      `Categories differ (${lostReport.category} vs ${foundReport.category}), lowering overall confidence.`
    );
  }
  if (descRes.sharedTokens.length > 0) {
    explanationParts.push(
      `Matched ${descRes.sharedTokens.length} specific attribute keyword(s) (${descRes.sharedTokens.slice(0, 4).join(', ')}).`
    );
  }
  if (locRes.matched) {
    explanationParts.push(`${locRes.matched}.`);
  }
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
    if (candidate.id === targetReport.id) continue;
    if (candidate.status === 'recovered') continue;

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
