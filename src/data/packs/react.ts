import type { TopicPack } from '../../types';

export const reactPack: TopicPack = {
  id: 'react',
  title: 'React',
  subtitle: 'Build interfaces from small, predictable pieces.',
  description:
    'Learn to think in components, manage state without guesswork, and ship a React app that stays understandable as it grows.',
  keywords: ['react', 'reactjs', 'react.js', 'jsx', 'hooks', 'next.js', 'nextjs', 'react native'],
  category: 'Development',
  level: 'Beginner',
  tags: ['React', 'Components', 'Hooks', 'Frontend'],
  stages: [
    {
      title: 'Thinking in components',
      summary:
        'Break a screen into components, pass data with props, and understand what React actually renders.',
      concepts: [
        {
          title: 'Rendering & JSX',
          summary:
            'See JSX as a readable description of UI that becomes elements, and learn how a render reflects data.',
          practice:
            'Build a static profile card as three nested components and render it with different props.',
        },
        {
          title: 'Props & composition',
          summary:
            'Design component APIs around props and children so pieces can be reused without becoming configurable monsters.',
          practice:
            'Create a Card component that accepts a title and children, then reuse it in two layouts.',
        },
        {
          title: 'Lists, keys & conditional UI',
          summary:
            'Render collections and empty or loading states without losing track of which item is which.',
          practice:
            'Render a filterable task list with stable ids, an empty state and a count in the header.',
        },
      ],
    },
    {
      title: 'State & data flow',
      summary:
        'Decide where state belongs, derive what you can, and keep components in sync without fighting effects.',
      concepts: [
        {
          title: 'State & events',
          summary:
            'Use useState and event handlers to make a component respond to people instead of hard-coded values.',
          practice:
            'Build a small counter and a toggle panel; keep each state value as simple as possible.',
        },
        {
          title: 'Derived state & lifting',
          summary:
            'Calculate values during render when possible, and lift state to the closest shared parent when two components need it.',
          practice:
            'Build a search input and filtered list where the filtered results are derived, not stored.',
        },
        {
          title: 'Effects & synchronization',
          summary:
            'Use useEffect for external systems such as network requests or browser APIs, not for ordinary data transformations.',
          practice:
            'Sync the document title with a selected tab and clean up the effect when the tab changes.',
        },
      ],
    },
    {
      title: 'Real-world patterns',
      summary:
        'Handle forms, remote data and navigation with patterns that survive real loading and error states.',
      concepts: [
        {
          title: 'Forms & validation',
          summary:
            'Manage controlled inputs, show errors next to the field that caused them and keep submission accessible.',
          practice:
            'Build a sign-up form with three validation rules, inline errors and a disabled submit state.',
        },
        {
          title: 'Data fetching & async UI',
          summary:
            'Model loading, success, empty and error states explicitly, and ignore stale responses when inputs change.',
          practice:
            'Fetch a user from a public API and render all four states with a retry button.',
        },
        {
          title: 'Routing & layouts',
          summary:
            'Share a layout across routes, pass URL parameters and keep navigation state predictable.',
          practice:
            'Add a two-page layout with a shared header and a detail route that reads an id from the URL.',
        },
      ],
    },
    {
      title: 'Quality & shipping',
      summary:
        'Keep performance and maintainability in check, add tests where they matter and ship a build you trust.',
      concepts: [
        {
          title: 'Rendering & re-render basics',
          summary:
            'Understand what triggers a re-render and when memoization helps more than it hurts.',
          practice:
            'Profile a list component, fix an obvious wasted render and measure the difference.',
        },
        {
          title: 'Testing user behavior',
          summary:
            'Test what a person sees and does with a component rather than its internal implementation.',
          practice:
            'Write one test that fills a form, submits it and asserts the success message appears.',
        },
        {
          title: 'Structure & production build',
          summary:
            'Organize features by responsibility, split large bundles and verify a production build before deploying.',
          practice:
            'Run a production build, inspect the bundle output and lazy-load one route.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'What does JSX ultimately describe?',
      options: [
        'A string of HTML that the browser parses on its own',
        'A description of UI elements that React turns into elements',
        'A stylesheet scoped to a component',
        'A database query for component data',
      ],
      answer: 1,
      explanation:
        'JSX is syntax that describes the UI tree. A build step transforms it into function calls that create React elements; the browser does not parse JSX directly.',
    },
    {
      question:
        'A component has firstName and lastName state and displays a fullName. Where should fullName live?',
      options: [
        'In its own useState value, updated by an effect',
        'As a value calculated during render',
        'In a ref so it does not cause renders',
        'In localStorage so it survives reloads',
      ],
      answer: 1,
      explanation:
        'If fullName can be computed from existing state, calculate it during render. Storing derived data introduces a second source of truth that can fall out of sync.',
    },
    {
      question: 'What does the dependency array of useEffect control?',
      options: [
        'Which HTML elements the effect is allowed to touch',
        'Whether the effect runs before or after the browser paints',
        'Whether the effect runs again after a render when listed values change',
        'How many times the component can re-render',
      ],
      answer: 2,
      explanation:
        'React compares the listed dependencies between renders. If none changed, the effect is skipped; if one changed, the previous cleanup runs and the effect runs again.',
    },
    {
      question: 'Why do items in a rendered list need stable keys?',
      options: [
        'Keys are required to make CSS transitions work',
        'Keys sort the list alphabetically',
        'Keys give React a stable identity for each item between renders',
        'Keys automatically make list items accessible',
      ],
      answer: 2,
      explanation:
        'Keys let React match elements in one render to elements in the next. Using array indexes for changing lists can attach state to the wrong item.',
    },
    {
      question: 'Which test is the most useful first test for a sign-up form?',
      options: [
        'Assert that the component file exports a default function',
        'Snapshot the generated class names',
        'Fill in invalid data, submit and verify the error is shown',
        'Check that useState was called exactly three times',
      ],
      answer: 2,
      explanation:
        'A good component test exercises behavior a user cares about. Simulating invalid input and checking the visible error validates the form contract without coupling to implementation details.',
    },
  ],
  resources: [
    { label: 'React — Learn React', url: 'https://react.dev/learn' },
    { label: 'React — API reference', url: 'https://react.dev/reference/react' },
    { label: 'React Router — Docs', url: 'https://reactrouter.com/' },
    { label: 'Testing Library — Guiding principles', url: 'https://testing-library.com/docs/guiding-principles/' },
  ],
  snippets: {
    1: {
      language: 'jsx',
      label: 'A small component with state and derived output',
      code: `function TaskList({ tasks }) {\n  const [query, setQuery] = useState('');\n  const visible = tasks.filter((task) =>\n    task.title.toLowerCase().includes(query.toLowerCase()),\n  );\n\n  return (\n    <section>\n      <input\n        value={query}\n        onChange={(event) => setQuery(event.target.value)}\n        placeholder="Filter tasks"\n        aria-label="Filter tasks"\n      />\n      <ul>\n        {visible.map((task) => (\n          <li key={task.id}>{task.title}</li>\n        ))}\n      </ul>\n    </section>\n  );\n}`,
    },
    2: {
      language: 'jsx',
      label: 'Explicit async UI states',
      code: `function UserCard({ userId }) {\n  const [state, setState] = useState({ status: 'loading' });\n\n  useEffect(() => {\n    let cancelled = false;\n    setState({ status: 'loading' });\n\n    fetch(\`/api/users/\${userId}\`)\n      .then((res) => {\n        if (!res.ok) throw new Error('Could not load user');\n        return res.json();\n      })\n      .then((user) => {\n        if (!cancelled) setState({ status: 'success', user });\n      })\n      .catch((error) => {\n        if (!cancelled) setState({ status: 'error', message: error.message });\n      });\n\n    return () => {\n      cancelled = true;\n    };\n  }, [userId]);\n\n  if (state.status === 'loading') return <p>Loading...</p>;\n  if (state.status === 'error') return <p role="alert">{state.message}</p>;\n  return <h2>{state.user.name}</h2>;\n}`,
    },
  },
};
