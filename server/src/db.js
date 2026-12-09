import './env.js';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

const configuredPath = process.env.DATABASE_PATH
  ? path.resolve(repoRoot, process.env.DATABASE_PATH)
  : path.resolve(__dirname, '../data/findora.db');

fs.mkdirSync(path.dirname(configuredPath), { recursive: true });

export const db = new DatabaseSync(configuredPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT DEFAULT '',
    password_salt TEXT DEFAULT '',
    google_sub TEXT UNIQUE,
    avatar_url TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT '',
    type TEXT NOT NULL CHECK (type IN ('lost', 'found')),
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    primary_color TEXT DEFAULT '',
    secondary_colors TEXT DEFAULT '[]',
    brand TEXT DEFAULT '',
    shape TEXT DEFAULT '',
    material TEXT DEFAULT '',
    distinctive_features TEXT DEFAULT '[]',
    location_name TEXT NOT NULL,
    location_zone TEXT NOT NULL,
    event_time TEXT NOT NULL,
    reporter_name TEXT NOT NULL,
    reporter_contact TEXT NOT NULL,
    image_url TEXT DEFAULT '',
    image_mime TEXT DEFAULT '',
    image_analysis_json TEXT DEFAULT '{}',
    analysis_source TEXT NOT NULL DEFAULT 'manual_fallback',
    private_clues TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'reported',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    lost_report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    found_report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    score REAL NOT NULL,
    confidence_tier TEXT NOT NULL,
    breakdown_json TEXT NOT NULL,
    matching_characteristics TEXT NOT NULL DEFAULT '[]',
    conflicting_characteristics TEXT NOT NULL DEFAULT '[]',
    explanation TEXT NOT NULL,
    discovered_direction TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(lost_report_id, found_report_id)
  );

  CREATE TABLE IF NOT EXISTS verifications (
    id TEXT PRIMARY KEY,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    claimant_user_id TEXT DEFAULT '',
    claimant_name TEXT NOT NULL,
    claimant_contact TEXT NOT NULL,
    questions_json TEXT NOT NULL DEFAULT '[]',
    claimant_answers_json TEXT DEFAULT '[]',
    evaluation_json TEXT DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'awaiting_claimant',
    reviewer_note TEXT DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT DEFAULT '',
    event_type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    recipient_role TEXT NOT NULL DEFAULT 'all',
    related_report_id TEXT DEFAULT '',
    related_match_id TEXT DEFAULT '',
    related_verification_id TEXT DEFAULT '',
    is_read INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT PRIMARY KEY,
    workflow_id TEXT NOT NULL,
    workflow_name TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    task_title TEXT NOT NULL,
    status TEXT NOT NULL,
    input_summary TEXT NOT NULL,
    output_summary TEXT NOT NULL,
    details_json TEXT DEFAULT '{}',
    duration_ms INTEGER NOT NULL DEFAULT 0,
    related_report_id TEXT DEFAULT '',
    related_match_id TEXT DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS recovery_events (
    id TEXT PRIMARY KEY,
    match_id TEXT DEFAULT '',
    report_id TEXT DEFAULT '',
    stage TEXT NOT NULL,
    title TEXT NOT NULL,
    notes TEXT NOT NULL,
    handover_location TEXT DEFAULT '',
    handover_time TEXT DEFAULT '',
    handover_code TEXT DEFAULT '',
    actor TEXT NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
`);

// Safe migrations for pre-existing local SQLite databases
function ensureColumn(table, column, definition) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('reports', 'user_id', "TEXT DEFAULT ''");
ensureColumn('verifications', 'claimant_user_id', "TEXT DEFAULT ''");
ensureColumn('notifications', 'user_id', "TEXT DEFAULT ''");

export function parseJsonSafe(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function maskContact(contact) {
  if (!contact || typeof contact !== 'string') return 'Protected';
  const trimmed = contact.trim();
  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    const prefix = local.slice(0, 2);
    return `${prefix}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
  }
  if (trimmed.length <= 4) return '****';
  return `${trimmed.slice(0, 2)}${'*'.repeat(trimmed.length - 4)}${trimmed.slice(-2)}`;
}

/**
 * Strips sensitive fields (private_clues, raw contact) before returning a report to public views.
 */
export function serializePublicReport(row) {
  if (!row) return null;
  const clues = parseJsonSafe(row.private_clues, []);
  return {
    id: row.id,
    ownerUserId: row.user_id || '',
    type: row.type,
    title: row.title,
    category: row.category,
    description: row.description,
    primaryColor: row.primary_color || '',
    secondaryColors: parseJsonSafe(row.secondary_colors, []),
    brand: row.brand || '',
    shape: row.shape || '',
    material: row.material || '',
    distinctiveFeatures: parseJsonSafe(row.distinctive_features, []),
    locationName: row.location_name,
    locationZone: row.location_zone,
    eventTime: row.event_time,
    reporterName: row.reporter_name,
    reporterContactMasked: maskContact(row.reporter_contact),
    imageUrl: row.image_url || '',
    imageMime: row.image_mime || '',
    imageAnalysis: parseJsonSafe(row.image_analysis_json, {}),
    analysisSource: row.analysis_source,
    hasPrivateClues: Array.isArray(clues) && clues.length > 0,
    privateClueCount: Array.isArray(clues) ? clues.length : 0,
    status: row.status,
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
