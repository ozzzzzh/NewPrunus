// The LLM proxy (status / generate / outline / detail / exercises / chat) with
// per-call time budgets, cached research and tolerant output repair is served by
// llmApiPlugin. Its implementation is split across server/llm-api.mjs,
// server/llm-config.mjs, server/llm-prompts.mjs, server/llm-normalize.mjs,
// server/llm-client.mjs and server/llm-service.mjs (llm.mjs is the public facade).
// The web client lazy-loads routes and heavy widgets (React Flow, KaTeX) so the
// first paint only ships the shell and the active page.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { llmApiPlugin } from './server/llm-api.mjs';
import { accountApiPlugin } from './server/account-api.mjs';
import { communityApiPlugin } from './server/community-api.mjs';
import { materialsApiPlugin } from './server/materials-api.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version?: string;
};
let commit = '';
try {
  commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
    .toString()
    .trim();
} catch {
  commit = '';
}
const appVersion = `v${pkg.version ?? '0.0.0'}${commit ? ` (${commit})` : ''}`;
const buildTime = new Date().toISOString();

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_BUILD_TIME__: JSON.stringify(buildTime),
  },
  plugins: [
    react(),
    tailwindcss(),
    communityApiPlugin(),
    materialsApiPlugin(),
    accountApiPlugin(),
    llmApiPlugin(),
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
