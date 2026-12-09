import { db, parseJsonSafe, serializePublicReport } from '../db.js';
import { ALLOWED_CATEGORIES, cleanText, generateId } from '../utils/validation.js';

/**
 * Queries reports matching optional type, category, zone, status, and keyword filters.
 */
export function findPublicReports({ type, category, zone, status, q } = {}) {
  const clauses = [];
  const params = [];

  if (type === 'lost' || type === 'found') {
    clauses.push('type = ?');
    params.push(type);
  }
  if (category && category !== 'all') {
    clauses.push('category = ?');
    params.push(category);
  }
  if (zone && zone !== 'all') {
    clauses.push('location_zone = ?');
    params.push(zone);
  }
  if (status && status !== 'all') {
    clauses.push('status = ?');
    params.push(status);
  }
  if (q && typeof q === 'string' && q.trim()) {
    const like = `%${q.trim()}%`;
    clauses.push(
      '(title LIKE ? OR description LIKE ? OR brand LIKE ? OR primary_color LIKE ? OR location_name LIKE ?)'
    );
    params.push(like, like, like, like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM reports ${where} ORDER BY created_at DESC`)
    .all(...params);

  return rows.map(serializePublicReport);
}

/**
 * Inserts a validated report payload into SQLite and returns the raw database row.
 */
export function createReportRecord(data) {
  const id = generateId(data.type === 'found' ? 'REP-F' : 'REP-L');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO reports (
      id, type, title, category, description, primary_color, secondary_colors,
      brand, shape, material, distinctive_features, location_name, location_zone,
      event_time, reporter_name, reporter_contact, image_url, image_mime,
      image_analysis_json, analysis_source, private_clues, status, is_demo,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'reported', 0, ?, ?)
  `).run(
    id,
    data.type,
    data.title,
    data.category,
    data.description,
    data.primaryColor,
    JSON.stringify(data.secondaryColors),
    data.brand,
    data.shape,
    data.material,
    JSON.stringify(data.distinctiveFeatures),
    data.locationName,
    data.locationZone,
    data.eventTime,
    data.reporterName,
    data.reporterContact,
    data.imageUrl,
    data.imageMime,
    JSON.stringify(data.imageAnalysis),
    data.analysisSource,
    JSON.stringify(data.privateClues),
    now,
    now
  );

  return db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
}

/**
 * Applies manual visual attribute corrections to an existing report row.
 */
export function updateReportManualTraits(existing, updates) {
  const now = new Date().toISOString();
  const category = ALLOWED_CATEGORIES.includes(updates?.category)
    ? updates.category
    : existing.category;
  const primaryColor = cleanText(updates?.primaryColor ?? existing.primary_color, 40);
  const brand = cleanText(updates?.brand ?? existing.brand, 60);
  const material = cleanText(updates?.material ?? existing.material, 60);
  const shape = cleanText(updates?.shape ?? existing.shape, 60);
  const features = Array.isArray(updates?.distinctiveFeatures)
    ? updates.distinctiveFeatures.map((f) => cleanText(f, 100)).filter(Boolean)
    : parseJsonSafe(existing.distinctive_features, []);

  db.prepare(`
    UPDATE reports
    SET category = ?, primary_color = ?, brand = ?, material = ?, shape = ?,
        distinctive_features = ?, analysis_source = 'manual_edited', updated_at = ?
    WHERE id = ?
  `).run(
    category,
    primaryColor,
    brand,
    material,
    shape,
    JSON.stringify(features),
    now,
    existing.id
  );

  return db.prepare('SELECT * FROM reports WHERE id = ?').get(existing.id);
}

/**
 * Persists re-evaluated Vision Agent analysis onto an existing report row.
 */
export function applyReportVisionResult(reportId, visionResult) {
  const ext = visionResult.extracted || {};
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE reports
    SET primary_color = CASE WHEN ? != '' THEN ? ELSE primary_color END,
        brand = CASE WHEN ? != '' THEN ? ELSE brand END,
        material = CASE WHEN ? != '' THEN ? ELSE material END,
        shape = CASE WHEN ? != '' THEN ? ELSE shape END,
        image_analysis_json = ?,
        analysis_source = ?,
        updated_at = ?
    WHERE id = ?
  `).run(
    ext.primaryColor || '',
    ext.primaryColor || '',
    ext.brand || '',
    ext.brand || '',
    ext.material || '',
    ext.material || '',
    ext.shape || '',
    ext.shape || '',
    JSON.stringify(visionResult),
    visionResult.analysisSource,
    now,
    reportId
  );

  return db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);
}
