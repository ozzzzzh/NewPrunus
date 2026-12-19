import { expect, test, type Page } from '@playwright/test';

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

  await page.getByRole('button', { name: /^Generate course$/ }).click();
  await expect(page.getByRole('alert')).toContainText('Tell us what you want to learn first.');

  const input = page.getByLabel('Learning goal');
  await input.fill('something');
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.getByRole('button', { name: 'React', exact: true }).click();
  await expect(input).toHaveValue('React');

  await page.getByRole('tab', { name: 'Quiz' }).click();
  await expect(input).toHaveValue('React');
  await expect(input).toHaveAttribute('placeholder', 'e.g. JavaScript fundamentals');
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
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(0);
});

test('generates a course, tracks progress and keeps it after reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What do you want to learn?' })).toBeVisible();

  await page.getByLabel('Learning goal').fill('PostgreSQL performance tuning');
  await page.getByRole('button', { name: /^Generate course$/ }).click();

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

test('builds a visual roadmap and completes a milestone', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Learning goal').fill('Frontend Development');
  await page.getByRole('tab', { name: 'Roadmap' }).click();
  await expect(page.getByLabel('Learning goal')).toHaveAttribute(
    'placeholder',
    'e.g. Become a frontend developer',
  );
  await page.getByRole('button', { name: /^Generate roadmap$/ }).click();

  await expect(page).toHaveURL(/\/learn\/roadmap-/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Frontend Development' }),
  ).toBeVisible();
  await expect(page.getByTestId('roadmap-canvas')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Frontend Development roadmap' })).toBeVisible();

  await page.getByRole('button', { name: /How the web works/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Milestone details' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Why it matters')).toBeVisible();
  await expect(drawer.getByText('Practice task')).toBeVisible();

  await drawer.getByRole('button', { name: /Mark milestone complete/ }).click();
  await expect(drawer.getByRole('button', { name: /Completed — click to undo/ })).toBeVisible();
  await drawer.getByRole('button', { name: 'Close milestone' }).click();

  await expect(page.getByText('1 of 12 milestones across 4 stages')).toBeVisible();

  await page.goto('/library');
  await expect(page.getByRole('heading', { name: 'Everything you\'re learning' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Frontend Development', exact: true })).toBeVisible();
});

test('generates a guide and marks a section as read', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('tab', { name: 'Guide' }).click();
  await page.getByLabel('Learning goal').fill('What is GEO');
  await page.getByRole('button', { name: /^Generate guide$/ }).click();

  await expect(page).toHaveURL(/\/learn\/guide-/);
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Generative Engine Optimization (GEO)',
    }),
  ).toBeVisible();
  await expect(page.getByText('0 of 7 sections marked as read')).toBeVisible();

  const firstSection = page.locator('section[id$="-g0"]');
  await expect(firstSection).toBeVisible();
  await firstSection.getByRole('button', { name: /Mark section as read/ }).click();
  await expect(page.getByText('1 of 7 sections marked as read')).toBeVisible();
  await expect(
    firstSection.getByRole('button', { name: /Read — click to undo/ }),
  ).toBeVisible();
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
  await page.getByRole('button', { name: /^Generate course$/ }).click();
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

  await expect(page.getByText('Active paths')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Pick up where you left off' }),
  ).toBeVisible();

  await expect(page.getByText('Alex Morgan', { exact: true }).first()).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('link', { name: 'Library', exact: true })
    .click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByRole('heading', { name: 'Everything you\'re learning' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'System Design', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'PostgreSQL Performance Tuning', exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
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
  await expect(page.getByText('LLM mock-tutor')).toBeVisible();

  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: /^Generate course$/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Who is this for, and what should it achieve?' }),
  ).toBeVisible();
  await page.getByLabel('Audience').selectOption({ label: 'Working professionals' });
  await page.getByLabel('Target outcome').selectOption({ label: 'Build a project' });
  await page.getByLabel('Time budget').selectOption({ label: '1–3 months' });
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/course-llm-mock$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Rust Ownership, Clearly' }),
  ).toBeVisible();
  await expect(page.getByText(/Course generated with mock-tutor/)).toBeVisible();
  expect(outlineRequests).toEqual([
    {
      topic: 'Rust ownership',
      type: 'course',
      language: 'en',
      brief: {
        audience: 'Working professionals',
        goal: 'Build a project',
        duration: '1–3 months',
      },
    },
  ]);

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

  await article
    .locator('p')
    .filter({ hasText: 'Cloning is a deliberate cost.' })
    .first()
    .evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    });
  await page.getByRole('button', { name: 'Highlight' }).click();
  await page.getByRole('menuitemradio', { name: 'Blue highlight' }).click();
  await expect(article.locator('mark.reader-mark')).toContainText(
    'Cloning is a deliberate cost.',
  );
  await expect(article.locator('mark.reader-mark')).toHaveAttribute('data-color', 'blue');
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
    await page.getByRole('button', { name: '生成课程' }).click();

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
    await page.getByRole('button', { name: '生成课程' }).click();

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
  await expect(page.getByText('LLM broken-model')).toBeVisible();

  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: /^Generate course$/ }).click();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/course-/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership' })).toBeVisible();
  await expect(
    page.getByText('LLM fallback: The LLM provider is temporarily unavailable. Local engine used.'),
  ).toBeVisible();
});

