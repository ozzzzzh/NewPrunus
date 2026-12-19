export function normalizeLanguage(value) {
  const text = String(value ?? '').trim().toLowerCase();
  if (text === 'zh' || text === 'zh-cn' || text.startsWith('zh-')) return 'zh';
  if (text === 'en' || text === 'en-us' || text.startsWith('en-')) return 'en';
  return 'auto';
}

export function inferLanguage(topic) {
  return /[\u3400-\u9fff]/.test(topic) ? 'zh' : 'en';
}

export function resolveLanguage(language, topic) {
  const normalized = normalizeLanguage(language);
  return normalized === 'auto' ? inferLanguage(topic) : normalized;
}
