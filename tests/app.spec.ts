import { expect, test, type Page } from '@playwright/test';

async function signUpTestUser(page: Page, name: string, email: string) {
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel(/^Password/).fill('supersecret');
  await page.getByLabel('Confirm password', { exact: true }).fill('supersecret');
  await page.locator('form').getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
}

async function upgradeToBasicViaTestCheckout(page: Page) {
  await page.goto('/pricing');
  await page.getByRole('button', { name: 'Choose Basic' }).click();
  const dialog = page.getByRole('dialog', { name: 'Test payment' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Pay now (test)' }).click();
  await expect(page).toHaveURL(/\/billing$/);
  await expect(page.getByRole('heading', { name: 'Billing and usage' })).toBeVisible();
}

async function mockLlmStatus(page: Page, model = 'mock-tutor') {
  await page.route('**/api/llm/status', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        configured: true,
        engine: 'llm',
        model,
        provider: 'mock.local',
      }),
    }),
  );
}

test('validates an empty goal and fills a suggested topic', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What do you want to learn?' })).toBeVisible();

  await page.getByRole('button', { name: 'Generate learning plan' }).click();
  await expect(page.getByRole('alert')).toContainText('Tell us what you want to learn first.');

  const input = page.getByLabel('Learning goal');
  await expect(page.getByRole('button', { name: 'React', exact: true })).toBeVisible();
  await input.fill('something');
  await expect(page.getByRole('alert')).toHaveCount(0);
  // Suggestions appear only while the empty goal field is focused.
  await expect(page.getByRole('button', { name: 'React', exact: true })).toHaveCount(0);

  await input.fill('');
  await page.getByRole('button', { name: 'React', exact: true }).click();
  await expect(input).toHaveValue('React');
  await expect(page.getByRole('button', { name: 'React', exact: true })).toHaveCount(0);

  // Personalisation is collapsed to a summary and uses explicit check states when expanded.
  await expect(page.getByText('Starting from scratch · 3–5h/week')).toBeVisible();
  const adjust = page.getByRole('button', { name: 'Adjust for my level (optional)' });
  await adjust.click();
  await page.getByRole('button', { name: 'Some exposure' }).click();
  await expect(page.getByRole('button', { name: 'Some exposure' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: '6–10h' }).click();
  await adjust.click();
  await expect(page.getByText('Some exposure · 6–10h/week')).toBeVisible();

  await page.getByRole('tab', { name: 'Quiz' }).click();
  await expect(input).toHaveValue('React');
  await expect(input).toHaveAttribute('placeholder', 'e.g. JavaScript fundamentals');
});

test('course paper stack pulls the selected page forward by pointer and keyboard', async ({ page }) => {
  for (const topic of ['Alpha topic', 'Beta topic', 'Gamma topic']) {
    await page.goto('/');
    await page.getByLabel('Learning goal').fill(topic);
    await page.getByRole('button', { name: 'Generate learning plan' }).click();
    await page.getByRole('button', { name: 'Confirm and generate' }).click();
    await expect(page).toHaveURL(/\/learn\/course-/);
  }
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Other courses' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Not started', exact: true })).toBeVisible();

  // Three full paper pages: the newest is expanded in front; the other two expose their own short-title tabs.
  const stack = page.locator('.course-stack');
  const front = stack.locator('.paper-page--front');
  await expect(front).toContainText(/Gamma topic/i);
  const gammaTab = stack.getByRole('tab', { name: /Gamma topic/i });
  const alphaTab = stack.getByRole('tab', { name: /Alpha topic/i });
  const betaTab = stack.getByRole('tab', { name: /Beta topic/i });
  await expect(gammaTab).toHaveAttribute('aria-selected', 'true');
  await expect(alphaTab).toBeVisible();
  await expect(betaTab).toBeVisible();

  await alphaTab.click();
  await expect(front).toContainText(/Alpha topic/i);
  await expect(stack.getByRole('tab', { name: /Alpha topic/i })).toHaveAttribute('aria-selected', 'true');
  await expect(stack.getByRole('tab', { name: /Gamma topic/i })).toBeVisible();
  const alphaAction = front.getByRole('link', { name: 'Start learning', exact: true });
  await expect(alphaAction).toHaveClass(/btn-primary/);
  await expect(alphaAction).toHaveText('Start learning');
  await expect(stack.locator('.paper-page--back .btn-primary')).toHaveCount(0);
  await expect(stack.locator('.paper-page--back').getByRole('link')).toHaveCount(0);
  await expect(stack.locator('.paper-page--back').getByRole('button')).toHaveCount(0);
  // Guest mode: the generator CTA plus the single selected paper CTA.
  await expect(page.locator('.dashboard-folio .btn-primary')).toHaveCount(2);

  // Arrow keys switch visible tabs (current page always included) and keep focus on the new current tab.
  const betaBack = stack.getByRole('tab', { name: /Beta topic/i });
  await betaBack.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(front).toContainText(/Beta topic/i);
  await expect(stack.getByRole('tab', { name: /Beta topic/i })).toBeFocused();
  await expect(stack.getByRole('tab', { name: /Beta topic/i })).toHaveAttribute('aria-selected', 'true');
});

test('course stack overflow list exposes hidden courses and pulls one forward', async ({ page }) => {
  for (const topic of ['Alpha topic', 'Beta topic', 'Gamma topic', 'Delta topic']) {
    await page.goto('/');
    await page.getByLabel('Learning goal').fill(topic);
    await page.getByRole('button', { name: 'Generate learning plan' }).click();
    await page.getByRole('button', { name: 'Confirm and generate' }).click();
    await expect(page).toHaveURL(/\/learn\/course-/);
  }
  await page.goto('/');
  const stack = page.locator('.course-stack');
  const front = stack.locator('.paper-page--front');
  await expect(front).toContainText(/Delta topic/i);
  await expect(stack.getByRole('tab', { name: /Delta topic/i })).toHaveAttribute('aria-selected', 'true');
  await expect(stack.getByRole('tab', { name: /Gamma topic/i })).toBeVisible();
  await expect(stack.getByRole('tab', { name: /Beta topic/i })).toBeVisible();
  await expect(stack.getByRole('button', { name: '1 more' })).toBeVisible();

  const moreTab = stack.getByRole('button', { name: '1 more' });
  await moreTab.click();
  const panel = page.getByRole('dialog', { name: '1 more' });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button', { name: /Alpha topic/i })).toBeVisible();
  await panel.getByRole('button', { name: /Alpha topic/i }).click();

  await expect(panel).toHaveCount(0);
  await expect(front).toContainText(/Alpha topic/i);
  await expect(stack.getByRole('tab', { name: /Alpha topic/i })).toHaveAttribute('aria-selected', 'true');
  await expect(stack.getByRole('tab', { name: /Delta topic/i })).toBeVisible();
  await expect(stack.getByRole('button', { name: '1 more' })).toBeVisible();
});

