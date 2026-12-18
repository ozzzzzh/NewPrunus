import type { TopicPack } from '../../types';

export const frontendPack: TopicPack = {
  id: 'frontend',
  title: 'Frontend Development',
  subtitle: 'Build the part of the web people actually touch.',
  description:
    'A hands-on path through HTML, CSS, JavaScript and the delivery skills that turn a page into a dependable product.',
  keywords: [
    'frontend',
    'front-end',
    'front end',
    'web development',
    'web dev',
    'html',
    'css',
    'javascript',
    'js',
    'vue',
    'angular',
    'svelte',
    '前端',
    'web开发',
    '网页开发',
  ],
  category: 'Development',
  level: 'Beginner',
  tags: ['HTML', 'CSS', 'JavaScript', 'Web'],
  stages: [
    {
      title: 'Foundations of the web',
      summary:
        'Understand what happens between a URL and a rendered page, then write clean, accessible markup and layouts.',
      concepts: [
        {
          title: 'How the web works',
          summary:
            'Follow a request from browser to server and back: DNS, HTTP, responses and the critical rendering path.',
          practice:
            'Trace the Network panel for one page load and write down what each request is for.',
        },
        {
          title: 'Semantic HTML',
          summary:
            'Use landmarks, headings and native elements so pages make sense to browsers, assistive tech and search engines.',
          practice:
            'Rebuild a simple article page with landmarks, one h1, and a form that works without div soup.',
        },
        {
          title: 'Modern CSS layout',
          summary:
            'Use the box model, flexbox and grid to create layouts that adapt instead of fighting fixed widths.',
          practice:
            'Build a responsive pricing section with Grid on desktop and stacked cards on mobile.',
        },
      ],
    },
    {
      title: 'Interface craft',
      summary:
        'Shape visual hierarchy, reusable components and stateful UI that feels clear at every screen size.',
      concepts: [
        {
          title: 'Visual hierarchy & spacing',
          summary:
            'Guide the eye with type scale, spacing, contrast and alignment before reaching for decoration.',
          practice:
            'Redesign one cluttered page using only type, spacing and color changes, then compare the two versions.',
        },
        {
          title: 'Reusable components',
          summary:
            'Spot repeated UI patterns and turn them into components with clear props and sensible defaults.',
          practice:
            'Extract a Button and Card component from a page, then reuse them in three variants.',
        },
        {
          title: 'Responsive & accessible',
          summary:
            'Design mobile-first, test with a keyboard, and treat color contrast and focus states as part of the build.',
          practice:
            'Complete one page using only the keyboard, then fix every focus or contrast issue you find.',
        },
      ],
    },
    {
      title: 'JavaScript that ships',
      summary: 'Make pages interactive with the language fundamentals behind every framework.',
      concepts: [
        {
          title: 'Language fundamentals',
          summary:
            'Work confidently with values, scope, functions, arrays and objects before touching a framework.',
          practice:
            'Write a small shopping-cart total function with map, filter and reduce, using no explicit loops.',
        },
        {
          title: 'The DOM & events',
          summary:
            'Select, create and update elements, and handle events without letting state drift across the page.',
          practice:
            'Build a filterable list from scratch using DOM APIs and a single delegated event listener.',
        },
        {
          title: 'Async data & APIs',
          summary:
            'Fetch remote data, handle loading and error states, and keep the UI predictable when responses are slow.',
          practice:
            'Build a search box that debounces input, calls a public API and renders empty, loading and error states.',
        },
      ],
    },
    {
      title: 'Build, polish, ship',
      summary:
        'Turn a collection of pages into a fast, testable site you can deploy with confidence.',
      concepts: [
        {
          title: 'Tooling & modules',
          summary:
            'Use a package manager, modules and a bundler so code stays organized from development to production.',
          practice:
            'Create a Vite project, split one feature into a module and produce a production build.',
        },
        {
          title: 'Performance budgets',
          summary:
            'Measure Core Web Vitals and fix the biggest wins: image size, render-blocking assets and layout shifts.',
          practice:
            'Run Lighthouse on a page, fix the top two issues and record the before-and-after scores.',
        },
        {
          title: 'Testing & deployment',
          summary:
            'Add a few meaningful browser or component tests, then ship through a repeatable preview and deploy flow.',
          practice:
            'Add a smoke test for your main flow, connect the repo to a host and deploy a preview build.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Which element is the most appropriate landmark for the main content of a page?',
      options: ['<div class="main">', '<main>', '<section>', '<article>'],
      answer: 1,
      explanation:
        '<main> identifies the dominant content of the document and gives assistive technology a reliable landmark. A div has no semantics, while section and article describe narrower kinds of content.',
    },
    {
      question:
        'You need a two-dimensional layout with rows and columns that collapses cleanly on small screens. Which CSS tool is designed for that?',
      options: ['Floats', 'Absolute positioning', 'CSS Grid', 'Inline-block'],
      answer: 2,
      explanation:
        'CSS Grid is built for two-dimensional layout and supports responsive tracks with media queries or auto-fit. Floats and inline-block are older layout techniques, and absolute positioning removes elements from normal flow.',
    },
    {
      question: 'Which array method creates a new array containing only the items that pass a test?',
      options: ['map', 'forEach', 'filter', 'push'],
      answer: 2,
      explanation:
        'filter returns a new, smaller array with the items for which the callback returns true. map transforms every item, forEach only iterates, and push mutates the original array.',
    },
    {
      question: 'A page has a large layout shift after its hero image loads. What is the most direct fix?',
      options: [
        'Reserve the image dimensions with width, height or aspect-ratio',
        'Remove all CSS from the page',
        'Move every script into the head',
        'Reduce the font size of the heading',
      ],
      answer: 0,
      explanation:
        'Browsers need to know how much space an image will occupy before it arrives. Explicit dimensions or an aspect-ratio reserve that space and prevent the content below from jumping.',
    },
    {
      question: 'Which activity gives you the strongest accessibility feedback before launch?',
      options: [
        'Checking that the design uses your brand colors',
        'Reading the HTML in your code editor only',
        'Navigating with a keyboard and screen reader, then checking contrast',
        'Running the production build twice',
      ],
      answer: 2,
      explanation:
        'Real keyboard and screen-reader use surfaces focus traps, missing labels and unreadable contrast that are easy to miss visually. Automated checks help, but they do not replace trying the interface the way users will.',
    },
  ],
  resources: [
    {
      label: 'MDN — Learn web development',
      url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development',
    },
    { label: 'web.dev — Learn CSS', url: 'https://web.dev/learn/css' },
    { label: 'web.dev — Learn Performance', url: 'https://web.dev/learn/performance' },
    { label: 'JavaScript.info', url: 'https://javascript.info/' },
  ],
  snippets: {
    0: {
      language: 'html',
      label: 'A semantic page skeleton',
      code: `<header>\n  <nav aria-label="Primary">...</nav>\n</header>\n<main>\n  <h1>Build faster feedback loops</h1>\n  <article>\n    <h2>Why small releases win</h2>\n    <p>...</p>\n  </article>\n</main>\n<footer>...</footer>`,
    },
    2: {
      language: 'javascript',
      label: 'Debounced search with loading and error states',
      code: `let timer;\nsearchInput.addEventListener('input', (event) => {\n  clearTimeout(timer);\n  timer = setTimeout(() => loadResults(event.target.value), 300);\n});\n\nasync function loadResults(query) {\n  setStatus('loading');\n  try {\n    const res = await fetch(\`/api/search?q=\${encodeURIComponent(query)}\`);\n    if (!res.ok) throw new Error('Search failed');\n    render(await res.json());\n    setStatus('ready');\n  } catch (error) {\n    setStatus('error', error.message);\n  }\n}`,
    },
  },
};
