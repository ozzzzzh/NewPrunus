import express from 'express';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLlmApiMiddleware } from './llm-api.mjs';
import { createAccountApiMiddleware } from './account-api.mjs';
import { createCommunityApiMiddleware } from './community-api.mjs';
import { createMaterialsApiMiddleware } from './materials-api.mjs';
import { getLlmStatus, loadEnv } from './llm.mjs';

loadEnv();

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(projectRoot, 'dist');
const port = Number(process.env.PORT) || 4173;
const host = process.env.HOST || '127.0.0.1';

const app = express();
app.disable('x-powered-by');
if ((process.env.TRUST_PROXY ?? '0').trim() === '1') app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(createCommunityApiMiddleware());
app.use(createMaterialsApiMiddleware());
app.use(createAccountApiMiddleware());
app.use(createLlmApiMiddleware());

if (existsSync(join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    // Missing assets should stay 404 instead of receiving index.html.
    if (req.path.includes('.')) {
      res.status(404).type('text/plain').send('Not found');
      return;
    }
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(join(distDir, 'index.html'));
  });
} else {
  app.use((req, res) => {
    res
      .status(503)
      .type('text/plain')
      .send('Build output not found. Run "npm run build" first, then start the server again.');
  });
}

const server = app.listen(port, host, () => {
  const status = getLlmStatus();
  console.log(`Skilltrail server: http://${host}:${port}`);
  console.log(
    status.configured
      ? `External LLM enabled: ${status.model}${status.provider ? ` (${status.provider})` : ''}`
      : 'External LLM not configured; the local engine will be used.',
  );
});

server.on('error', (error) => {
  console.error(`[server] ${error.message}`);
  process.exitCode = 1;
});