test('starts in day mode, toggles to dark and remembers the choice', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible();

  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();

  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('keeps primary navigation and account actions visible in the header', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Primary' });
  await expect(nav.getByRole('link', { name: 'Dashboard', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Explore', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Library', exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Shared paths', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(0);
});

test('generates a course, tracks progress and keeps it after reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What do you want to learn?' })).toBeVisible();

  await page.getByLabel('Learning goal').fill('PostgreSQL performance tuning');
  await page.getByRole('button', { name: 'Generate learning plan' }).click();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/course-/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'PostgreSQL Performance Tuning' }),
  ).toBeVisible();
  await expect(page.getByText('Course progress')).toBeVisible();

  await expect(page.getByRole('navigation', { name: 'Course outline' }).first()).toBeVisible();
  await expect(page.getByText('Practice task', { exact: true })).toBeVisible();
  await expect(page.getByText('Lesson 1 of 12').first()).toBeVisible();

  await page.getByRole('button', { name: /Mark lesson complete/ }).click();
  await expect(page.getByRole('button', { name: /Completed — click to undo/ })).toBeVisible();

  await expect(page.getByText('1 of 12 lessons').first()).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('heading', { level: 1, name: 'PostgreSQL Performance Tuning' }),
  ).toBeVisible();
  await expect(page.getByText('1 of 12 lessons').first()).toBeVisible();

  await page.getByRole('button', { name: 'Reset progress' }).click();
  const resetDialog = page.getByRole('dialog', { name: 'Reset all progress?' });
  await expect(resetDialog).toBeVisible();
  await resetDialog.getByRole('button', { name: 'Reset progress' }).click();
  await expect(page.getByText('0 of 12 lessons').first()).toBeVisible();

  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const deleteDialog = page.getByRole('dialog', { name: /Delete “PostgreSQL Performance Tuning”/ });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole('button', { name: 'Delete path' }).click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByRole('heading', { name: 'Your library is waiting' })).toBeVisible();
});


