// The LLM proxy (status / generate / outline / detail / exercises / chat) with
// per-call time budgets, cached research and tolerant output repair is served by
// llmApiPlugin. Its implementation is split across server/llm-api.mjs,
// server/llm-config.mjs, server/llm-prompts.mjs, server/llm-normalize.mjs,
// server/llm-client.mjs and server/llm-service.mjs (llm.mjs is the public facade).
// The web client lazy-loads routes and heavy widgets (React Flow, KaTeX) so the
// first paint only ships the shell and the active page.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { llmApiPlugin } from './server/llm-api.mjs';
import { communityApiPlugin } from './server/community-api.mjs';
import { materialsApiPlugin } from './server/materials-api.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), communityApiPlugin(), materialsApiPlugin(), llmApiPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
