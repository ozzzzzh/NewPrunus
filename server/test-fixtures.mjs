/* Shared fake LLM payloads for server tests. These mirror what the prompt asks a model to return. */

export function coursePayload() {
  return {
    title: 'Rust Ownership, Clearly',
    description: 'Learn to reason about moves, borrows and lifetimes without fighting the compiler.',
    level: 'Intermediate',
    category: 'Development',
    tags: ['Rust', 'Ownership', 'Memory'],
    modules: [
      {
        title: 'Ownership basics',
        summary: 'Build a working mental model of who owns a value at every point in a program.',
        lessons: [
          {
            title: 'Moves, copies and clones',
            summary: 'See why assignment sometimes moves a value and when an explicit clone is justified.',
            minutes: 25,
            paragraphs: [
              'Every value in Rust has a single owner. Assigning a non-Copy value transfers ownership instead of duplicating the data.',
              'Cloning is a deliberate, visible cost. Use it at boundaries where ownership clarity matters more than shaving allocations.',
            ],
            practice: 'Write three small functions that take ownership, borrow, and clone; explain which one you would choose in a hot loop.',
          },
          {
            title: 'Borrowing rules',
            summary: 'Use shared and mutable references while keeping aliasing and mutation from colliding.',
            minutes: 30,
            paragraphs: [
              'At any moment you may have either one mutable reference or any number of shared references to a value.',
              'Borrows cannot outlive the value they point to; the compiler checks this through lifetimes.',
            ],
            practice: 'Write a function that mutates a Vec through a mutable reference, then rewrite it to return a new Vec instead.',
          },
        ],
      },
      {
        title: 'Ownership in real code',
        summary: 'Apply ownership decisions to structs, collections and API boundaries.',
        lessons: [
          {
            title: 'Structs and lifetimes',
            summary: 'Store owned data in structs by default and add lifetimes only when a struct truly borrows.',
            minutes: 35,
            paragraphs: [
              'A struct that owns its fields is independent and easy to pass across threads or store in collections.',
              'Lifetimes describe relationships between references; they never keep data alive on their own.',
            ],
            practice: 'Model a Parser struct that borrows from an input string and compare it with an owned version.',
          },
          {
            title: 'Refactoring without clones',
            summary: 'Use references, slices and iterator adapters to remove unnecessary allocations.',
            minutes: 40,
            paragraphs: [
              'When the compiler suggests cloning, first ask whether a borrow or a slice would express the same intent.',
              'Smaller signatures built on slices make functions easier to test and reuse.',
            ],
            practice: 'Refactor a function that takes String and returns String so it accepts &str and avoids one allocation.',
          },
        ],
      },
    ],
  };
}

export function roadmapPayload() {
  return {
    title: 'Rust Ownership Roadmap',
    description: 'A visual path from ownership intuition to confident borrowing across real programs.',
    level: 'Intermediate',
    category: 'Development',
    tags: ['Rust', 'Borrowing', 'Lifetimes'],
    stages: [
      {
        title: 'Ownership foundations',
        summary: 'Understand moves, copies and drops before touching lifetimes.',
        nodes: [
          {
            title: 'Model the stack',
            summary: 'Describe where a value lives and when its destructor runs.',
            minutes: 40,
            practice: 'Draw the stack and heap for a Vec passed through three functions.',
            why: 'Ownership decisions become predictable once you can picture the stack frame.',
            resources: [
              { label: 'The Rust Book', url: 'https://doc.rust-lang.org/book/' },
              { label: 'Bad URL', url: 'javascript:alert(1)' },
            ],
          },
          {
            title: 'Predict moves',
            summary: 'Spot the exact line where a value changes owner.',
            minutes: 35,
            practice: 'Annotate five compiler errors with the move that caused them.',
            why: 'Most beginner ownership errors disappear once moves are visible.',
            resources: [
              { label: 'The Rust Book', url: 'https://doc.rust-lang.org/book/' },
              { label: 'Duplicate', url: 'https://doc.rust-lang.org/book/' },
            ],
          },
        ],
      },
      {
        title: 'Borrowing in practice',
        summary: 'Design function signatures that borrow exactly as much as they need.',
        nodes: [
          {
            title: 'Choose references',
            summary: 'Decide between &T, &mut T and owned T for a function boundary.',
            minutes: 45,
            practice: 'Rewrite three String-taking functions to accept &str and check the call sites.',
            why: 'Borrowing reduces allocations and makes ownership at call sites explicit.',
            resources: [],
          },
          {
            title: 'Split borrows',
            summary: 'Borrow separate fields of a struct at the same time without cloning.',
            minutes: 50,
            practice: 'Refactor a struct method that takes &mut self into two functions borrowing different fields.',
            why: 'Field-level borrowing is common in real Rust code and unlocks zero-copy designs.',
            resources: [],
          },
        ],
      },
    ],
  };
}

