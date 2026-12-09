import fs from 'node:fs';
import { ALLOWED_CATEGORIES, cleanStringArray, cleanText } from '../utils/validation.js';

function parseImageDimensions(buffer, mimeType) {
  try {
    if (!buffer || buffer.length < 24) return null;
    if (mimeType === 'image/png' && buffer.toString('ascii', 1, 4) === 'PNG') {
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return { width, height };
    }
    if (mimeType === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8) {
      let offset = 2;
      while (offset < buffer.length - 9) {
        if (buffer[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = buffer[offset + 1];
        if (marker === 0xc0 || marker === 0xc2) {
          const height = buffer.readUInt16BE(offset + 5);
          const width = buffer.readUInt16BE(offset + 7);
          return { width, height };
        }
        const segmentLength = buffer.readUInt16BE(offset + 2);
        if (segmentLength < 2) break;
        offset += 2 + segmentLength;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function inferHintsFromFilename(fileName = '') {
  const lower = fileName.toLowerCase();
  const colorCandidates = [
    'black',
    'blue',
    'cobalt',
    'navy',
    'white',
    'silver',
    'gray',
    'grey',
    'red',
    'green',
    'brown',
    'tan',
    'gold',
    'pink',
  ];
  const matchedColor = colorCandidates.find((c) => lower.includes(c)) || '';

  let matchedCategory = '';
  if (lower.includes('backpack') || lower.includes('bag') || lower.includes('tote')) {
    matchedCategory = 'Backpack & Bags';
  } else if (lower.includes('bottle') || lower.includes('flask') || lower.includes('tumbler')) {
    matchedCategory = 'Drinkware';
  } else if (lower.includes('wallet') || lower.includes('cardholder')) {
    matchedCategory = 'Wallets & Cards';
  } else if (lower.includes('earbud') || lower.includes('airpod') || lower.includes('headphone')) {
    matchedCategory = 'Audio & Tech';
  } else if (lower.includes('notebook') || lower.includes('journal')) {
    matchedCategory = 'Notebooks & Stationery';
  } else if (lower.includes('id') || lower.includes('badge')) {
    matchedCategory = 'ID & Badges';
  }

  return { matchedColor, matchedCategory };
}

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

/**
 * Agent 1 — Vision Agent
 * Analyzes uploaded photographs via Gemini Vision API when GEMINI_API_KEY is configured.
 * Falls back honestly to file metadata + manual review mode when unavailable.
 */
export async function runVisionAgent({ filePath, mimeType, originalName, userHints = {} }) {
  const startedAt = Date.now();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';

  let fileBuffer = null;
  let fileSizeBytes = 0;
  let dimensions = null;

  if (filePath && fs.existsSync(filePath)) {
    fileBuffer = fs.readFileSync(filePath);
    fileSizeBytes = fileBuffer.length;
    dimensions = parseImageDimensions(fileBuffer, mimeType);
  }

  if (apiKey && fileBuffer && mimeType?.startsWith('image/') && mimeType !== 'image/svg+xml') {
    try {
      const base64Data = fileBuffer.toString('base64');
      const prompt = `You are FINDORA's Vision Detective Agent examining a photograph of a lost or found personal item on a campus.
Return ONLY valid JSON with these exact keys:
{
  "category": "one of: ${ALLOWED_CATEGORIES.join(' | ')}",
  "itemType": "concise specific item type, e.g. Insulated Water Bottle",
  "primaryColor": "single primary color name",
  "secondaryColors": ["optional secondary colors"],
  "brand": "visible brand or empty string if unknown",
  "shape": "overall form/silhouette",
  "material": "primary material(s)",
  "distinctiveFeatures": ["visible scratches, stickers, wear marks, straps, engravings, logos, cases"],
  "suggestedTitle": "clean 3-6 word title",
  "suggestedDescription": "objective 1-2 sentence visual description",
  "confidenceNote": "brief note on visual clarity and any obscured details"
}
User context hint (optional, do not hallucinate unseen details): ${JSON.stringify(userHints)}`;

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        let cleanErr = errBody.slice(0, 200);
        try {
          const parsedErr = JSON.parse(errBody);
          cleanErr = parsedErr?.error?.message || cleanErr;
        } catch {
          // keep truncated raw error
        }
        throw new Error(`Gemini API HTTP ${response.status}: ${cleanErr}`);
      }

      const payload = await response.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleanedJsonText = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJsonText);

      const category = ALLOWED_CATEGORIES.includes(parsed.category)
        ? parsed.category
        : 'Other';

      const result = {
        aiAvailable: true,
        analysisSource: 'gemini_vision',
        modelUsed: model,
        fileMetadata: {
          originalName: originalName || 'upload',
          mimeType,
          fileSizeBytes,
          dimensions,
        },
        extracted: {
          category,
          itemType: cleanText(parsed.itemType || '', 80),
          primaryColor: cleanText(parsed.primaryColor || '', 40),
          secondaryColors: cleanStringArray(parsed.secondaryColors, 5, 30),
          brand: cleanText(parsed.brand || '', 60),
          shape: cleanText(parsed.shape || '', 60),
          material: cleanText(parsed.material || '', 60),
          distinctiveFeatures: cleanStringArray(parsed.distinctiveFeatures, 10, 100),
          suggestedTitle: cleanText(parsed.suggestedTitle || '', 100),
          suggestedDescription: cleanText(parsed.suggestedDescription || '', 400),
          confidenceNote: cleanText(parsed.confidenceNote || 'Analyzed via Gemini Vision.', 200),
        },
      };

      return {
        status: 'completed',
        durationMs: Date.now() - startedAt,
        inputSummary: `Image ${originalName || 'upload'} (${Math.round(fileSizeBytes / 1024)} KB, ${mimeType})`,
        outputSummary: `Gemini Vision identified ${result.extracted.itemType || category} (${result.extracted.primaryColor || 'unspecified color'}) with ${result.extracted.distinctiveFeatures.length} visual cues`,
        result,
      };
    } catch (error) {
      const fallback = buildHonestFallback({
        originalName,
        mimeType,
        fileSizeBytes,
        dimensions,
        userHints,
        reason: `Gemini Vision request failed (${error.message}). Switched to honest manual fallback.`,
      });
      return {
        status: 'fallback',
        durationMs: Date.now() - startedAt,
        inputSummary: `Image ${originalName || 'upload'} (${mimeType || 'unknown'})`,
        outputSummary: fallback.extracted.confidenceNote,
        result: fallback,
      };
    }
  }

  const reason = !apiKey
    ? 'GEMINI_API_KEY is not configured. Image saved securely; please review and enter visual details manually.'
    : 'No raster image provided for Gemini Vision; using structured manual inspection.';

  const fallback = buildHonestFallback({
    originalName,
    mimeType,
    fileSizeBytes,
    dimensions,
    userHints,
    reason,
  });

  return {
    status: 'fallback',
    durationMs: Date.now() - startedAt,
    inputSummary: originalName
      ? `Image ${originalName} (${Math.round(fileSizeBytes / 1024)} KB)`
      : 'Manual attribute submission (no image)',
    outputSummary: reason,
    result: fallback,
  };
}

function buildHonestFallback({
  originalName,
  mimeType,
  fileSizeBytes,
  dimensions,
  userHints,
  reason,
}) {
  const filenameHints = inferHintsFromFilename(originalName);
  const category = ALLOWED_CATEGORIES.includes(userHints?.category)
    ? userHints.category
    : filenameHints.matchedCategory || '';

  const primaryColor = cleanText(userHints?.primaryColor || filenameHints.matchedColor || '', 40);

  return {
    aiAvailable: false,
    analysisSource: 'manual_fallback',
    modelUsed: null,
    fileMetadata: {
      originalName: originalName || '',
      mimeType: mimeType || '',
      fileSizeBytes,
      dimensions,
    },
    extracted: {
      category,
      itemType: cleanText(userHints?.title || '', 80),
      primaryColor,
      secondaryColors: [],
      brand: cleanText(userHints?.brand || '', 60),
      shape: cleanText(userHints?.shape || '', 60),
      material: cleanText(userHints?.material || '', 60),
      distinctiveFeatures: cleanStringArray(userHints?.distinctiveFeatures || [], 10, 100),
      suggestedTitle: cleanText(userHints?.title || '', 100),
      suggestedDescription: cleanText(userHints?.description || '', 400),
      confidenceNote: reason,
    },
  };
}
