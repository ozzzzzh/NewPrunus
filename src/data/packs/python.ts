import type { TopicPack } from '../../types';

export const pythonPack: TopicPack = {
  id: 'python',
  title: 'Python',
  subtitle: 'Write small, clear programs that get real work done.',
  description:
    'Go from your first script to tested, packaged Python that reads files, calls APIs and persists data.',
  keywords: ['python', 'py', 'pandas', 'flask', 'django', 'fastapi', '爬虫', '脚本', '自动化'],
  category: 'Development',
  level: 'Beginner',
  tags: ['Python', 'Scripting', 'Testing', 'Data'],
  stages: [
    {
      title: 'Python foundations',
      summary:
        'Set up a clean workspace and get comfortable with the core syntax you will use every day.',
      concepts: [
        {
          title: 'Interpreter, venv & pip',
          summary:
            'Run Python confidently, isolate project dependencies in a virtual environment and install packages on purpose.',
          practice:
            'Create a new folder with a .venv, install one package, save requirements.txt and run a one-line script.',
        },
        {
          title: 'Core types & control flow',
          summary:
            'Use numbers, strings, booleans, conditionals and loops to express small rules without repetition.',
          practice:
            'Write a command-line tip calculator that validates input and formats currency to two decimals.',
        },
        {
          title: 'Functions, modules & errors',
          summary:
            'Package logic into small functions, split code across modules and raise or handle exceptions deliberately.',
          practice:
            'Split a 60-line script into two modules and replace a silent failure with a clear custom exception.',
        },
      ],
    },
    {
      title: 'Thinking in data',
      summary:
        'Model real information with Python’s built-in collections and move it between files, APIs and your program.',
      concepts: [
        {
          title: 'Lists, dicts, sets & tuples',
          summary:
            'Pick the right built-in collection for ordered records, keyed lookups, uniqueness and fixed groups of values.',
          practice:
            'Parse a list of employee records into a dict keyed by email and print the three highest salaries.',
        },
        {
          title: 'Comprehensions & generators',
          summary:
            'Transform and filter collections concisely, and process large streams lazily when a full list is unnecessary.',
          practice:
            'Rewrite three loops as comprehensions, then read a large file line by line with a generator.',
        },
        {
          title: 'Files, JSON & APIs',
          summary:
            'Read and write files safely with context managers, work with JSON and call an HTTP API with timeouts.',
          practice:
            'Fetch a public JSON endpoint, save a trimmed result to disk and reload it in a second run.',
        },
      ],
    },
    {
      title: 'Building real programs',
      summary:
        'Organize growing code, keep it correct with tests and understand when concurrency helps.',
      concepts: [
        {
          title: 'Classes & dataclasses',
          summary:
            'Bundle data and behavior when a group of values travels together, and let dataclasses remove boilerplate.',
          practice:
            'Model an invoice with a dataclass, add a total() method and write three example instances.',
        },
        {
          title: 'Testing with pytest',
          summary:
            'Write fast tests for the behavior that matters, including edge cases, and run them on every change.',
          practice:
            'Create a calculator module and a pytest file covering the happy path, a boundary value and an error.',
        },
        {
          title: 'Concurrency & async basics',
          summary:
            'Tell apart I/O-bound and CPU-bound work, then use threads or asyncio where they actually help.',
          practice:
            'Download five URLs sequentially, then with asyncio, and compare elapsed time.',
        },
      ],
    },
    {
      title: 'From script to project',
      summary:
        'Make your code easy to run, debug and maintain long after the tutorial is over.',
      concepts: [
        {
          title: 'Project layout & packaging',
          summary:
            'Use a predictable folder structure, an entry point and a pyproject file so others can install and run your tool.',
          practice:
            'Turn a script into a package with a CLI entry point and run it with python -m.',
        },
        {
          title: 'Databases with SQLite',
          summary:
            'Store structured data locally with parameterized queries, transactions and simple schema migrations.',
          practice:
            'Build a reading-list CLI that adds, lists and deletes books stored in SQLite.',
        },
        {
          title: 'Debugging, logging & profiling',
          summary:
            'Replace scattered prints with structured logging, inspect tracebacks calmly and measure before optimizing.',
          practice:
            'Add logging to a script, reproduce one bug with a breakpoint and profile its slowest function.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Which command creates an isolated environment for a project’s packages?',
      options: [
        'python -m venv .venv',
        'pip install python',
        'python --install-all',
        'pip freeze > .venv',
      ],
      answer: 0,
      explanation:
        'python -m venv .venv creates a virtual environment in the .venv folder. Activate it before installing dependencies so they stay isolated from other projects.',
    },
    {
      question: 'What does a list comprehension return?',
      options: [
        'A generator object',
        'A new list',
        'The original list, modified in place',
        'A dictionary keyed by index',
      ],
      answer: 1,
      explanation:
        'A list comprehension builds and returns a new list. A generator expression uses parentheses instead of square brackets and yields values lazily.',
    },
    {
      question:
        'You are processing a 10 GB log file and only need one pass over each line. Which approach keeps memory use low?',
      options: [
        'Read the whole file with read() and split it',
        'Load every line into a list before iterating',
        'Iterate over the file object line by line',
        'Store every line in a dictionary first',
      ],
      answer: 2,
      explanation:
        'Iterating over a file object streams one line at a time, so memory use stays roughly constant. Reading or listing the whole file materializes everything at once.',
    },
    {
      question: 'What is the main benefit of @dataclass on a class that mostly stores data?',
      options: [
        'It makes the class immutable and thread-safe',
        'It generates common methods such as __init__ and __repr__',
        'It automatically saves instances to a database',
        'It converts the class into a JSON schema',
      ],
      answer: 1,
      explanation:
        '@dataclass generates boilerplate including __init__, __repr__ and equality based on the declared fields. Immutability is optional via frozen=True, and persistence is not included.',
    },
    {
      question: 'Which test belongs in a pytest suite for a function that divides two numbers?',
      options: [
        'A test asserting the source file is longer than 20 lines',
        'A test that passes only positive whole numbers',
        'A test for the normal case, zero, and division by zero',
        'A test that checks the function name spelling',
      ],
      answer: 2,
      explanation:
        'Good tests cover typical behavior and important boundaries. Dividing by zero is a predictable edge case, so the function should either raise a clear error or document why it cannot happen.',
    },
  ],
  resources: [
    { label: 'Python — Official tutorial', url: 'https://docs.python.org/3/tutorial/' },
    { label: 'pytest — Get started', url: 'https://docs.pytest.org/en/stable/getting-started.html' },
    { label: 'Python — asyncio', url: 'https://docs.python.org/3/library/asyncio.html' },
    { label: 'Real Python — Python resources', url: 'https://realpython.com/' },
  ],
  snippets: {
    1: {
      language: 'python',
      label: 'A generator keeps memory flat',
      code: `from pathlib import Path\n\ndef error_lines(path: Path):\n    with path.open(encoding="utf-8") as handle:\n        for number, line in enumerate(handle, start=1):\n            if "ERROR" in line:\n                yield number, line.rstrip()\n\nfor line_no, text in error_lines(Path("app.log")):\n    print(f"{line_no}: {text}")`,
    },
    3: {
      language: 'python',
      label: 'A dataclass with behavior',
      code: `from dataclasses import dataclass\n\n@dataclass\nclass Invoice:\n    customer: str\n    items: list[float]\n\n    @property\n    def total(self) -> float:\n        return round(sum(self.items), 2)\n\ninvoice = Invoice("Acme", [19.99, 4.50, 7.25])\nprint(invoice.customer, invoice.total)  # Acme 31.74`,
    },
  },
};