test('runs a quiz, stores the best score and shows explanations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Quiz' }).click();
  await page.getByLabel('Learning goal').fill('Python');
  await page.getByRole('button', { name: /^Generate quiz$/ }).click();

  await expect(page).toHaveURL(/\/learn\/quiz-/);
  await expect(
    page.getByRole('heading', { name: 'Ready to check your understanding?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Start quiz/ }).click();

  const correctAnswers = [
    'python -m venv .venv',
    'A new list',
    'Iterate over the file object line by line',
    'It generates common methods such as __init__ and __repr__',
    'A test for the normal case, zero, and division by zero',
  ];

  for (let index = 0; index < correctAnswers.length; index += 1) {
    await expect(page.getByText(`Question ${index + 1} of 5`)).toBeVisible();
    await page.getByRole('button', { name: correctAnswers[index] }).click();
    if (index < correctAnswers.length - 1) {
      await page.getByRole('button', { name: 'Next question' }).click();
    }
  }

  await page.getByRole('button', { name: /Submit answers/ }).click();
  await expect(page.getByRole('heading', { name: 'Outstanding work.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Review every question' })).toBeVisible();
  await expect(page.getByText(/Best score so far: 100%/)).toBeVisible();

  await page.reload();
  await expect(page.getByText(/Best score so far:/)).toContainText('100%');
});

test('guest work moves into a new account and survives reload', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Learning goal').fill('Underwater basket weaving');
  await page.getByRole('button', { name: 'Generate learning plan' }).click();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();
  await expect(page).toHaveURL(/\/learn\/course-/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Underwater Basket Weaving' }),
  ).toBeVisible();

  await page.goto('/');
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill('Taylor Reed');
  await page.getByLabel('Email', { exact: true }).fill('taylor@example.com');
  await page.getByLabel(/^Password/).fill('supersecret');
  await page.getByLabel('Confirm password', { exact: true }).fill('supersecret');
  await page
    .locator('form')
    .getByRole('button', { name: 'Create account', exact: true })
    .click();

  await expect(page.getByText('Taylor Reed', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Underwater Basket Weaving/).first()).toBeVisible();

  await page.goto('/library');
  await expect(
    page.getByRole('heading', { name: 'Underwater Basket Weaving', exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByText('Taylor Reed', { exact: true }).first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Underwater Basket Weaving', exact: true }),
  ).toBeVisible();
});

test('demo workspace opens with seeded progress and signs out cleanly', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.getByRole('button', { name: /Explore the demo workspace/ }).click();

  // A course already in progress becomes the single primary action; the generator collapses.
  const cover = page.locator('.folio-cover');
  const coverAction = cover.getByRole('link', { name: 'Continue learning', exact: true });
  await expect(coverAction).toBeVisible();
  await expect(coverAction).toHaveClass(/btn-primary/);
  await expect(page.getByRole('heading', { name: 'Other courses' })).toBeVisible();
  // The primary course appears once, only in the Continue learning card.
  await expect(page.getByRole('link', { name: 'React', exact: true })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'In progress', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Completed', exact: true })).toHaveCount(0);
  await expect(page.getByText('3 courses · 2 in progress')).toHaveCount(0);
  const quizRow = page.locator('article').filter({ hasText: 'PostgreSQL Performance Tuning' });
  await expect(quizRow.getByText('Best 60%')).toBeVisible();
  await expect(quizRow.getByText(/attempt|10m/)).toHaveCount(0);
  // The selected course's own tab is always present in the visible tab row.
  await expect(page.getByRole('tab', { name: 'PostgreSQL tuning' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // Selected paper exposes one solid moss action.
  const quizAction = quizRow.getByRole('link', { name: 'Continue learning', exact: true });
  await expect(quizAction).toHaveClass(/btn-primary/);
  await expect(quizAction).not.toHaveClass(/folio-paper-btn/);
  await expect(page.getByText('Python', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Last 7 days' })).toBeVisible();
  await expect(page.getByText('Today')).toBeVisible();
  const ticket = page.locator('.folio-ticket');
  await expect(ticket.getByText(/5\/7 days|109 min studied/)).toHaveCount(0);
  await expect(ticket.locator('[title*="min studied"]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /Learn something new/ })).toBeVisible();
  await expect(page.getByLabel('Learning goal')).toHaveCount(0);
  await page.getByRole('button', { name: /Learn something new/ }).click();
  await expect(page.getByLabel('Learning goal')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate learning plan' })).toHaveClass(
    /btn-secondary/,
  );
  // Calendar and statistics moved off the landing page to the dedicated Progress page.
  await expect(page.getByText('Active paths')).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Progress', exact: true })
    .click();
  await expect(page).toHaveURL(/\/progress$/);
  await expect(page.getByText('Active paths')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Weekly rhythm' })).toBeVisible();

  await expect(page.getByText('Alex Morgan', { exact: true }).first()).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Library', exact: true })
    .click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByRole('heading', { name: 'Everything you\'re learning' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'React', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'PostgreSQL Performance Tuning', exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();

  await page.goto('/library');
  await expect(page.getByRole('heading', { name: 'Your library is waiting' })).toBeVisible();
});

test('adds a lesson excerpt under the current node in the persistent canvas', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByRole('button', { name: /Explore the demo workspace/ }).click();
  await page.getByRole('link', { name: 'React', exact: true }).first().click();
  await expect(page).toHaveURL(/\/learn\/[^/]+$/);
  const article = page.locator('article').last();
  await article.waitFor({ timeout: 15000 });
  const paragraph = article.locator('p').filter({ hasText: /./ }).nth(1);
  await expect(paragraph).toBeVisible();
  const text = (await paragraph.innerText()).replace(/\s+/g, ' ').trim().slice(0, 60);
  await paragraph.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await expect(page.locator('.react-flow')).toBeVisible();
  await page.getByRole('button', { name: 'Add under current node' }).click();
  await expect(page.getByText('Added to knowledge tree')).toBeVisible();
  await expect(page).toHaveURL(/\/learn\/[^/]+$/);
  const node = page.locator('.react-flow__node').filter({ hasText: text }).first();
  await expect(node).toBeVisible();
  await node.locator('p').filter({ hasText: /./ }).first().dblclick();
  const editor = node.getByRole('textbox', { name: 'Edit node content' });
  await expect(editor).toBeVisible();
  const viewport = page.locator('.react-flow__viewport');
  const beforeWheel = await viewport.getAttribute('style');
  const flowBox = await page.locator('.react-flow').boundingBox();
  if (flowBox) {
    await page.mouse.move(flowBox.x + flowBox.width - 30, flowBox.y + 30);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(250);
    expect(await viewport.getAttribute('style')).toBe(beforeWheel);
  }
  await editor.press('Control+A');
  await expect(page.getByRole('toolbar', { name: 'Text formatting' })).toBeVisible();
  await page.getByRole('button', { name: 'Highlight text' }).click();
  await editor.press('Control+Enter');
  await expect(node.locator('mark.reading-highlight').first()).toBeVisible();

  await page.getByRole('button', { name: 'New node' }).click();
  const manualEditor = page.getByRole('textbox', { name: 'Edit node content' });
  await expect(manualEditor).toBeVisible();
  await manualEditor.fill('Manual note');
  await manualEditor.press('Control+Enter');
  await expect(
    page.locator('.react-flow__node').filter({ hasText: 'Manual note' }).first(),
  ).toBeVisible();
});

function llmCourseOutline() {
  const now = new Date().toISOString();
  const id = 'course-llm-mock';
  return {
    id,
    type: 'course' as const,
    topic: 'Rust ownership',
    brief: {
      audience: 'Backend engineers',
      goal: 'Write safe Rust services',
      duration: '3 weeks',
    },
    title: 'Rust Ownership, Clearly',
    description:
      'Learn to reason about moves, borrows and lifetimes without fighting the compiler.',
    level: 'Intermediate' as const,
    estimatedMinutes: 50,
    tags: ['Rust', 'Ownership'],
    packId: 'llm',
    category: 'Development' as const,
    language: 'en' as const,
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    modules: [
      {
        id: `${id}-m0`,
        title: 'Ownership basics',
        summary: 'Build a working mental model of who owns a value.',
        lessons: [
          {
            id: `${id}-m0-l0`,
            title: 'Moves, copies and clones',
            summary: 'See why assignment sometimes moves a value.',
            minutes: 25,
            keyPoints: ['Assignment moves non-Copy values', 'Clone is an explicit deep copy'],
            paragraphs: [] as string[],
            practice: '',
            detailLoaded: false,
          },
          {
            id: `${id}-m0-l1`,
            title: 'Borrowing rules',
            summary: 'Use shared and mutable references safely.',
            minutes: 25,
            keyPoints: ['One mutable reference or many shared references', 'Borrows cannot outlive their owner'],
            paragraphs: [] as string[],
            practice: '',
            detailLoaded: false,
          },
        ],
      },
    ],
    progress: { completedLessonIds: [] as string[] },
  };
}

const LLM_LESSON_DETAIL = {
  detail: {
    paragraphs: [
      'Every value has one owner.',
      'Cloning is a deliberate cost.',
      'Cloning copies the heap buffer.',
      'Use a borrow when you do not need a second owner.',
    ],
    sections: [
      {
        heading: 'Assignment moves ownership',
        paragraphs: [
          'Every value has one owner.',
          'Cloning is a deliberate cost.',
          '==Keep ownership clear== and ++mark the key term++ before moving on.',
          '+++Ownership is the core rule.+++',
          'Inline math: $E = mc^2$ and chemistry: $\\ce{2H2 + O2 -> 2H2O}$.',
          'Display math: \\[ a^2 + b^2 = c^2 \\]',
        ],
        bullets: ['Non-Copy values move on assignment', 'Clone makes the cost visible'],
        steps: ['Bind a String to a variable', 'Use it once to confirm ownership'],
        keyTerms: [
          { term: 'Move', definition: 'Transfers ownership without copying.' },
          { term: 'Clone', definition: 'Explicitly duplicates owned data.' },
        ],
        callout: {
          tone: 'insight',
          title: 'Mental model',
          body: 'Think of the owner as the only key to the value.',
        },
        table: {
          caption: 'Move vs clone',
          columns: ['Operation', 'Cost'],
          rows: [
            ['Move', 'O(1) ownership transfer'],
            ['Clone', 'Copies the heap buffer'],
          ],
        },
        quote: {
          text: 'Ownership rules keep memory safe without a garbage collector.',
          source: 'The Rust Programming Language',
        },
        figure: {
          url: 'https://upload.wikimedia.org/example-ownership.png',
          alt: 'Ownership diagram',
          caption: 'Stack and heap ownership',
        },
      },
      {
        heading: 'Clone is an explicit cost',
        paragraphs: ['Cloning copies the heap buffer.', 'Use a borrow when you do not need a second owner.'],
      },
    ],
    practice: 'Write three small functions that take ownership, borrow, and clone.',
    practiceTask: {
      title: 'Explain ownership with one example',
      goal: 'Explain the single-owner rule and show one short Rust move example.',
      steps: [
        'State the ownership rule in your own words',
        'Show a tiny Rust snippet where ownership moves',
        'Explain what happens when the owner goes out of scope',
      ],
      example: 'let a = String::from("hi");\nlet b = a; // a can no longer be used',
      successCriteria: [
        'Names the single-owner rule',
        'Shows one move example',
      ],
    },
    sources: [
      {
        title: 'The Rust Programming Language — Understanding Ownership',
        url: 'https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html',
        description: 'Official book chapter on moves, clones and borrowing.',
      },
    ],
  },
  engine: 'llm',
  model: 'mock-tutor',
};

const LLM_EXERCISES = {
  exercises: [
    {
      question: 'Which value moves on assignment?',
      options: ['A String value', 'A shared reference', 'A borrowed slice', 'A function pointer'],
      answerIndex: 0,
      explanation: 'A String owns its heap buffer and is not Copy, so assignment moves ownership.',
    },
    {
      question: 'When is an explicit clone justified?',
      options: ['Always, to avoid borrow errors', 'At a boundary where independent ownership is genuinely needed', 'Only inside loops', 'Never in Rust'],
      answerIndex: 1,
      explanation: 'Clone makes a deep copy; use it when two independent owners are required, not as a default fix.',
    },
  ],
  followUpQuestions: [
    'Why does assignment move a String?',
    'When is clone worth its cost?',
  ],
  engine: 'llm',
  model: 'mock-tutor',
};

const LLM_MORE_EXERCISES = {
  exercises: [
    {
      question: 'What makes clone visible at the call site?',
      options: [
        'It is implicit in assignment',
        'It is an explicit method call with a visible cost',
        'It is a compiler optimization',
        'It only applies to Copy types',
      ],
      answerIndex: 1,
      explanation: 'Calling clone() makes a deep copy explicit in the code, so reviewers can see the cost.',
    },
  ],
  followUpQuestions: [
    'What makes clone visible at the call site?',
    'When should a function accept a reference instead of taking ownership?',
  ],
  engine: 'llm',
  model: 'mock-tutor',
};

test('generates an outline, then loads the lesson, exercises and knowledge tree on demand', async ({ page }) => {
  const item = llmCourseOutline();
  const outlineRequests: Array<Record<string, unknown>> = [];
  const detailRequests: Array<Record<string, unknown>> = [];
  const exerciseRequests: Array<Record<string, unknown>> = [];
  const chatRequests: Array<Record<string, unknown>> = [];

  await mockLlmStatus(page);
  await page.route('**/api/llm/outline', async (route) => {
    outlineRequests.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ item, engine: 'llm', model: 'mock-tutor' }),
    });
  });
  await page.route('**/api/llm/detail', async (route) => {
    detailRequests.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(LLM_LESSON_DETAIL),
    });
  });
  await page.route('**/api/llm/exercises', async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    exerciseRequests.push(body);
    const previousQuestions = Array.isArray(body.previousQuestions) ? body.previousQuestions : [];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(previousQuestions.length > 0 ? LLM_MORE_EXERCISES : LLM_EXERCISES),
    });
  });
  await page.route('**/api/llm/chat', async (route) => {
    const body = route.request().postDataJSON() as { messages?: unknown[] };
    chatRequests.push(body as Record<string, unknown>);
    const followUp = Array.isArray(body.messages) && body.messages.length > 2;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        reply: followUp
          ? 'A follow-up answer on the same branch.'
          : 'A String moves because it owns its heap buffer and is not Copy.',
        engine: 'llm',
        model: 'mock-tutor',
      }),
    });
  });

  await page.goto('/');
  await signUpTestUser(page, 'Outline Tester', 'outline@example.com');
  await page.getByRole('button', { name: 'Adjust for my level (optional)' }).click();
  await expect(page.getByText('LLM mock-tutor')).toHaveCount(0);
  await expect(page.getByText('Optional — helps draft the plan')).toHaveCount(0);
  await expect(page.getByText('Local engine')).toHaveCount(0);

  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: 'Generate learning plan' }).click();
  await expect(page.getByText('Review the learning contract')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/course-llm-mock$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Rust Ownership, Clearly' }),
  ).toBeVisible();
  await expect(page.getByText(/Course generated with mock-tutor/)).toBeVisible();
  expect(outlineRequests).toHaveLength(1);
  expect(outlineRequests[0]).toMatchObject({
    topic: 'Rust ownership',
    type: 'course',
    language: 'en',
  });
  expect(outlineRequests[0].contract).toMatchObject({
    outcomeStatement: expect.any(String),
    criteria: expect.any(Array),
  });

  // The selected lesson is rendered in the main column right away, not hidden in a drawer.
  const article = page.getByRole('article');
  await expect(article.getByText('Every value has one owner.')).toBeVisible();
  await expect(article.getByText('Cloning is a deliberate cost.')).toBeVisible();
  await expect(article.getByText('Practice task', { exact: true })).toBeVisible();
  await expect(
    article.getByRole('heading', { level: 3, name: 'Assignment moves ownership' }),
  ).toBeVisible();
  await expect(
    article.getByRole('heading', { level: 3, name: 'Clone is an explicit cost' }),
  ).toBeVisible();
  await expect(article.getByText('Transfers ownership without copying.')).toBeVisible();
  await expect(article.getByText('Mental model')).toBeVisible();
  await expect(article.getByText('Bind a String to a variable')).toBeVisible();
  await expect(article.locator('mark.reading-highlight')).toContainText('Keep ownership clear');
  await expect(article.locator('.reading-underline')).toContainText('mark the key term');
  await expect(article.locator('.reading-underline-strong')).toContainText('Ownership is the core rule.');
  await expect(article.getByRole('table')).toBeVisible();
  await expect(article.getByText('Move vs clone')).toBeVisible();
  await expect(article.getByRole('cell', { name: 'Copies the heap buffer' })).toBeVisible();
  await expect(
    article.getByText('Ownership rules keep memory safe without a garbage collector.'),
  ).toBeVisible();
  await expect(article.locator('.katex').first()).toBeVisible();
  await expect(article.locator('.reading-math-block .katex').first()).toBeVisible();
  await expect(article.locator('figure')).toHaveCount(1);
  await expect(article.getByRole('img', { name: 'Ownership diagram' })).toHaveAttribute(
    'src',
    'https://upload.wikimedia.org/example-ownership.png',
  );
  await expect(
    article.getByRole('link', { name: /The Rust Programming Language/ }),
  ).toBeVisible();

  const practice = article.locator('[data-source-kind="practice"]').first();
  await practice.scrollIntoViewIfNeeded();
  await expect(
    practice.getByRole('heading', { name: 'Explain ownership with one example' }),
  ).toBeVisible();
  await expect(practice.getByText('Goal', { exact: true })).toBeVisible();
  await expect(practice.getByText('Steps', { exact: true })).toBeVisible();
  await expect(practice.getByText('Example', { exact: true })).toBeVisible();
  await expect(practice.getByText('Success criteria', { exact: true })).toBeVisible();
  await practice
    .getByLabel('Your answer')
    .fill(
      'The single-owner rule says every value has exactly one owner. For example, let a = String::from("hi"); let b = a; this is a move example: ownership transfers from a to b and a can no longer be used. When b goes out of scope the value is dropped, so there is no double free and memory stays safe.',
    );
  await practice.getByRole('button', { name: 'Check my answer' }).click();
  const practiceFeedback = practice.getByRole('status');
  await expect(practiceFeedback).toContainText('Correct');
  await expect(practiceFeedback).toContainText('Nice work — this meets the goal.');
  await expect(practiceFeedback).toContainText(/\/ 100/);

  await article
    .locator('p')
    .filter({ hasText: 'Cloning is a deliberate cost.' })
    .first()
    .evaluate((node) => {
      node.dispatchEvent(
        new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 }),
      );
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    });
  await page.waitForTimeout(80);
  await expect(page.getByRole('button', { name: 'Highlight' })).toHaveCount(0);
  await page.evaluate(() => {
    window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }));
  });
  await expect(page.getByRole('button', { name: 'Highlight' })).toBeVisible();
  await page.getByRole('button', { name: 'Highlight' }).click();
  await page.getByRole('menuitemradio', { name: 'Blue highlight' }).click();
  await expect(article.locator('mark.reader-mark')).toContainText(
    'Cloning is a deliberate cost.',
  );
  await expect(article.locator('mark.reader-mark')).toHaveAttribute('data-color', 'blue');

  // Annotate a callout title: underlined text plus a hoverable superscript note badge.
  const annotationTarget = article.getByText('Mental model', { exact: true });
  await annotationTarget.scrollIntoViewIfNeeded();
  await annotationTarget.evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  });
  await page.getByRole('button', { name: 'Annotate' }).click();
  const annotationDialog = page.getByRole('dialog', { name: 'Annotation' });
  await expect(annotationDialog).toBeVisible();
  await annotationDialog.getByLabel('Annotation note').fill('Remember the single-owner key');
  await annotationDialog.getByRole('button', { name: 'Save annotation' }).click();
  await expect(annotationDialog).toHaveCount(0);
  await expect(article.locator('.reader-annotation', { hasText: 'Mental model' })).toBeVisible();
  const annotationBadge = article.locator('.reader-annotation-badge').first();
  await expect(annotationBadge.locator('.reader-annotation-number')).toHaveText('1');
  await annotationBadge.hover();
  const noteBubble = page.locator('.annotation-bubble');
  await expect(noteBubble).toBeVisible();
  await expect(noteBubble).toContainText('Remember the single-owner key');
  await noteBubble.hover();
  const bubbleBox = await noteBubble.boundingBox();
  if (bubbleBox) {
    const bubbleX = bubbleBox.x + bubbleBox.width / 2;
    const bubbleY = bubbleBox.y + bubbleBox.height / 2;
    await page.mouse.move(bubbleX, bubbleY);
    await page.mouse.down();
    await page.mouse.move(bubbleX - 110, bubbleY + 40, { steps: 6 });
    await expect(noteBubble).toHaveAttribute('data-armed', 'true');
    await page.mouse.up();
  }
  await expect(article.locator('.reader-annotation-badge')).toHaveCount(0);
  await expect(article.locator('.reader-annotation', { hasText: 'Mental model' })).toHaveCount(0);

  await article
    .locator('p')
    .filter({ hasText: 'Every value has one owner.' })
    .first()
    .evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    });
  await page.getByRole('button', { name: 'Ask AI' }).click();
  await expect(page).toHaveURL(/\/learn\/course-llm-mock$/);
  await expect(
    page
      .locator('.react-flow__node')
      .filter({ hasText: 'A String moves because it owns its heap buffer and is not Copy.' })
      .first(),
  ).toBeVisible();
  expect(chatRequests).toHaveLength(1);
  expect(chatRequests[0]).toMatchObject({
    messages: [
      { role: 'user', content: 'Excerpt from Moves, copies and clones:\nEvery value has one owner.' },
      { role: 'user', content: 'Explain this excerpt: “Every value has one owner.”' },
    ],
    context: {
      lessonTitle: 'Moves, copies and clones',
      keyPoints: ['Assignment moves non-Copy values', 'Clone is an explicit deep copy'],
    },
  });
  expect(String((chatRequests[0].context as { content?: string }).content)).toContain(
    '## Assignment moves ownership',
  );

  await page.getByLabel('Ask about this knowledge branch').fill('What happens next?');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(
    page
      .locator('.react-flow__node')
      .filter({ hasText: 'A follow-up answer on the same branch.' })
      .first(),
  ).toBeVisible();
  expect(chatRequests).toHaveLength(2);
  expect(chatRequests[1]).toMatchObject({
    messages: [
      { role: 'user', content: 'Excerpt from Moves, copies and clones:\nEvery value has one owner.' },
      { role: 'user', content: 'Explain this excerpt: “Every value has one owner.”' },
      { role: 'assistant', content: 'A String moves because it owns its heap buffer and is not Copy.' },
      { role: 'user', content: 'What happens next?' },
    ],
  });

  const flowNode = (text: string) =>
    page.locator('.react-flow__node').filter({ hasText: text });
  const rootNode = flowNode('Rust Ownership, Clearly').first();
  await expect(rootNode).toBeVisible();
  await rootNode.getByRole('button', { name: 'Marker' }).click();
  await rootNode.getByRole('button', { name: 'Peach' }).click();
  await expect(rootNode.getByRole('button', { name: 'Marker' })).toHaveText('🍑');
  const sourceCard = page
    .locator('.react-flow__node')
    .filter({ has: page.locator('a[title^="Open source"]') })
    .first();
  await expect(sourceCard).toHaveCount(1);
  await rootNode.getByRole('button', { name: 'More node actions' }).click();
  await rootNode.getByRole('menuitem', { name: 'Collapse' }).click();
  await expect(sourceCard).toHaveCount(0);
  await rootNode.getByRole('button', { name: 'More node actions' }).click();
  await rootNode.getByRole('menuitem', { name: 'Expand' }).click();
  await expect(sourceCard).toHaveCount(1);

  await sourceCard.click();
  await expect(sourceCard.getByRole('treeitem')).toHaveAttribute('aria-selected', 'true');
  await page.waitForTimeout(350);
  await sourceCard
    .locator('p')
    .filter({ hasText: 'Every value has one owner.' })
    .first()
    .dblclick();
  const editor = sourceCard.getByRole('textbox', { name: 'Edit node content' });
  await expect(editor).toBeVisible();
  await expect(editor).toHaveCSS('cursor', 'text');
  await expect(editor).toHaveClass(/nowheel/);
  await expect(sourceCard.getByRole('treeitem')).toHaveCSS('cursor', 'text');
  await editor.fill('Every value has one owner. (edited)');
  await editor.press('Control+Enter');
  await expect(sourceCard).toContainText('Every value has one owner. (edited)');
  await sourceCard.getByRole('button', { name: 'Expand chain' }).click();
  await expect(page.getByRole('button', { name: 'Back to full tree' })).toBeVisible();
  const branchLog = page.getByRole('log', { name: 'Branch conversation' });
  await expect(branchLog).toBeVisible();
  await expect(branchLog).toContainText('Every value has one owner. (edited)');
  await expect(flowNode('Explain this excerpt')).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to full tree' }).click();
  await expect(flowNode('Explain this excerpt')).toHaveCount(1);

  // Resize the source node by long-pressing its bottom-right corner handle.
  const resizeHandle = sourceCard.getByRole('button', { name: 'Resize node' });
  await expect(resizeHandle).toBeVisible();
  const handleBox = await resizeHandle.boundingBox();
  if (handleBox) {
    const startX = handleBox.x + handleBox.width / 2;
    const startY = handleBox.y + handleBox.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.waitForTimeout(380);
    await page.mouse.move(startX + 90, startY + 50, { steps: 4 });
    await page.mouse.up();
  }
  await expect
    .poll(() => sourceCard.evaluate((element) => parseFloat((element as HTMLElement).style.width)))
    .toBeGreaterThan(340);

  // Collapse others leaves the active node expanded and can be restored exactly.
  await page.getByRole('button', { name: 'Collapse other nodes' }).click();
  await expect(page.getByRole('button', { name: 'Restore collapsed nodes' })).toBeVisible();
  await expect(page.getByRole('treeitem', { name: 'Expand node' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Restore collapsed nodes' }).click();
  await expect(page.getByRole('treeitem', { name: 'Expand node' })).toHaveCount(0);
  await expect(sourceCard).toContainText('Every value has one owner. (edited)');

  const questionCard = flowNode('Explain this excerpt').first();
  await questionCard.getByRole('button', { name: 'More node actions' }).click();
  await questionCard.getByRole('menuitem', { name: 'Delete' }).click();
  const deleteDialog = page.getByRole('dialog', { name: 'Delete this subtree?' });
  await expect(deleteDialog).toBeVisible();
  await expect(deleteDialog).toContainText('This removes 4 nodes');
  await deleteDialog.getByRole('button', { name: 'Delete' }).click();
  await expect(flowNode('Explain this excerpt')).toHaveCount(0);
  await expect(flowNode('A String moves because')).toHaveCount(0);
  await expect(sourceCard).toHaveCount(1);

  await sourceCard.locator('a[title^="Open source"]').click();
  await expect(page).toHaveURL(/\/learn\/course-llm-mock(\?.*)?$/);
  await expect(page.getByRole('heading', { name: 'Moves, copies and clones' })).toBeVisible();
  const outlineNav = page.getByRole('navigation', { name: 'Course outline' }).first();
  await expect(outlineNav.getByText('Moves, copies and clones')).toBeVisible();
  expect(detailRequests.length).toBeGreaterThan(0);
  for (const request of detailRequests) {
    expect(request).toMatchObject({
      type: 'course',
      topic: 'Rust ownership',
      language: 'en',
      target: {
        kind: 'lesson',
        moduleIndex: 0,
        lessonIndex: 0,
        lessonTitle: 'Moves, copies and clones',
        keyPoints: ['Assignment moves non-Copy values', 'Clone is an explicit deep copy'],
      },
    });
  }

  // A question set is generated from the outline and shown one question per page.
  await expect.poll(() => exerciseRequests.length > 0).toBe(true);
  await expect(article.getByText('Which value moves on assignment?')).toBeVisible();
  await expect(article.getByText('When is an explicit clone justified?')).toHaveCount(0);
  expect(exerciseRequests[0]).toMatchObject({
    type: 'course',
    lessonTitle: 'Moves, copies and clones',
    keyPoints: ['Assignment moves non-Copy values', 'Clone is an explicit deep copy'],
    brief: {
      audience: 'Backend engineers',
      goal: 'Write safe Rust services',
      duration: '3 weeks',
    },
    count: 3,
    previousQuestions: [],
  });
  expect(detailRequests[0]).toMatchObject({
    brief: {
      audience: 'Backend engineers',
      goal: 'Write safe Rust services',
      duration: '3 weeks',
    },
  });

  await article.getByRole('button', { name: /A String value/ }).click();
  await article.getByRole('button', { name: 'Next question' }).click();
  await expect(article.getByText('When is an explicit clone justified?')).toBeVisible();

  // The learner can ask for more questions; they are appended as additional pages.
  await article.getByRole('button', { name: /Generate 3 more/ }).click();
  await expect
    .poll(() =>
      exerciseRequests.some(
        (request) =>
          Array.isArray(request.previousQuestions) && request.previousQuestions.length > 0,
      ),
    )
    .toBe(true);
  await expect(article.getByText('What makes clone visible at the call site?')).toBeVisible();
  const moreRequest = exerciseRequests.find(
    (request) =>
      Array.isArray(request.previousQuestions) && request.previousQuestions.length > 0,
  );
  expect(moreRequest).toMatchObject({
    lessonTitle: 'Moves, copies and clones',
    count: 3,
    previousQuestions: [
      'Which value moves on assignment?',
      'When is an explicit clone justified?',
    ],
  });

  // Answer all three questions, submit, and verify the result survives reopening the lesson.
  await article
    .getByRole('button', { name: /It is an explicit method call with a visible cost/ })
    .click();
  await article.getByRole('button', { name: 'Previous' }).click();
  await article
    .getByRole('button', { name: /At a boundary where independent ownership is genuinely needed/ })
    .click();
  await article.getByRole('button', { name: 'Previous' }).click();
  await article.getByRole('button', { name: 'Next question' }).click();
  await article.getByRole('button', { name: 'Next question' }).click();
  await article.getByRole('button', { name: 'Check answers' }).click();
  await expect(article.getByText('3 of 3 correct')).toBeVisible();
  await expect(article.getByRole('button', { name: 'Redo exercises' }).first()).toBeVisible();

  await article.getByRole('button', { name: /Mark lesson complete/ }).click();
  await expect(
    article.getByRole('button', { name: /Completed — click to undo/ }),
  ).toBeVisible();

  // Opening another lesson fetches only that lesson's body and exercise set.
  await page.getByRole('button', { name: /Borrowing rules/ }).first().click();
  await expect
    .poll(() =>
      detailRequests.some(
        (request) => (request.target as { lessonIndex?: number } | undefined)?.lessonIndex === 1,
      ),
    )
    .toBe(true);
  await expect
    .poll(() =>
      exerciseRequests.some(
        (request) => (request.lessonTitle as string | undefined) === 'Borrowing rules',
      ),
    )
    .toBe(true);
  const secondDetail = detailRequests.find(
    (request) => (request.target as { lessonIndex?: number } | undefined)?.lessonIndex === 1,
  );
  expect(secondDetail).toMatchObject({
    target: {
      kind: 'lesson',
      lessonIndex: 1,
      keyPoints: ['One mutable reference or many shared references', 'Borrows cannot outlive their owner'],
    },
  });

  // Reload selects the next unfinished lesson; its body and exercises are already cached.
  const detailCountBeforeReload = detailRequests.length;
  const exerciseCountBeforeReload = exerciseRequests.length;
  await page.reload();
  await expect(page.getByText('Every value has one owner.').first()).toBeVisible();
  await page.getByRole('button', { name: /Moves, copies and clones/ }).first().click();
  await expect(page.locator('mark.reader-mark')).toContainText(
    'Cloning is a deliberate cost.',
  );
  await expect(page.getByText('3 of 3 correct')).toBeVisible();
  await expect(
    page
      .getByRole('button', { name: /It is an explicit method call with a visible cost/ })
      .first(),
  ).toHaveAttribute('aria-pressed', 'true');
  expect(detailRequests).toHaveLength(detailCountBeforeReload);
  expect(exerciseRequests).toHaveLength(exerciseCountBeforeReload);

  await expect(sourceCard).toContainText('Every value has one owner. (edited)');
  await expect(rootNode.getByRole('button', { name: 'Marker' })).toHaveText('🍑');
  await page.reload();
  await expect(sourceCard).toContainText('Every value has one owner. (edited)');
  await expect(
    page.getByRole('heading', { name: 'Rust Ownership, Clearly', exact: true }),
  ).toBeVisible();

  await page.goto('/library');
  await expect(
    page.getByRole('heading', { name: 'Rust Ownership, Clearly', exact: true }),
  ).toBeVisible();
});

test.describe('中文界面', () => {
  test.use({ locale: 'zh-CN' });

  test('shows Chinese UI, generates a Chinese local course and persists the language choice', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '你想学什么？' })).toBeVisible();
    await expect(page.getByRole('button', { name: '切换到夜间模式' })).toBeVisible();
    await expect(
      page.getByRole('navigation', { name: '主导航' }).getByRole('link', { name: '发现', exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: '切换语言' })).toBeVisible();

    await page.getByLabel('学习目标').fill('Rust 所有权');
    await page.getByRole('button', { name: '生成学习方案' }).click();
    await page.getByRole('button', { name: '确认并生成' }).click();

    await expect(page).toHaveURL(/\/learn\/course-/);
    await expect(page.getByRole('heading', { level: 1, name: 'Rust 所有权' })).toBeVisible();
    await expect(page.getByText('课程进度')).toBeVisible();
    await expect(page.getByText('已完成 0/12 课时').first()).toBeVisible();

    await expect(page.getByText('练习任务', { exact: true })).toBeVisible();
    await expect(page.getByText(/主要分支/).first()).toBeVisible();

    await page.getByRole('button', { name: '切换语言' }).click();
    await expect(page.getByText('Course progress')).toBeVisible();
    await page.reload();
    await expect(page.getByText('Course progress')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Rust 所有权' })).toBeVisible();
  });

  test('generates a technical ESP32 course with authored Chinese content', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('学习目标').fill('ESP32 固件开发');
    await page.getByRole('button', { name: '生成学习方案' }).click();
    await page.getByRole('button', { name: '确认并生成' }).click();

    await expect(page).toHaveURL(/\/learn\/course-/);
    await expect(page.getByRole('heading', { level: 1, name: 'ESP32 固件开发' })).toBeVisible();
    await expect(page.getByText('课程进度')).toBeVisible();
    await expect(page.getByText('已完成 0/12 课时').first()).toBeVisible();

    await expect(page.getByRole('navigation', { name: '课程大纲' }).first()).toBeVisible();
    await expect(page.getByText(/GPIO 34–39/).first()).toBeVisible();
    await expect(page.getByText(/GPIO 6–11/).first()).toBeVisible();
    await expect(page.getByText(/esptool\.py flash_id/).first()).toBeVisible();
    await expect(page.getByText('画出领域地图')).toHaveCount(0);

    await page.goto('/explore');
    await expect(page.getByText('ESP32 固件开发').first()).toBeVisible();
    await expect(page.getByText('显示 11 / 11 条路径')).toBeVisible();
  });
});

