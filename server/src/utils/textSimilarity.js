const DEFAULT_STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'with', 'without', 'in', 'on', 'at', 'near',
  'by', 'for', 'of', 'to', 'from', 'is', 'was', 'has', 'have', 'had', 'it', 'its',
  'this', 'that', 'my', 'there', 'were', 'inside', 'outside', 'front', 'back',
  'side', 'about', 'some', 'few', 'one', 'two', 'yes', 'no', 'item', 'lost', 'found',
  'left', 'around', 'very', 'small', 'large', 'approx', 'approximately',
]);

/**
 * Normalizes and tokenizes free text into meaningful alphanumeric keywords.
 */
export function tokenizeText(text, minLength = 2) {
  if (!text || typeof text !== 'string') return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= minLength && !DEFAULT_STOP_WORDS.has(t));
}

/**
 * Computes Jaccard set similarity (0..1) between two token arrays.
 */
export function jaccardSimilarity(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}
