import type { TopicPack } from '../../types';

export const sqlPack: TopicPack = {
  id: 'sql',
  title: 'PostgreSQL & SQL Performance',
  subtitle: 'Make queries correct first, then make them fast.',
  description:
    'Build strong relational foundations, learn to read query plans and tune PostgreSQL with evidence instead of guesswork.',
  keywords: [
    'sql',
    'postgres',
    'postgresql',
    'mysql',
    'database',
    'databases',
    'query',
    'query tuning',
    'index',
    'indexing',
    '数据库',
    '慢查询',
    '索引',
    'sql优化',
  ],
  category: 'Data & AI',
  level: 'Intermediate',
  tags: ['SQL', 'PostgreSQL', 'Indexing', 'Performance'],
  stages: [
    {
      title: 'Relational foundations',
      summary:
        'Model data so integrity is enforced by the database, then retrieve exactly the rows you need.',
      concepts: [
        {
          title: 'Tables, keys & constraints',
          summary:
            'Choose primary keys, foreign keys and constraints that make invalid states hard to store in the first place.',
          practice:
            'Design a library schema (authors, books, loans) with keys, NOT NULL and one CHECK constraint per table.',
        },
        {
          title: 'Querying with SELECT',
          summary:
            'Filter, sort and limit rows with a clear mental model of the order in which a query is evaluated.',
          practice:
            'Write eight SELECT queries against a sample dataset covering filtering, sorting, LIMIT and expressions.',
        },
        {
          title: 'Joins & set logic',
          summary:
            'Combine tables with inner and outer joins, resolve many-to-many relationships and reason about unmatched rows.',
          practice:
            'Find customers with no orders using a LEFT JOIN, then rewrite the same question with NOT EXISTS.',
        },
      ],
    },
    {
      title: 'Thinking in sets',
      summary:
        'Express multi-step questions cleanly with aggregates, windows and common table expressions.',
      concepts: [
        {
          title: 'Aggregation & window functions',
          summary:
            'Summarize groups with GROUP BY and compute rankings or running totals without collapsing detail rows.',
          practice:
            'Return the top three products by revenue in each category using ROW_NUMBER in a subquery.',
        },
        {
          title: 'Subqueries & CTEs',
          summary:
            'Break a hard question into named steps with WITH, and choose between correlated subqueries and joins.',
          practice:
            'Rewrite a deeply nested query as two readable CTEs and confirm the results match.',
        },
        {
          title: 'NULLs & three-valued logic',
          summary:
            'Handle missing values deliberately and avoid the classic NOT IN and equality traps.',
          practice:
            'Find rows missing a value with IS NULL, then explain why NOT IN with a NULL in the list returns no rows.',
        },
      ],
    },
    {
      title: 'Indexes & the planner',
      summary:
        'Understand what the database can use to find rows quickly, and read its plan to verify.',
      concepts: [
        {
          title: 'How B-tree indexes work',
          summary:
            'Use selectivity, column order and covering indexes to support equality, range and ordering operations.',
          practice:
            'Take five queries, propose one useful index for each and explain why the column order matters.',
        },
        {
          title: 'Reading EXPLAIN plans',
          summary:
            'Recognize sequential scans, index scans, join strategies and where estimated rows diverge from reality.',
          practice:
            'Run EXPLAIN (ANALYZE, BUFFERS) on three queries and write down the slowest node for each.',
        },
        {
          title: 'Sargability & query rewrites',
          summary:
            'Keep indexed columns bare in predicates so functions, casts or leading wildcards do not force a full scan.',
          practice:
            'Rewrite four slow predicates (a function on a column, an implicit cast, a leading LIKE and an OR) to use an index.',
        },
      ],
    },
    {
      title: 'Tuning in production',
      summary:
        'Improve plans with better statistics, safe pagination and a repeatable measurement workflow.',
      concepts: [
        {
          title: 'Statistics & maintenance',
          summary:
            'Keep the planner’s row estimates honest with regular ANALYZE, vacuuming and extended statistics when data is skewed.',
          practice:
            'Create a skewed test table, inspect the estimate before and after ANALYZE, and record the plan change.',
        },
        {
          title: 'Pagination & locking',
          summary:
            'Replace large OFFSET scans with keyset pagination and understand how long transactions hold locks.',
          practice:
            'Write both OFFSET and keyset pagination for a 1M-row table and compare rows read in EXPLAIN.',
        },
        {
          title: 'A repeatable tuning workflow',
          summary:
            'Measure first, form a hypothesis, change one thing, verify with the same workload and keep a record.',
          practice:
            'Produce a one-page before/after report for one slow query with plan evidence and latency numbers.',
        },
      ],
    },
  ],
  quiz: [
    {
      question:
        'Which index best supports WHERE tenant_id = ? AND created_at > ? ORDER BY created_at?',
      options: [
        'Two separate indexes: (tenant_id) and (created_at)',
        'A composite index on (tenant_id, created_at)',
        'A composite index on (created_at, tenant_id)',
        'The primary key on id is enough',
      ],
      answer: 1,
      explanation:
        'A composite B-tree index on (tenant_id, created_at) lets the planner jump to one tenant and then scan the created_at range in order. Reversing the columns is much less useful for this predicate and sort order.',
    },
    {
      question: 'What does EXPLAIN (ANALYZE, BUFFERS) add that plain EXPLAIN does not?',
      options: [
        'It rewrites the query for you',
        'It executes the query and shows actual timings, rows and buffer usage',
        'It creates the missing indexes automatically',
        'It commits the query in its own transaction',
      ],
      answer: 1,
      explanation:
        'ANALYZE actually runs the statement and reports real timing and row counts; BUFFERS adds read and cache hit information. Plain EXPLAIN only shows the planner’s estimates.',
    },
    {
      question:
        'There is a plain B-tree index on users(email). Which predicate is most likely to use it?',
      options: [
        'WHERE email = $1',
        'WHERE lower(email) = $1',
        'WHERE email LIKE \'%@example.com\'',
        'WHERE COALESCE(email, \'\') = $1',
      ],
      answer: 0,
      explanation:
        'A bare comparison on the indexed column can use the index. Wrapping the column in lower() or COALESCE() prevents a plain index on email from being used; a leading wildcard LIKE also cannot seek efficiently.',
    },
    {
      question:
        'A page uses ORDER BY id LIMIT 20 OFFSET 100000 and gets slower as users go deeper. What is the best fix?',
      options: [
        'Increase the server’s memory and keep the query',
        'Use keyset pagination with WHERE id > last_seen_id ORDER BY id LIMIT 20',
        'Remove the ORDER BY clause',
        'Add an index on every column of the table',
      ],
      answer: 1,
      explanation:
        'OFFSET makes the database walk and discard all skipped rows. Keyset pagination remembers the last seen id and seeks straight to the next page, so cost stays roughly constant with depth.',
    },
    {
      question: 'A report query suddenly became slow. What should you do first?',
      options: [
        'Add an index to every column used in the query',
        'Run EXPLAIN (ANALYZE, BUFFERS) and inspect row estimates, actual rows and the slowest node',
        'Rewrite the query using more CTEs',
        'Raise the server’s memory limit',
      ],
      answer: 1,
      explanation:
        'Measure before changing. The plan reveals whether the problem is a bad estimate, a missing or unused index, a costly join or too much I/O. Adding indexes blindly increases write cost and storage.',
    },
  ],
  resources: [
    { label: 'PostgreSQL — Tutorial', url: 'https://www.postgresql.org/docs/current/tutorial.html' },
    { label: 'PostgreSQL — Using EXPLAIN', url: 'https://www.postgresql.org/docs/current/using-explain.html' },
    { label: 'Use The Index, Luke!', url: 'https://use-the-index-luke.com/' },
    { label: 'PG Exercises', url: 'https://pgexercises.com/' },
  ],
  snippets: {
    2: {
      language: 'sql',
      label: 'A composite index and its plan',
      code: `CREATE INDEX CONCURRENTLY idx_orders_tenant_created\n  ON orders (tenant_id, created_at DESC);\n\nEXPLAIN (ANALYZE, BUFFERS)\nSELECT id, total, created_at\nFROM orders\nWHERE tenant_id = 42\n  AND created_at >= now() - interval '7 days'\nORDER BY created_at DESC\nLIMIT 50;`,
    },
    3: {
      language: 'sql',
      label: 'Keyset pagination instead of deep OFFSET',
      code: `-- Instead of: OFFSET 100000\nSELECT id, title, created_at\nFROM posts\nWHERE id < :last_seen_id\nORDER BY id DESC\nLIMIT 20;`,
    },
  },
};