test('falls back to local generation when the external LLM request fails', async ({ page }) => {
  await page.route('**/api/llm/status', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        configured: true,
        engine: 'llm',
        model: 'broken-model',
        provider: 'mock.local',
      }),
    }),
  );
  await page.route('**/api/llm/outline', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({
        error: { code: 'llm_unavailable', message: 'Mock provider is down.' },
      }),
    }),
  );

  await page.goto('/');
  await signUpTestUser(page, 'Fallback Tester', 'fallback@example.com');
  await page.getByRole('button', { name: 'Adjust for my level (optional)' }).click();
  await expect(page.getByText('LLM broken-model')).toBeVisible();

  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: 'Generate learning plan' }).click();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/course-/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership' })).toBeVisible();
  await expect(
    page.getByText('LLM fallback: The LLM provider is temporarily unavailable. Local engine used.'),
  ).toBeVisible();
});


test('loads quiz questions one at a time as the learner advances', async ({ page }) => {
  const now = new Date().toISOString();
  const id = 'quiz-llm-mock';
  const outline = {
    id,
    type: 'quiz',
    topic: 'Rust ownership',
    title: 'Rust Ownership Check',
    description: 'A progressive quiz about ownership.',
    level: 'Beginner',
    estimatedMinutes: 6,
    tags: ['Rust'],
    packId: 'llm',
    category: 'Development',
    language: 'en',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    passScore: 70,
    questionCount: 3,
    questions: [] as unknown[],
    progress: { attempts: 0, bestScore: null, lastScore: null },
  };
  const questionDetails = [
    {
      question: 'Which value has exactly one owner?',
      options: ['A String value', 'A shared reference', 'A borrowed slice', 'A function pointer'],
      answerIndex: 0,
      explanation: 'A String owns its heap buffer and has exactly one owner at a time.',
    },
    {
      question: 'How many mutable references can exist at once?',
      options: ['Many', 'Two', 'One', 'Zero'],
      answerIndex: 2,
      explanation: 'A value can have one mutable reference or many shared references, never both.',
    },
    {
      question: 'What does clone do for a String?',
      options: ['Moves ownership', 'Copies the heap data', 'Deletes the value', 'Borrows mutably'],
      answerIndex: 1,
      explanation: 'Clone makes a deep copy, including the heap data, which is why it has a visible cost.',
    },
  ];
  const detailRequests: Array<Record<string, unknown>> = [];

  await mockLlmStatus(page);
  await page.route('**/api/llm/outline', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ item: outline, engine: 'llm', model: 'mock-tutor' }),
    }),
  );
  await page.route('**/api/llm/detail', async (route) => {
    const body = route.request().postDataJSON() as {
      target: { questionIndex: number };
    };
    detailRequests.push(body as unknown as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        detail: questionDetails[body.target.questionIndex],
        engine: 'llm',
        model: 'mock-tutor',
      }),
    });
  });

  await page.goto('/');
  await page.getByRole('tab', { name: 'Quiz' }).click();
  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: /^Generate quiz$/ }).click();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/quiz-llm-mock$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership Check' })).toBeVisible();
  await expect(page.getByText('3 questions', { exact: true })).toBeVisible();
  expect(detailRequests).toHaveLength(0);

  await page.getByRole('button', { name: 'Start quiz' }).click();
  const answers = [
    'A String value',
    'One',
    'Copies the heap data',
  ];

  for (let index = 0; index < answers.length; index += 1) {
    if (index === 0) {
      await expect(page.getByText(questionDetails[0].question)).toBeVisible();
    }
    await expect(page.getByText(questionDetails[index].question)).toBeVisible();
    expect(detailRequests).toHaveLength(index + 1);
    expect(detailRequests[index]).toMatchObject({
      type: 'quiz',
      target: { kind: 'quiz-question', questionIndex: index, questionCount: 3 },
    });
    await page.getByRole('button', { name: answers[index] }).click();
    if (index < answers.length - 1) {
      await page.getByRole('button', { name: 'Next question' }).click();
    }
  }

  await page.getByRole('button', { name: /Submit answers/ }).click();
  await expect(page.getByRole('heading', { name: 'Outstanding work.' })).toBeVisible();
  await expect(page.getByText('Best score so far: 100%')).toBeVisible();
  expect(detailRequests).toHaveLength(3);
  expect(detailRequests[1].target).toMatchObject({ questionIndex: 1 });
  expect((detailRequests[2].target as { previousQuestions: string[] }).previousQuestions).toEqual([
    questionDetails[0].question,
    questionDetails[1].question,
  ]);

  await page.reload();
  await expect(page.getByText('Best score so far:')).toContainText('100%');
  expect(detailRequests).toHaveLength(3);
});

