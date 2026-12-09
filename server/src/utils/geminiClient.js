const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Returns true when a valid-length Gemini API key is configured in environment variables.
 */
export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

/**
 * Returns the configured Gemini model identifier.
 */
export function getGeminiModel() {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function stripJsonCodeFences(rawText = '') {
  return rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

function extractGeminiError(errBody, status) {
  let detail = (errBody || '').slice(0, 200);
  try {
    const parsed = JSON.parse(errBody);
    detail = parsed?.error?.message || detail;
  } catch {
    // Keep truncated raw response when error body is not JSON
  }
  return `Gemini API HTTP ${status}: ${detail}`;
}

/**
 * Calls Google Gemini generateContent with JSON response formatting and timeout protection.
 */
export async function callGeminiJson({ parts, temperature = 0.2, timeoutMs = 20000 }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const model = getGeminiModel();
  const endpoint = `${GEMINI_BASE_URL}/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(extractGeminiError(errBody, response.status));
  }

  const payload = await response.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = stripJsonCodeFences(rawText);

  return {
    model,
    data: JSON.parse(cleaned),
  };
}
