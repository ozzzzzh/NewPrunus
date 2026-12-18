import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const BASE = process.env.CAPTURE_BASE_URL ?? 'http://127.0.0.1:4173';
const OUT = 'screenshots';
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function settle(page, delay = 350) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(delay);
}

/* --------------------------- Desktop: guest home -------------------------- */
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    locale: 'en-US',
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'What do you want to learn?' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/01-dashboard-guest.png`, fullPage: true });

  /* ------------------------- Desktop: demo workspace ------------------------ */
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByRole('heading', { name: 'Create your account' }).waitFor();
  await settle(page, 250);
  await page.screenshot({ path: `${OUT}/02-auth-modal.png` });
  await page.getByRole('button', { name: /Explore the demo workspace/ }).click();
  await page.getByRole('heading', { name: 'Pick up where you left off' }).waitFor();
  await page.waitForTimeout(3300);
  await settle(page, 500);
  await page.screenshot({ path: `${OUT}/03-dashboard-demo.png`, fullPage: true });

  const ids = await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('skilltrail.v1.session') ?? 'null');
    const data = JSON.parse(localStorage.getItem(`skilltrail.v1.data.${session}`) ?? '{"items":[]}');
    return Object.fromEntries(data.items.map((item) => [item.title, item.id]));
  });

  await page.goto(`${BASE}/learn/${ids.React}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1, name: 'React' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/04-course-view.png`, fullPage: true });
  const outline = page.getByRole('navigation', { name: 'Course outline' }).first();
  if ((await outline.getByRole('button').count()) > 1) {
    await outline.getByRole('button').nth(1).click();
  }
  await page.getByRole('article').waitFor();
  await settle(page, 400);
  await page.screenshot({ path: `${OUT}/05-course-lesson.png`, fullPage: true });

  await page.goto(`${BASE}/learn/${ids['System Design']}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1, name: 'System Design' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/06-roadmap-view.png`, fullPage: true });
  await page.locator('[data-testid^="roadmap-node-"]').first().click();
  await page.getByRole('dialog', { name: 'Milestone details' }).waitFor();
  await settle(page, 400);
  await page.screenshot({ path: `${OUT}/07-roadmap-drawer.png` });
  await page.keyboard.press('Escape');

  const guideId = Object.entries(ids).find(([title]) => title.includes('GEO'))?.[1];
  if (guideId) {
    await page.goto(`${BASE}/learn/${guideId}`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { level: 1, name: /Generative Engine Optimization/ }).waitFor();
    await settle(page, 700);
    await page.screenshot({ path: `${OUT}/08-guide-view.png` });
  }

  const quizId = ids['PostgreSQL Performance Tuning'];
  await page.goto(`${BASE}/learn/${quizId}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Ready to check your understanding?' }).waitFor();
  await settle(page, 500);
  await page.screenshot({ path: `${OUT}/09-quiz-intro.png`, fullPage: true });
  await page.getByRole('button', { name: /Retake quiz/ }).click();
  await page.locator('[aria-pressed]').first().waitFor();
  await settle(page, 300);
  await page.screenshot({ path: `${OUT}/10-quiz-question.png`, fullPage: true });

  await page.goto(`${BASE}/library`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: "Everything you're learning" }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/11-library.png`, fullPage: true });

  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Start from a proven path' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/12-explore.png`, fullPage: true });

  // Finish the SQL quiz with the correct answers to capture the result + review state.
  await page.goto(`${BASE}/learn/${quizId}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Ready to check your understanding?' }).waitFor();
  await page.getByRole('button', { name: /Retake quiz/ }).click();
  const sqlAnswers = [
    'A composite index on (tenant_id, created_at)',
    'It executes the query and shows actual timings, rows and buffer usage',
    'WHERE email = $1',
    'Use keyset pagination with WHERE id > last_seen_id ORDER BY id LIMIT 20',
    'Run EXPLAIN (ANALYZE, BUFFERS) and inspect row estimates, actual rows and the slowest node',
  ];
  for (let index = 0; index < sqlAnswers.length; index += 1) {
    await page.getByRole('button', { name: sqlAnswers[index] }).click();
    if (index < sqlAnswers.length - 1) {
      await page.getByRole('button', { name: 'Next question' }).click();
    }
  }
  await page.getByRole('button', { name: /Submit answers/ }).click();
  await page.getByRole('heading', { name: 'Outstanding work.' }).waitFor();
  await page.waitForTimeout(3300);
  await settle(page, 400);
  await page.screenshot({ path: `${OUT}/15-quiz-results.png`, fullPage: true });

  await context.close();
}

/* ------------------------------ Mobile capture ----------------------------- */
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'What do you want to learn?' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/13-mobile-dashboard.png`, fullPage: true });

  await page.getByLabel('Learning goal').fill('React');
  await page.getByRole('tab', { name: 'Roadmap' }).click();
  await page.getByRole('button', { name: /^Generate roadmap$/ }).click();
  await page.waitForURL(/\/learn\/roadmap-/);
  await page.getByRole('group', { name: /roadmap/i }).waitFor();
  await page.waitForTimeout(3300);
  await settle(page, 500);
  await page.screenshot({ path: `${OUT}/14-mobile-roadmap.png`, fullPage: true });

  await context.close();
}

