// The LLM proxy (status / generate / outline / detail) with per-call time
// budgets and tolerant detail repair is served by llmApiPlugin.
// Keep this plugin in sync with server/llm-api.mjs, server/llm.mjs and the
// outline / exercise / tutor prompts, including token-budget growth on truncated responses
// structured lesson sections, wide reading, paginated exercises, monochrome day/night themes,
// full-screen navigation, and cached online research for official/custom learning scopes.
// The collapsed header is intentionally transparent and minimal; brand purple
// returns to the chrome while the reading column stays neutral.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { llmApiPlugin } from './server/llm-api.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), llmApiPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
