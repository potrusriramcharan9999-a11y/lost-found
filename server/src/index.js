import './env.js';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';

import { db } from './db.js';
import { isGeminiConfigured } from './utils/geminiClient.js';
import {
  bundledUploadDir,
  initUploadStorage,
  serverRoot,
  uploadDir,
} from './utils/uploadConfig.js';
import { seedDemoData } from './seed.js';

import reportsRoutes from './routes/reportsRoutes.js';
import matchesRoutes from './routes/matchesRoutes.js';
import verificationRoutes from './routes/verificationRoutes.js';
import recoveryRoutes from './routes/recoveryRoutes.js';
import systemRoutes from './routes/systemRoutes.js';

const clientDistDir = path.resolve(serverRoot, '../client/dist');

initUploadStorage();
seedDemoData(false);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN
      ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim())
      : true,
  })
);
app.use(express.json({ limit: '2mb' }));

// Serve uploaded photographs from disk, bundled assets, or SQLite uploads_store fallback
app.use('/uploads', express.static(uploadDir));
if (bundledUploadDir !== uploadDir) {
  app.use('/uploads', express.static(bundledUploadDir));
}
app.get('/uploads/:filename', (req, res, next) => {
  const safeName = path.basename(req.params.filename || '');
  const row = db
    .prepare('SELECT mime_type, data FROM uploads_store WHERE filename = ?')
    .get(safeName);
  if (!row) return next();
  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(Buffer.from(row.data));
});

// Mount modular API routers
app.use('/api', systemRoutes);
app.use('/api', reportsRoutes);
app.use('/api', matchesRoutes);
app.use('/api', verificationRoutes);
app.use('/api', recoveryRoutes);

// Serve built client in production if present
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `FINDORA server listening on http://0.0.0.0:${PORT} (Gemini Vision: ${
        isGeminiConfigured() ? 'enabled' : 'manual fallback mode'
      })`
    );
  });
}

export { app };
export default app;