/* ------------------------------ Chinese capture ---------------------------- */
{
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    locale: 'zh-CN',
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '你想学什么？' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/zh-01-dashboard.png`, fullPage: true });

  await page.getByRole('button', { name: '免费开始' }).click();
  await page.getByRole('heading', { name: '创建账号' }).waitFor();
  await settle(page, 250);
  await page.screenshot({ path: `${OUT}/zh-02-auth.png` });

  await page.getByRole('button', { name: '体验演示工作区' }).click();
  await page.getByRole('heading', { name: '继续上次的学习' }).waitFor();
  await page.waitForTimeout(3300);
  await settle(page, 500);
  await page.screenshot({ path: `${OUT}/zh-03-dashboard-demo.png`, fullPage: true });

  const ids = await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('skilltrail.v1.session') ?? 'null');
    const data = JSON.parse(localStorage.getItem(`skilltrail.v1.data.${session}`) ?? '{"items":[]}');
    return Object.fromEntries(data.items.map((item) => [item.title, item.id]));
  });

  await page.goto(`${BASE}/explore`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '从一条精选路径开始' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/zh-04-explore.png`, fullPage: true });

  await page.goto(`${BASE}/library`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '你的全部学习内容' }).waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/zh-05-library.png`, fullPage: true });

  await page.goto(`${BASE}/learn/${ids.React}`, { waitUntil: 'networkidle' });
  await page.getByText('课程进度').waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/zh-06-course.png`, fullPage: true });
  const zhOutline = page.getByRole('navigation', { name: '课程大纲' }).first();
  if ((await zhOutline.getByRole('button').count()) > 1) {
    await zhOutline.getByRole('button').nth(1).click();
  }
  await page.getByRole('article').waitFor();
  await settle(page, 400);
  await page.screenshot({ path: `${OUT}/zh-07-course-lesson.png`, fullPage: true });

  await page.goto(`${BASE}/learn/${ids['系统设计']}`, { waitUntil: 'networkidle' });
  await page.getByText('路线图进度').waitFor();
  await settle(page, 700);
  await page.screenshot({ path: `${OUT}/zh-08-roadmap.png`, fullPage: true });
  await page.locator('[data-testid^="roadmap-node-"]').first().click();
  await page.getByRole('dialog', { name: '里程碑详情' }).waitFor();
  await settle(page, 400);
  await page.screenshot({ path: `${OUT}/zh-09-roadmap-drawer.png` });
  await page.keyboard.press('Escape');

  const guideId = Object.entries(ids).find(([title]) => title.includes('GEO'))?.[1];
  if (guideId) {
    await page.goto(`${BASE}/learn/${guideId}`, { waitUntil: 'networkidle' });
    await page.getByText('阅读进度').waitFor();
    await settle(page, 700);
    await page.screenshot({ path: `${OUT}/zh-10-guide.png` });
  }

  const quizId = ids['PostgreSQL 与 SQL 性能调优'];
  await page.goto(`${BASE}/learn/${quizId}`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '准备好检验一下了吗？' }).waitFor();
  await settle(page, 500);
  await page.screenshot({ path: `${OUT}/zh-11-quiz.png`, fullPage: true });

  await context.close();
}

await browser.close();
console.log('Screenshots written to', OUT);