test('reviews a contract, attaches material, shares, reuses and collects feedback', async ({ page }) => {
  await page.goto('/');
  await signUpTestUser(page, 'Ada', 'ada-share@example.com');
  await upgradeToBasicViaTestCheckout(page);
  await page.goto('/');
  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: 'Generate learning plan' }).click();
  await expect(page.getByText('Review the learning contract')).toBeVisible();
  await page.getByRole('tab', { name: 'Standard' }).click();
  const outcomeInput = page.getByLabel('You will be able to');
  await outcomeInput.fill('Build and test a small Rust CLI');
  await page.getByRole('button', { name: 'Paste text' }).click();
  await page
    .getByPlaceholder('Paste notes, a syllabus, or a job description…')
    .fill('Rust ownership means every value has one owner and is dropped when that owner goes out of scope.');
  await page.getByRole('button', { name: 'Add material' }).click();
  await expect(page.getByText('Pasted notes')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/course-/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership' })).toBeVisible();
  await expect(page.getByText('Learning contract')).toBeVisible();
  await expect(page.getByText('Build and test a small Rust CLI').first()).toBeVisible();

  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Share this path' }).click();
  const dialog = page.getByRole('dialog', { name: 'Share this path' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Author name (optional)').fill('Ada');
  await dialog.getByRole('checkbox').check();
  await dialog.getByRole('button', { name: 'Publish to shared library' }).click();
  await expect(dialog.getByText('Published as version 1')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();

  await page.goto('/community');
  await expect(page).toHaveURL(/\/community$/);
  await expect(page.getByRole('heading', { name: 'Learn from paths other people finished' })).toBeVisible();
  const pathLink = page.getByRole('link', { name: /Rust Ownership/ }).first();
  await expect(pathLink).toBeVisible();
  await pathLink.click();
  await expect(page).toHaveURL(/\/community\/path-/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership' })).toBeVisible();
  await page.getByRole('button', { name: 'Reuse this path' }).click();

  await expect(page).toHaveURL(/\/learn\/course-/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership' })).toBeVisible();
  await expect(page.getByText(/Reused from Ada/)).toBeVisible();

  await page.goto('/community');
  await page.getByRole('link', { name: /Rust Ownership/ }).first().click();
  await expect(page).toHaveURL(/\/community\/path-/);
  await page.getByLabel('I reused this path').check();
  await page.getByLabel('I completed the path').check();
  await page.getByLabel('Your background (optional)').fill('beginner, 3 hours per week');
  await page
    .getByLabel('What worked or what should improve (optional)')
    .fill('Clear milestones and useful acceptance criteria');
  await page.getByRole('button', { name: 'Submit feedback' }).click();
  await expect(page.getByText('Thanks — your feedback helps the next learner.')).toBeVisible();
  await expect(page.getByText(/1 responses · 1 completed/)).toBeVisible();
  await expect(page.getByText('Clear milestones and useful acceptance criteria')).toBeVisible();
});

test('upgrades a plan through test checkout and persists the account subscription', async ({ page }) => {
  await page.goto('/');
  await signUpTestUser(page, 'Billing Tester', 'billing@example.com');

  await page.goto('/pricing');
  await expect(page.getByRole('heading', { name: 'Plans for steady learning' })).toBeVisible();
  await expect(page.getByText('Test payment mode is enabled. No real charges will be made.')).toBeVisible();
  await page.getByRole('button', { name: 'Choose Basic' }).click();
  const checkoutDialog = page.getByRole('dialog', { name: 'Test payment' });
  await expect(checkoutDialog).toBeVisible();
  await checkoutDialog.getByRole('button', { name: 'Pay now (test)' }).click();

  await expect(page).toHaveURL(/\/billing$/);
  await expect(page.getByRole('heading', { name: 'Billing and usage' })).toBeVisible();
  await expect(page.getByText('Basic', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Current plan')).toBeVisible();
  await expect(page.getByText('0 / 3,000,000')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Billing and usage' })).toBeVisible();
  await expect(page.getByText('Basic', { exact: true }).first()).toBeVisible();
});

test('guided tour, profile plan, progress page and legal footer work together', async ({ page }) => {
  await page.goto('/');

  // Landing page introduces the guided course and links legal documents from the footer.
  await expect(page.getByRole('button', { name: 'Start the 5-minute tour' })).toBeVisible();
  const footer = page.locator('footer');
  await expect(footer.getByRole('link', { name: 'Privacy Policy' })).toBeVisible();
  await expect(footer.getByRole('link', { name: 'Cookie Policy' })).toBeVisible();
  await expect(footer.getByRole('link', { name: 'Terms of Service' })).toBeVisible();
  await expect(page.getByText(/We use essential cookies and local storage/)).toBeVisible();
  await page.getByRole('button', { name: 'Understood' }).click();
  await expect(page.getByText(/We use essential cookies and local storage/)).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/We use essential cookies and local storage/)).toHaveCount(0);

  // Starting the tour adds a real structured course with lessons, practice and exercises.
  await page.getByRole('button', { name: 'Start the 5-minute tour' }).click();
  await expect(page).toHaveURL(/\/learn\/course-onboarding-skilltrail/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'The 5-minute Skilltrail tour' }),
  ).toBeVisible();
  await expect(page.getByText('Practice task', { exact: true })).toBeVisible();
  await expect(page.getByText('Goal', { exact: true })).toBeVisible();

  // Create an account from the tour; guest work (the onboarding course) moves with it.
  await signUpTestUser(page, 'Guided Learner', 'guided-profile@example.com');
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Dashboard', exact: true })
    .click();
  await expect(page.getByRole('button', { name: 'Start the 5-minute tour' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Other courses' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Not started', exact: true })).toBeVisible();
  await expect(page.getByText('1 course', { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'The 5-minute Skilltrail tour', exact: true }),
  ).toBeVisible();
  const tourRow = page.locator('article').filter({ hasText: 'The 5-minute Skilltrail tour' });
  await expect(tourRow.getByRole('progressbar')).toHaveCount(0);
  await expect(tourRow.getByText(/Not started|15m/)).toHaveCount(0);
  await expect(tourRow.getByText('Annotation', { exact: true })).toBeVisible();
  await expect(tourRow.getByText(/Three short lessons/)).toBeVisible();
  await expect(tourRow.getByRole('link', { name: 'Start learning', exact: true })).toHaveClass(
    /btn-primary/,
  );
  await expect(page.getByText('Active paths')).toHaveCount(0);

  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('menuitem', { name: 'Profile' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('heading', { name: 'Your learning space' })).toBeVisible();

  // Edit nickname and avatar, then adjust the study intensity slider.
  await page.getByLabel('Nickname').fill('Mia Chen');
  await page.getByRole('button', { name: 'Avatar Fox' }).click();
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Mia Chen', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Today’s plan').first()).toBeVisible();
  await expect(page.getByText('3 units · 15 min').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous month' })).toBeVisible();

  const slider = page.getByRole('slider', { name: 'Daily study intensity' });
  await expect(slider).toHaveValue('30');
  await slider.focus();
  for (let index = 0; index < 6; index += 1) await slider.press('ArrowRight');
  await expect(slider).toHaveValue('60');
  await expect(page.getByText('60 min/day')).toBeVisible();

  // Profile, avatar and study plan survive a full reload via the account sync.
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.getByLabel('Nickname')).toHaveValue('Mia Chen');
  await expect(page.getByRole('button', { name: 'Avatar Fox' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('slider', { name: 'Daily study intensity' })).toHaveValue('60');
  await expect(page.getByText('60 min/day')).toBeVisible();

  // Statistics and calendar live on Progress now.
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Progress', exact: true })
    .click();
  await expect(page).toHaveURL(/\/progress$/);
  await expect(page.getByRole('heading', { name: 'Your progress & calendar' })).toBeVisible();
  await expect(page.getByText('Active paths')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Weekly rhythm' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous month' })).toBeVisible();

  // Footer legal links open the policy pages.
  await page.locator('footer').getByRole('link', { name: 'Cookie Policy' }).click();
  await expect(page).toHaveURL(/\/cookies$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Cookie Policy' })).toBeVisible();
  await expect(page.getByText(/support@myprunus\.com/).first()).toBeVisible();
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
  await page.goto('/terms');
  await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible();
});
