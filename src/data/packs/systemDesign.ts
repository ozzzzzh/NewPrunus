import type { TopicPack } from '../../types';

export const systemDesignPack: TopicPack = {
  id: 'system-design',
  title: 'System Design',
  subtitle: 'Make trade-offs you can defend.',
  description:
    'Learn a repeatable way to design systems: clarify requirements, estimate load, choose building blocks and explain your trade-offs.',
  keywords: [
    'system design',
    'system-design',
    'architecture',
    'software architecture',
    'distributed systems',
    'microservices',
    'scalability',
    '系统设计',
    '架构',
    '分布式',
  ],
  category: 'Development',
  level: 'Intermediate',
  tags: ['Architecture', 'Scalability', 'Reliability', 'Interviews'],
  stages: [
    {
      title: 'Foundations',
      summary:
        'Start every design with constraints, estimates and a clear definition of what “good” means.',
      concepts: [
        {
          title: 'Requirements & back-of-envelope math',
          summary:
            'Separate functional from non-functional requirements, then estimate QPS, storage and bandwidth from daily usage.',
          practice:
            'Estimate read/write QPS and five-year storage for a URL shortener with 10M new links per month.',
        },
        {
          title: 'APIs & data models',
          summary:
            'Define clear service boundaries, resource-oriented contracts and schemas that support the access patterns.',
          practice:
            'Write the core endpoints and tables for a social feed: create post, follow, fetch timeline.',
        },
        {
          title: 'Latency, throughput & consistency',
          summary:
            'Use percentiles instead of averages, and choose consistency models based on the cost of stale or lost data.',
          practice:
            'For payments, likes and presence indicators, pick a consistency level and justify each choice in one sentence.',
        },
      ],
    },
    {
      title: 'Building blocks',
      summary:
        'Know what each infrastructure component is good at, and when adding one makes the system simpler.',
      concepts: [
        {
          title: 'Caching & content delivery',
          summary:
            'Use cache-aside, TTLs and CDNs to cut latency and database load, while planning for invalidation and stampedes.',
          practice:
            'Design a two-layer cache for a product page and list which events invalidate each layer.',
        },
        {
          title: 'Queues & async processing',
          summary:
            'Decouple slow or failure-prone work with queues, retries, idempotency keys and dead-letter handling.',
          practice:
            'Design the order-confirmation pipeline: payment, email, warehouse and analytics, each with failure behavior.',
        },
        {
          title: 'Storage & search choices',
          summary:
            'Pick relational, document, key-value, blob or search storage from the query patterns rather than fashion.',
          practice:
            'Choose a storage engine for user profiles, sessions, invoices, images and product search, and explain each.',
        },
      ],
    },
    {
      title: 'Scale & reliability',
      summary:
        'Plan for growth, partial failure and the operational signals that tell you something is wrong.',
      concepts: [
        {
          title: 'Replication & partitioning',
          summary:
            'Use replicas for read scale and partitioning for write scale, while watching for lag, hotspots and rebalancing cost.',
          practice:
            'Pick a shard key for a multi-tenant SaaS product, then explain what happens when one tenant grows 100x.',
        },
        {
          title: 'Availability & failure handling',
          summary:
            'Design for partial failure with timeouts, retries with backoff, circuit breakers and graceful degradation.',
          practice:
            'Write a failure-mode table for one feature: dependency, impact, detection and fallback.',
        },
        {
          title: 'Observability & rate limiting',
          summary:
            'Define SLIs and SLOs, trace requests across services and protect capacity with sensible limits.',
          practice:
            'For a public API, define three SLOs, two alerts and a token-bucket rate-limit policy.',
        },
      ],
    },
    {
      title: 'Designing real systems',
      summary:
        'Turn the toolbox into a clear narrative that starts with requirements and ends with trade-offs.',
      concepts: [
        {
          title: 'A structured design walkthrough',
          summary:
            'Move from requirements to estimates, API, data model, high-level diagram, deep dives and bottlenecks.',
          practice:
            'Do a 45-minute whiteboard design for a news feed; stop at each stage and write your assumptions.',
        },
        {
          title: 'Communicating trade-offs',
          summary:
            'Name the constraint, compare at least two options and state the reason for your choice and its cost.',
          practice:
            'Record a five-minute defense of one design decision, including what you would revisit at 10x scale.',
        },
        {
          title: 'Evolving a design',
          summary:
            'Change systems safely with migrations, feature flags, dual writes and incremental rollout.',
          practice:
            'Write a six-step migration plan from a monolith module to an independent service.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'Which latency metric best reflects the experience of your slowest typical users?',
      options: ['The average', 'The median (p50)', 'The 99th percentile (p99)', 'Total requests per second'],
      answer: 2,
      explanation:
        'Averages hide outliers and p50 only describes the middle user. The 99th percentile shows the tail latency that a meaningful slice of users actually experience.',
    },
    {
      question: 'Which of these is an example of asynchronous processing?',
      options: [
        'Generating a PDF in a worker after the request is queued',
        'Joining two tables inside a single SQL query',
        'Reading a value from an in-process cache',
        'Returning an HTTP 200 after validating a form',
      ],
      answer: 0,
      explanation:
        'With a queue, the API acknowledges the work and a worker generates the PDF later. The caller does not wait for the whole job, which reduces request latency and absorbs bursts.',
    },
    {
      question:
        'According to the CAP theorem, during a network partition a distributed data store must trade off between which two properties?',
      options: [
        'Latency and throughput',
        'Consistency and availability',
        'Durability and cost',
        'Security and observability',
      ],
      answer: 1,
      explanation:
        'When nodes cannot communicate, a system must either refuse some requests to stay consistent or serve possibly stale data to stay available. Partition tolerance is a given in distributed systems.',
    },
    {
      question:
        'A multi-tenant SaaS app stores data that is almost always queried within one tenant. Which shard key is the best starting point?',
      options: ['A random UUID unrelated to the tenant', 'Tenant ID', 'The record’s creation timestamp', 'A global auto-increment ID'],
      answer: 1,
      explanation:
        'Sharding by tenant keeps each tenant’s data together, so most queries hit a single shard. A timestamp or global sequence can hotspot, while random keys scatter related data.',
    },
    {
      question: 'What is the best first step when asked to design a new system from scratch?',
      options: [
        'Choose the database and message queue',
        'Clarify requirements, scale assumptions and constraints',
        'Draw every microservice you can think of',
        'Start writing the API specification in detail',
      ],
      answer: 1,
      explanation:
        'Design is driven by requirements and constraints. Without knowing the scale, consistency needs and critical user flows, any technology choice is a guess.',
    },
  ],
  resources: [
    { label: 'The System Design Primer', url: 'https://github.com/donnemartin/system-design-primer' },
    { label: 'Azure Architecture Center — Patterns', url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/' },
    { label: 'AWS Well-Architected Framework', url: 'https://aws.amazon.com/architecture/well-architected/' },
    { label: 'Google SRE — Books', url: 'https://sre.google/books/' },
  ],
  snippets: {
    0: {
      language: 'text',
      label: 'Back-of-the-envelope capacity sketch',
      code: `Given: 10M users, 2 sessions/day, 60 min/session\nAverage concurrent = 10,000,000 × 2 × 60 / 86,400 ≈ 13,900\nPeak factor = 3x → plan for ~42,000 concurrent users\n\nExample: 300 KB/min of telemetry per active user\nIngest ≈ 42,000 × 300 KB / 60s ≈ 210 MB/s at peak\nDaily storage ≈ 10M × 2 × 60 × 300 KB ≈ 360 TB/day before compression`,
    },
  },
};
