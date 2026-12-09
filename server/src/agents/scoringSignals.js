import { parseJsonSafe } from '../db.js';
import { jaccardSimilarity, tokenizeText } from '../utils/textSimilarity.js';

export const MATCH_WEIGHTS = {
  category: 0.25,
  color: 0.15,
  description: 0.25,
  location: 0.15,
  time: 0.10,
  brandAttributes: 0.10,
};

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

function getColorFamily(color) {
  const normalized = (color || '').toLowerCase().trim();
  if (!normalized) return [];
  for (const [key, family] of Object.entries(COLOR_SYNONYMS)) {
    if (normalized.includes(key)) return family;
  }
  return [normalized];
}

/**
 * Evaluates primary color alignment between two item reports.
 */
export function scoreColor(reportA, reportB) {
  const colorA = (reportA.primary_color || '').toLowerCase().trim();
  const colorB = (reportB.primary_color || '').toLowerCase().trim();
  if (!colorA || !colorB) {
    return { available: false, score: 0, matched: null, conflict: null };
  }
  if (colorA === colorB) {
    return {
      available: true,
      score: 1,
      matched: `Primary color matches (${reportA.primary_color})`,
      conflict: null,
    };
  }
  const famA = getColorFamily(colorA);
  const famB = getColorFamily(colorB);
  if (famA.some((c) => famB.includes(c))) {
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

/**
 * Evaluates campus location proximity using exact spot overlap and zone adjacency.
 */
export function scoreLocation(reportA, reportB) {
  const locA = (reportA.location_name || '').toLowerCase();
  const locB = (reportB.location_name || '').toLowerCase();
  const zoneA = reportA.location_zone || '';
  const zoneB = reportB.location_zone || '';

  const nameOverlap = jaccardSimilarity(tokenizeText(locA), tokenizeText(locB));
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

/**
 * Evaluates temporal proximity and flags impossible pre-loss found timestamps.
 */
export function scoreTime(lostReport, foundReport) {
  const lostMs = Date.parse(lostReport.event_time);
  const foundMs = Date.parse(foundReport.event_time);
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return { available: false, score: 0, matched: null, conflict: null };
  }

  const diffHours = (foundMs - lostMs) / (1000 * 60 * 60);
  const absHours = Math.abs(diffHours);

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
    matched: score >= 0.58 ? `Plausible timeline (${formattedDiff} between reports)` : null,
    conflict: score < 0.35 ? `Large time gap between reports (${formattedDiff})` : null,
  };
}

/**
 * Scores shared keywords across title, description, and distinctive visual features.
 */
export function scoreDescriptionAndFeatures(reportA, reportB) {
  const featA = parseJsonSafe(reportA.distinctive_features, []);
  const featB = parseJsonSafe(reportB.distinctive_features, []);

  const tokensA = tokenizeText(`${reportA.title} ${reportA.description} ${featA.join(' ')}`);
  const tokensB = tokenizeText(`${reportB.title} ${reportB.description} ${featB.join(' ')}`);
  const setB = new Set(tokensB);
  const sharedTokens = [...new Set(tokensA)].filter((t) => setB.has(t));

  const jaccard = jaccardSimilarity(tokensA, tokensB);
  const bonus = Math.min(0.45, sharedTokens.length * 0.08);
  const score = Math.min(1, jaccard * 0.75 + bonus);

  return {
    score,
    sharedTokens,
    matched:
      sharedTokens.length > 0
        ? `Shared visual/text descriptors: ${sharedTokens.slice(0, 6).join(', ')}`
        : null,
    conflict:
      sharedTokens.length === 0
        ? 'No overlapping distinctive features or description keywords'
        : null,
  };
}

/**
 * Scores brand, material, and silhouette attributes when present on both reports.
 */
export function scoreBrandAndAttributes(reportA, reportB) {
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
    const sim = jaccardSimilarity(tokenizeText(matA), tokenizeText(matB));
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
    const sim = jaccardSimilarity(tokenizeText(shapeA), tokenizeText(shapeB));
    total += sim >= 0.4 || shapeA === shapeB ? 1 : 0.2;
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