test('loads roadmap milestone details on demand and caches them', async ({ page }) => {
  const now = new Date().toISOString();
  const id = 'roadmap-llm-mock';
  const outline = {
    id,
    type: 'roadmap',
    topic: 'Rust ownership',
    title: 'Rust Ownership Roadmap',
    description: 'A progressive roadmap for Rust ownership.',
    level: 'Intermediate',
    estimatedMinutes: 90,
    tags: ['Rust'],
    packId: 'llm',
    category: 'Development',
    language: 'en',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    stages: [
      { id: `${id}-s0`, title: 'Ownership basics', summary: 'Who owns a value.' },
      { id: `${id}-s1`, title: 'Borrowing', summary: 'How references work.' },
    ],
    nodes: [
      {
        id: `${id}-n0-0`,
        stageId: `${id}-s0`,
        title: 'Model the stack',
        summary: 'Describe where a value lives.',
        minutes: 40,
        practice: '',
        why: '',
        resources: [],
        detailLoaded: false,
      },
      {
        id: `${id}-n0-1`,
        stageId: `${id}-s0`,
        title: 'Predict moves',
        summary: 'Spot the line where ownership changes.',
        minutes: 50,
        practice: '',
        why: '',
        resources: [],
        detailLoaded: false,
      },
      {
        id: `${id}-n1-0`,
        stageId: `${id}-s1`,
        title: 'Choose references',
        summary: 'Pick &T, &mut T or owned T.',
        minutes: 40,
        practice: '',
        why: '',
        resources: [],
        detailLoaded: false,
      },
      {
        id: `${id}-n1-1`,
        stageId: `${id}-s1`,
        title: 'Split borrows',
        summary: 'Borrow separate fields at once.',
        minutes: 40,
        practice: '',
        why: '',
        resources: [],
        detailLoaded: false,
      },
    ],
    progress: { completedNodeIds: [] as string[] },
  };
  const detailRequests: Array<Record<string, unknown>> = [];
  const nodeDetail = {
    detail: {
      why: 'Ownership is the rule behind every borrow-checker message.',
      practice: 'Draw the stack for one Vec passed through three functions.',
      resources: [{ label: 'The Rust Book', url: 'https://doc.rust-lang.org/book/' }],
    },
    engine: 'llm',
    model: 'mock-tutor',
  };

  await mockLlmStatus(page);
  await page.route('**/api/llm/outline', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ item: outline, engine: 'llm', model: 'mock-tutor' }),
    }),
  );
  await page.route('**/api/llm/detail', async (route) => {
    detailRequests.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(nodeDetail),
    });
  });

  await page.goto('/');
  await page.getByRole('tab', { name: 'Roadmap' }).click();
  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: /^Generate roadmap$/ }).click();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/roadmap-llm-mock$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership Roadmap' })).toBeVisible();
  expect(detailRequests).toHaveLength(0);

  await page.getByRole('button', { name: /Model the stack/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Milestone details' });
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByText('Ownership is the rule behind every borrow-checker message.'),
  ).toBeVisible();
  await expect(drawer.getByText('The Rust Book')).toBeVisible();
  expect(detailRequests).toHaveLength(1);
  expect(detailRequests[0]).toMatchObject({
    type: 'roadmap',
    language: 'en',
    target: { kind: 'node', nodeTitle: 'Model the stack', stageTitle: 'Ownership basics' },
  });

  await drawer.getByRole('button', { name: /Mark milestone complete/ }).click();
  await drawer.getByRole('button', { name: 'Close milestone' }).click();
  await expect(page.getByText('1 of 4 milestones across 2 stages')).toBeVisible();

  // Cached after reload: opening the completed node again does not call the API.
  await page.reload();
  await page.getByRole('button', { name: /Model the stack/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'Milestone details' }).getByText('Ownership is the rule behind every borrow-checker message.'),
  ).toBeVisible();
  expect(detailRequests).toHaveLength(1);
});

