import multer from 'multer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from '../db.js';
import { ensureDemoAssets } from '../demoAssets.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const serverRoot = path.resolve(__dirname, '../..');
export const bundledUploadDir = path.join(serverRoot, 'uploads');
export const uploadDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'findora-uploads')
  : bundledUploadDir;

export const ALLOWED_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Prepares local or temporary upload directory and writes demo SVG illustrations.
 */
export function initUploadStorage() {
  fs.mkdirSync(uploadDir, { recursive: true });
  ensureDemoAssets(uploadDir);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_EXT[file.mimetype] || '.bin';
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    cb(null, `user-${unique}${ext}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_EXT[file.mimetype]) {
      return cb(new Error('Only JPEG, PNG, and WebP photographs up to 5 MB are allowed.'));
    }
    cb(null, true);
  },
});

/**
 * Persists an uploaded image binary inside SQLite uploads_store for restart durability.
 */
export function persistUploadBinary(filename, mimeType, filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  db.prepare(`
    INSERT OR REPLACE INTO uploads_store (filename, mime_type, data, created_at)
    VALUES (?, ?, ?, ?)
  `).run(filename, mimeType, fileBuffer, new Date().toISOString());
}

/**
 * Restores an uploaded image from SQLite uploads_store if missing on disk.
 */
export function resolveUploadFilePath(imageUrl) {
  const filename = path.basename(imageUrl || '');
  const fullPath = path.join(uploadDir, filename);
  if (fs.existsSync(fullPath)) {
    return { filename, fullPath };
  }
  const stored = db
    .prepare('SELECT data FROM uploads_store WHERE filename = ?')
    .get(filename);
  if (!stored) {
    return null;
  }
  fs.mkdirSync(uploadDir, { recursive: true });
  fs.writeFileSync(fullPath, Buffer.from(stored.data));
  return { filename, fullPath };
}
