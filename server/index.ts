import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import authRoutes from './routes/auth';
import linkRoutes from './routes/links';
import publicRoutes from './routes/public';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const isProd = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));

// --- API routes ---
app.use('/api/auth', authRoutes);
app.use('/api/links', linkRoutes);
app.use('/api', publicRoutes);

// --- Health check ---
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'biolink-api',
    env: process.env.NODE_ENV ?? 'development',
    time: new Date().toISOString(),
  });
});

// --- Serve built frontend in production ---
if (isProd) {
  const clientDist = path.resolve(__dirname, '../client');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    // SPA fallback for client-side routes like /u/:username
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `[BioLink] server listening on http://0.0.0.0:${PORT} (${process.env.NODE_ENV ?? 'development'})`
  );
});
