import { mkdir, readdir, rm } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const BASE = process.env.CAPTURE_BASE_URL ?? 'http://127.0.0.1:4173';
const OUT = 'screenshots/current';

await mkdir(OUT, { recursive: true });
for (const entry of await readdir(OUT)) {
  if (entry.toLowerCase().endsWith('.png')) await rm(`${OUT}/${entry}`);
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function settle(page, delay = 400) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(delay);
}

async function dismissCookies(page, label = 'Understood') {
  const button = page.getByRole('button', { name: label, exact: true });
  if ((await button.count()) > 0) await button.first().click();
}

async function shot(page, name, fullPage = false) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(page, 400);
  await page.mouse.move(4, 4);
  await page.screenshot({ path: `${OUT}/${name}`, fullPage });
}

function makeContext(options) {
  return browser.newContext({
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    ...options,
  });
}

/* --------------------------- English desktop --------------------------- */
{
  const context = await makeContext({
    viewport: { width: 1600, height: 1100 },
    locale: 'en-US',
  });
  const page = await context.newPage();

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'What do you want to learn?' }).waitFor();
  await dismissCookies(page);
  await settle(page, 600);
  await shot(page, '01-dashboard-guest.png', true);

  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByRole('heading', { name: 'Create your account' }).waitFor();
  await shot(page, '02-auth-modal.png');

  await page.getByRole('button', { name: /Explore the demo workspace/ }).click();
  await page.getByRole('heading', { name: 'Other courses' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(3800);
  await shot(page, '03-dashboard-demo.png', true);

  // Add two local courses so the dashboard shows both full-width groups and
  // the current-page tab plus recent tabs.
  for (const topic of [
    'Frontend UI basics: build with HTML and CSS',
    'ESP32 embedded systems: schematics and PCB',
  ]) {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    const learnNew = page.getByRole('button', { name: /Learn something new/ });
    if ((await learnNew.getAttribute('aria-expanded')) === 'false') await learnNew.click();
    await page.getByLabel('Learning goal').fill(topic);
    await page.getByRole('button', { name: 'Generate learning plan' }).click();
    await page.getByRole('button', { name: 'Confirm and generate' }).waitFor({ timeout: 15000 });
    await page.getByRole('button', { name: 'Confirm and generate' }).click();
    await page.waitForURL(/\/learn\/course-/, { timeout: 30000 });
    await page.getByRole('heading', { name: 'Course progress' }).first().waitFor({ timeout: 15000 }).catch(() => {});
  }

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Other courses' }).waitFor();
  await page.waitForTimeout(3800);
  await shot(page, '04-dashboard-course-stacks.png', true);

  await page.getByRole('link', { name: 'React', exact: true }).first().click();
  await page.waitForURL(/\/learn\//);
  await page.getByRole('heading', { level: 1, name: 'React' }).waitFor({ timeout: 15000 });
  await page.locator('article').last().waitFor({ timeout: 15000 });
  await page.getByText('Practice task', { exact: true }).waitFor({ timeout: 10000 }).catch(() => {});
  await page.locator('.react-flow').waitFor({ timeout: 10000 }).catch(() => {});
  await shot(page, '05-course-react.png');

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Other courses' }).waitFor();
  await page.getByRole('tab', { name: 'PostgreSQL tuning' }).click();
  const quizArticle = page.locator('article').filter({ hasText: 'PostgreSQL Performance Tuning' });
  await quizArticle.getByRole('link', { name: 'Continue learning', exact: true }).click();
  await page.waitForURL(/\/learn\//);
  await page.getByRole('heading', { name: 'Ready to check your understanding?' }).waitFor();
  await shot(page, '06-quiz-intro.png');
  await page.getByRole('button', { name: /Retake quiz/ }).click();
  await page.locator('[aria-pressed]').first().waitFor({ timeout: 15000 });
  await page.locator('[aria-pressed]').first().click();
  await shot(page, '07-quiz-question.png');

  await page.goto(BASE + '/library', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: "Everything you're learning" }).waitFor();
  await settle(page, 500);
  await shot(page, '08-library.png');

  await page.goto(BASE + '/explore', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Start from a proven path' }).waitFor();
  await settle(page, 500);
  await shot(page, '09-explore.png');

  await page.goto(BASE + '/progress', { waitUntil: 'networkidle' });
  await page.getByText('Your progress & calendar').first().waitFor();
  await settle(page, 500);
  await shot(page, '10-progress.png', true);

  await page.goto(BASE + '/profile', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Your learning space' }).waitFor();
  await settle(page, 500);
  await shot(page, '11-profile.png');

  await page.goto(BASE + '/pricing', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Plans for steady learning' }).waitFor();
  await settle(page, 500);
  await shot(page, '12-pricing.png');

  await page.goto(BASE + '/billing', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Billing and usage' }).waitFor();
  await settle(page, 500);
  await shot(page, '13-billing.png');

  await page.goto(BASE + '/community', { waitUntil: 'networkidle' });
  await page.getByText('Shared paths', { exact: true }).first().waitFor();
  await settle(page, 500);
  await shot(page, '14-community.png');

  await context.close();
}

/* ---------------------------- English mobile ---------------------------- */
{
  const context = await makeContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'What do you want to learn?' }).waitFor();
  await dismissCookies(page);
  await settle(page, 600);
  await shot(page, '15-mobile-dashboard.png', true);
  await context.close();
}

/* --------------------------- Chinese desktop --------------------------- */
{
  const context = await makeContext({
    viewport: { width: 1600, height: 1100 },
    locale: 'zh-CN',
  });
  const page = await context.newPage();

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '你想学什么？' }).waitFor();
  await dismissCookies(page, '知道了');
  await settle(page, 600);
  await shot(page, 'zh-01-dashboard-guest.png', true);

  await page.getByRole('button', { name: '免费开始' }).click();
  await page.getByRole('heading', { name: '创建账号' }).waitFor();
  await shot(page, 'zh-02-auth-modal.png');

  await page.getByRole('button', { name: '体验演示工作区' }).click();
  await page.getByRole('heading', { name: '其他课程' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(3800);
  await shot(page, 'zh-03-dashboard-demo.png', true);

  await page.goto(BASE + '/explore', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '从一条精选路径开始' }).waitFor();
  await settle(page, 500);
  await shot(page, 'zh-04-explore.png');

  await page.goto(BASE + '/library', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '你的全部学习内容' }).waitFor();
  await settle(page, 500);
  await shot(page, 'zh-05-library.png');

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '其他课程' }).waitFor();
  await page.getByRole('link', { name: 'React', exact: true }).first().click();
  await page.waitForURL(/\/learn\//);
  await page.getByRole('heading', { level: 1, name: 'React' }).waitFor({ timeout: 15000 });
  await page.locator('article').last().waitFor({ timeout: 15000 });
  await page.getByText('练习任务', { exact: true }).waitFor({ timeout: 10000 }).catch(() => {});
  await page.locator('.react-flow').waitFor({ timeout: 10000 }).catch(() => {});
  await shot(page, 'zh-06-course-react.png');

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '其他课程' }).waitFor();
  await page.getByRole('button', { name: '账户菜单' }).click();
  await page.getByRole('menuitem', { name: '切换到夜间模式' }).click();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
  await shot(page, 'zh-07-dark-dashboard.png', true);

  await context.close();
}

/* -------------------- Chinese generated ESP32 course ------------------- */
{
  const context = await makeContext({
    viewport: { width: 1600, height: 1100 },
    locale: 'zh-CN',
  });
  const page = await context.newPage();
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: '你想学什么？' }).waitFor();
  await dismissCookies(page, '知道了');
  await page.getByLabel('学习目标').fill('ESP32 固件开发');
  await page.getByRole('button', { name: '生成学习方案' }).click();
  await page.getByRole('button', { name: '确认并生成' }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: '确认并生成' }).click();
  await page.waitForURL(/\/learn\/course-/, { timeout: 30000 });
  await page.getByRole('heading', { level: 1, name: 'ESP32 固件开发' }).waitFor({ timeout: 15000 });
  await page.getByText('练习任务', { exact: true }).waitFor({ timeout: 10000 }).catch(() => {});
  await page.locator('.react-flow').waitFor({ timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(3800);
  await shot(page, 'zh-08-esp32-course.png');
  await context.close();
}

await browser.close();
console.log('Screenshots written to', OUT);