test('loads guide sections one by one when the reader opens them', async ({ page }) => {
  const now = new Date().toISOString();
  const id = 'guide-llm-mock';
  const outline = {
    id,
    type: 'guide',
    topic: 'Rust ownership',
    title: 'Rust Ownership Guide',
    description: 'A progressive guide to Rust ownership.',
    level: 'Beginner',
    estimatedMinutes: 14,
    tags: ['Rust'],
    packId: 'llm',
    category: 'Development',
    language: 'en',
    createdAt: now,
    updatedAt: now,
    lastAccessedAt: now,
    outcomes: ['Explain moves and borrows', 'Refactor without clones'],
    sections: [
      {
        id: `${id}-g0`,
        title: 'The big picture',
        minutes: 4,
        summary: 'An overview of ownership.',
        paragraphs: [] as string[],
        bullets: [] as string[],
        detailLoaded: false,
      },
      {
        id: `${id}-g1`,
        title: 'Ownership rules',
        minutes: 5,
        summary: 'The core rules.',
        paragraphs: [] as string[],
        bullets: [] as string[],
        detailLoaded: false,
      },
      {
        id: `${id}-g2`,
        title: 'Practice plan',
        minutes: 5,
        summary: 'A plan for practice.',
        paragraphs: [] as string[],
        bullets: [] as string[],
        detailLoaded: false,
      },
    ],
    progress: { readSectionIds: [] as string[] },
  };
  const detailRequests: Array<Record<string, unknown>> = [];
  const sectionDetail = (index: number) => ({
    detail: {
      paragraphs: [
        `Section ${index + 1} explains ownership in practice.`,
        'Borrowing lets code use a value without taking ownership.',
      ],
      bullets: ['One owner at a time', 'Borrows end before mutation'],
      callout: { tone: 'tip', title: 'Try it', body: 'Explain moves in one sentence.' },
    },
    engine: 'llm',
    model: 'mock-tutor',
  });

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
      target: { sectionIndex: number };
    };
    detailRequests.push(body as unknown as Record<string, unknown>);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(sectionDetail(body.target.sectionIndex)),
    });
  });

  await page.goto('/');
  await page.getByRole('tab', { name: 'Guide' }).click();
  await page.getByLabel('Learning goal').fill('Rust ownership');
  await page.getByRole('button', { name: /^Generate guide$/ }).click();
  await page.getByRole('button', { name: 'Confirm and generate' }).click();

  await expect(page).toHaveURL(/\/learn\/guide-llm-mock$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Rust Ownership Guide' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate and read' })).toHaveCount(3);
  expect(detailRequests).toHaveLength(0);

  const firstSection = page.locator('section[id$="-g0"]');
  await firstSection.getByRole('button', { name: 'Generate and read' }).click();
  await expect(firstSection.getByText('Section 1 explains ownership in practice.')).toBeVisible();
  await expect(firstSection.getByText('Try it')).toBeVisible();
  expect(detailRequests).toHaveLength(1);
  expect(detailRequests[0]).toMatchObject({
    type: 'guide',
    language: 'en',
    target: { kind: 'guide-section', sectionIndex: 0, role: 'overview' },
  });

  await firstSection.getByRole('button', { name: 'Mark section as read' }).click();
  await expect(page.getByText('1 of 3 sections marked as read')).toBeVisible();

  // Opening another section from the table of contents generates only that section.
  await page.locator('aside').getByRole('button', { name: /Ownership rules/ }).click();
  const secondSection = page.locator('section[id$="-g1"]');
  await expect(secondSection.getByText('Section 2 explains ownership in practice.')).toBeVisible();
  expect(detailRequests).toHaveLength(2);
  expect(detailRequests[1]).toMatchObject({
    target: { kind: 'guide-section', sectionIndex: 1, role: 'stage' },
  });
  await expect(page.getByRole('button', { name: 'Generate and read' })).toHaveCount(1);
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
