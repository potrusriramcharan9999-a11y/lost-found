import crypto from 'node:crypto';

export const ALLOWED_CATEGORIES = [
  'Backpack & Bags',
  'Drinkware',
  'Wallets & Cards',
  'Audio & Tech',
  'Notebooks & Stationery',
  'ID & Badges',
  'Keys',
  'Clothing & Eyewear',
  'Other',
];

export const CAMPUS_ZONES = [
  'Library & Commons',
  'Engineering Quad',
  'Student Union',
  'Science Center',
  'Athletics & Rec',
  'Dining & Cafes',
  'Residence Halls',
  'Transit & Parking',
];

export const RECOVERY_STAGES = [
  'reported',
  'matched',
  'verification_pending',
  'verified',
  'handover_arranged',
  'recovered',
];

export const VALID_STAGE_TRANSITIONS = {
  reported: ['matched'],
  matched: ['verification_pending'],
  verification_pending: ['verified', 'matched'],
  verified: ['handover_arranged', 'recovered'],
  handover_arranged: ['recovered'],
  recovered: [],
};

export function generateId(prefix) {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${rand}`;
}

export function cleanText(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function cleanStringArray(value, maxItems = 12, maxItemLength = 80) {
  if (!Array.isArray(value)) {
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((item) => item.trim().slice(0, maxItemLength))
        .filter(Boolean)
        .slice(0, maxItems);
    }
    return [];
  }
  return value
    .map((item) => (typeof item === 'string' ? item.trim().slice(0, maxItemLength) : ''))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function validatePrivateClues(clues) {
  if (!Array.isArray(clues)) return [];
  return clues
    .map((clue, index) => {
      if (!clue || typeof clue !== 'object') return null;
      const prompt = cleanText(clue.prompt || '', 180);
      const answer = cleanText(clue.answer || '', 180);
      const category = cleanText(clue.category || 'identifying_detail', 40);
      if (!prompt || !answer) return null;
      return {
        id: cleanText(clue.id || `clue-${index + 1}`, 32),
        prompt,
        answer,
        category,
      };
    })
    .filter(Boolean)
    .slice(0, 6);
}

export function validateReportPayload(body) {
  const errors = [];
  const type = body?.type === 'lost' || body?.type === 'found' ? body.type : null;
  if (!type) errors.push('Report type must be "lost" or "found".');

  const title = cleanText(body?.title, 120);
  if (title.length < 3) errors.push('Item title must be at least 3 characters.');

  const category = cleanText(body?.category, 60);
  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}.`);
  }

  const description = cleanText(body?.description, 1200);
  if (description.length < 8) errors.push('Description must be at least 8 characters.');

  const locationName = cleanText(body?.locationName, 140);
  if (locationName.length < 2) errors.push('Specific location name is required.');

  const locationZone = cleanText(body?.locationZone, 80) || 'Library & Commons';
  const eventTime = cleanText(body?.eventTime, 64) || new Date().toISOString();
  if (Number.isNaN(Date.parse(eventTime))) {
    errors.push('Event time must be a valid date/time.');
  }

  const reporterName = cleanText(body?.reporterName, 80);
  if (reporterName.length < 2) errors.push('Reporter name is required.');

  const reporterContact = cleanText(body?.reporterContact, 120);
  if (reporterContact.length < 3) errors.push('Reporter contact is required.');

  return {
    errors,
    data: {
      type,
      title,
      category,
      description,
      primaryColor: cleanText(body?.primaryColor, 40),
      secondaryColors: cleanStringArray(body?.secondaryColors, 6, 40),
      brand: cleanText(body?.brand, 60),
      shape: cleanText(body?.shape, 60),
      material: cleanText(body?.material, 60),
      distinctiveFeatures: cleanStringArray(body?.distinctiveFeatures, 10, 100),
      locationName,
      locationZone,
      eventTime: new Date(eventTime).toISOString(),
      reporterName,
      reporterContact,
      imageUrl: cleanText(body?.imageUrl, 300),
      imageMime: cleanText(body?.imageMime, 60),
      imageAnalysis:
        body?.imageAnalysis && typeof body.imageAnalysis === 'object' ? body.imageAnalysis : {},
      analysisSource: cleanText(body?.analysisSource, 40) || 'manual_fallback',
      privateClues: validatePrivateClues(body?.privateClues),
    },
  };
}
