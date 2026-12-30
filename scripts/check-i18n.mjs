// Verifies that every literal `t('…')` key in src/ has a Chinese entry in
// src/i18n.ts. Dynamic keys built from metadata still fall back gracefully at
// runtime; this check catches the common copy additions that would otherwise be
// left in English only.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src');
const i18nPath = join(srcDir, 'i18n.ts');

const i18nSource = readFileSync(i18nPath, 'utf8');
const zhStart = i18nSource.indexOf('const ZH');
const zhEnd = i18nSource.indexOf('export function detectInitialLanguage');
const zhBlock = i18nSource.slice(zhStart, zhEnd);
const zhKeys = new Set();
for (const match of zhBlock.matchAll(/^\s*"((?:[^"\\]|\\.)*)"\s*:/gm)) {
  try {
    zhKeys.add(JSON.parse(`"${match[1]}"`));
  } catch {
    // Ignore malformed entries; the TypeScript compiler reports those.
  }
}

const usages = new Map();
function collect(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      collect(full);
      continue;
    }
    if (!/\.(tsx?|jsx?)$/.test(name) || /\.test\./.test(name)) continue;
    if (full === i18nPath) continue;
    const relative = full.slice(root.length + 1).replaceAll('\\', '/');
    const lines = readFileSync(full, 'utf8').split('\n');
    lines.forEach((line, index) => {
      const pattern = /\bt\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
      let match;
      while ((match = pattern.exec(line)) !== null) {
        const key = match[2].replace(/\\(['"\\])/g, '$1');
        if (!usages.has(key)) usages.set(key, `${relative}:${index + 1}`);
      }
    });
  }
}
collect(srcDir);

const missing = [...usages.keys()].filter((key) => !zhKeys.has(key)).sort();
if (missing.length > 0) {
  console.error(`Missing ${missing.length} Chinese translation(s):`);
  for (const key of missing) {
    console.error(`  - ${JSON.stringify(key)}  @ ${usages.get(key)}`);
  }
  process.exit(1);
}

console.log(`i18n check passed: ${usages.size} literal keys covered by ${zhKeys.size} dictionary entries.`);