export function guidePayload() {
  return {
    title: 'Rust Ownership: A Field Guide',
    description: 'A concise guide to the rules that make Rust memory-safe without a garbage collector.',
    level: 'Beginner',
    category: 'Development',
    tags: ['Rust', 'Ownership', 'Borrowing'],
    outcomes: [
      'Explain moves and borrows in your own words',
      'Read lifetime errors without panic',
      'Choose between owned and borrowed parameters',
      'Refactor a clone-heavy function safely',
    ],
    sections: [
      {
        title: 'The big picture',
        summary: 'Ownership is how Rust ties memory safety to compile-time rules.',
        minutes: 4,
        paragraphs: [
          'Rust ties every heap allocation to a single owner so cleanup happens deterministically.',
          'The compiler uses those rules to reject aliasing bugs before your code runs.',
        ],
        bullets: [
          'Each value has one owner at a time',
          'Values are dropped when their owner goes out of scope',
          'Borrowing lets code use a value without taking ownership',
        ],
        callout: {
          tone: 'insight',
          title: 'One question to keep asking',
          body: 'Who owns this value right now, and for how long does the borrower need it?',
        },
        code: {
          language: 'rust',
          label: 'A move in three lines',
          code: 'let name = String::from("Ferris");\nlet owner = name;\n// println!("{name}"); // name was moved',
        },
      },
      {
        title: 'Borrowing without fighting',
        summary: 'Shared and mutable borrows follow a small set of rules.',
        minutes: 6,
        paragraphs: [
          'Shared references let many readers coexist; a mutable reference requires exclusive access.',
          'Borrow scopes should be as short as possible so the next mutation is allowed.',
        ],
        bullets: [
          'Prefer &str and slices in function parameters',
          'End a borrow before mutating the owner',
          'Reach for clone only after checking the alternatives',
        ],
      },
      {
        title: 'Your practice plan',
        summary: 'Turn the rules into reflexes with small, repeated exercises.',
        minutes: 4,
        paragraphs: [
          'Spend one session reading compiler errors slowly and naming the rule they enforce.',
          'Then write a small parser or text transformer without calling clone.',
        ],
        bullets: ['Day 1: rewrite three signatures', 'Day 2: fix five borrow errors', 'Day 3: build a tiny tokenizer'],
        callout: {
          tone: 'warning',
          title: 'Do not guess at lifetimes',
          body: 'If a lifetime annotation feels mysterious, remove it and let the compiler show you the relationship it is looking for.',
        },
      },
    ],
  };
}

export function quizPayload() {
  return {
    title: 'Rust Ownership Check',
    description: 'Five quick checks on moves, borrows and lifetimes.',
    level: 'Intermediate',
    category: 'Development',
    tags: ['Rust', 'Quiz'],
    questions: [
      {
        question: 'What happens when a String is assigned to a new variable?',
        options: ['The data is copied', 'Ownership moves to the new variable', 'Both variables share ownership', 'The original value is zeroed'],
        answerIndex: 1,
        explanation: 'String is not Copy, so assignment moves ownership. Using the old binding afterwards is a compile-time error.',
      },
      {
        question: 'Which pair of references can exist at the same time?',
        options: ['Two mutable references', 'One mutable and one shared reference', 'Two shared references', 'A mutable reference and a move'],
        answerIndex: 2,
        explanation: 'Many shared references may coexist. A mutable reference requires exclusive access, so it cannot coexist with any other reference to the same value.',
      },
      {
        question: 'Why is &str usually preferred over String in function parameters?',
        options: ['It always avoids heap allocation in the caller', 'It accepts more string-like inputs without taking ownership', 'It disables lifetime checks', 'It makes the function generic over integers'],
        answerIndex: 1,
        explanation: 'A &str parameter borrows text, so string literals and slices of String both work without transferring ownership.',
      },
    ],
  };
}
