import type { TopicPack } from '../../types';

export const searchPack: TopicPack = {
  id: 'search',
  title: 'Search Visibility (SEO, AEO & GEO)',
  subtitle: 'Be found by search engines and answer engines alike.',
  description:
    'A modern discovery playbook: earn rankings in classic search, win direct answers and become a source that generative AI cites.',
  keywords: [
    'seo',
    'search engine optimization',
    'search',
    'search visibility',
    'aeo',
    'answer engine optimization',
    'geo',
    'generative engine optimization',
    'search intent',
    'keyword research',
    'content marketing',
    '搜索引擎优化',
    '搜索优化',
    '关键词',
  ],
  category: 'Search & Growth',
  level: 'Beginner',
  tags: ['SEO', 'AEO', 'GEO', 'Content'],
  focusTitles: [
    { keywords: ['generative engine', 'geo', 'llm visibility', 'ai search'], title: 'Generative Engine Optimization (GEO)' },
    { keywords: ['answer engine', 'aeo', 'featured snippet', 'voice search'], title: 'Answer Engine Optimization (AEO)' },
    { keywords: ['search intent'], title: 'Search Intent' },
    { keywords: ['seo', 'search engine optimization'], title: 'Search Engine Optimization (SEO)' },
  ],
  stages: [
    {
      title: 'How discovery works',
      summary:
        'Understand what search engines and AI answer engines actually do with your content before optimizing anything.',
      concepts: [
        {
          title: 'Crawling, indexing & ranking',
          summary:
            'Separate discovery, rendering, indexing and ranking so you can diagnose which step is failing.',
          practice:
            'For one site, check robots.txt, the sitemap and indexed pages, then note one fix for each step.',
        },
        {
          title: 'Search intent & the journey',
          summary:
            'Classify queries as informational, navigational, commercial or transactional and match the format people expect.',
          practice:
            'Classify 20 queries in your niche and write the content format each one deserves.',
        },
        {
          title: 'Entities & topical authority',
          summary:
            'Cover a topic as a connected set of entities and questions, not a pile of unrelated keyword pages.',
          practice:
            'Build a topic map for one subject with a pillar page, subtopics, and the questions each must answer.',
        },
      ],
    },
    {
      title: 'SEO foundations',
      summary:
        'Make a site easy to crawl, understand and trust, and structure content so it earns clicks.',
      concepts: [
        {
          title: 'Technical foundations',
          summary:
            'Keep pages crawlable, canonical, fast and mobile-friendly, and use redirects that preserve signal.',
          practice:
            'Audit five important URLs for status code, canonical, indexability and Core Web Vitals.',
        },
        {
          title: 'On-page & content architecture',
          summary:
            'Write descriptive titles and headings, answer the query early and connect related pages with internal links.',
          practice:
            'Rewrite the title and H1 for one page, then add five descriptive internal links from related content.',
        },
        {
          title: 'Authority, trust & links',
          summary:
            'Earn mentions with original data and useful resources, and strengthen experience, expertise and trust signals.',
          practice:
            'List three linkable asset ideas for your niche and the first ten sites that would genuinely use them.',
        },
      ],
    },
    {
      title: 'Answer engine optimization',
      summary:
        'Format content so search features and voice assistants can lift a clear, accurate answer.',
      concepts: [
        {
          title: 'Featured snippets & People Also Ask',
          summary:
            'Give direct answers in 40–60 words, support them with lists or tables and cover related follow-up questions.',
          practice:
            'Pick ten People Also Ask questions and draft a concise direct answer for each.',
        },
        {
          title: 'Structured data & machine readability',
          summary:
            'Use schema.org markup and consistent HTML structure to describe articles, FAQs, products and organizations.',
          practice:
            'Add JSON-LD to one page and validate it with a Rich Results test.',
        },
        {
          title: 'Conversational & local answers',
          summary:
            'Write the way people ask, answer follow-ups and keep business profiles, reviews and location data consistent.',
          practice:
            'Create ten conversational questions from one page and add natural, direct answers to the gaps.',
        },
      ],
    },
    {
      title: 'Generative engine optimization',
      summary:
        'Help AI answer engines retrieve, trust and cite your content when they synthesize an answer.',
      concepts: [
        {
          title: 'How AI answers choose sources',
          summary:
            'Generative answers retrieve passages, weigh corroboration and prefer clear, specific, citable claims.',
          practice:
            'Ask three answer engines the same question, list their cited sources and note what those pages share.',
        },
        {
          title: 'Writing for citation',
          summary:
            'Lead with the answer, make specific claims with sources, use clean headings and keep facts current and extractable.',
          practice:
            'Restructure one existing article with answer-first paragraphs, dated facts and a clear summary table.',
        },
        {
          title: 'Entity consistency & off-site signals',
          summary:
            'Align your brand name, descriptions and expertise across your site and trusted third-party sources.',
          practice:
            'Audit how your brand appears on five external sites and fix inconsistent names, links or descriptions.',
        },
      ],
    },
    {
      title: 'Measure & iterate',
      summary:
        'Use search and AI-visibility data to pick the next experiment instead of guessing.',
      concepts: [
        {
          title: 'Search Console & analytics',
          summary:
            'Read impressions, clicks, CTR and average position together, and connect organic sessions to outcomes.',
          practice:
            'Build a weekly report showing top queries by impressions, pages with high impressions but low CTR, and conversions.',
        },
        {
          title: 'Measuring AI visibility',
          summary:
            'Track AI referrals, citation share and brand mentions across a fixed panel of prompts so changes are comparable.',
          practice:
            'Create a 20-prompt tracking sheet, record current AI answers and whether your brand is mentioned or cited.',
        },
        {
          title: 'A repeatable experiment loop',
          summary:
            'Prioritize one page and one hypothesis at a time, then measure over a sensible window and document what happened.',
          practice:
            'Run a 30-day content-refresh experiment on one page with a baseline, one change and a clear success metric.',
        },
      ],
    },
  ],
  quiz: [
    {
      question: 'What type of search intent does “best CRM for small law firms” usually express?',
      options: ['Navigational', 'Transactional', 'Commercial investigation', 'Informational'],
      answer: 2,
      explanation:
        'The searcher is comparing options before buying. Comparison pages, reviews and buying guides match this commercial-investigation intent better than a sign-up page.',
    },
    {
      question: 'What is the main goal of generative engine optimization (GEO)?',
      options: [
        'Rank first for every keyword in classic search',
        'Make your content more likely to be retrieved, trusted and cited in AI-generated answers',
        'Replace your website with a social media profile',
        'Buy more ads on search result pages',
      ],
      answer: 1,
      explanation:
        'GEO focuses on the inputs of generative answers: retrievable passages, clear claims, trustworthy corroboration and consistent entities. It complements SEO rather than replacing it.',
    },
    {
      question: 'A page has useful content but is not appearing in search results at all. What should you check first?',
      options: [
        'Whether the page is indexable and not blocked by robots or a noindex tag',
        'Whether the logo uses the right font',
        'Whether the page has at least ten external backlinks',
        'Whether the meta description contains the exact keyword',
      ],
      answer: 0,
      explanation:
        'If a URL is blocked, set to noindex or otherwise cannot be indexed, content quality does not matter for search visibility. Diagnose crawl and index status before optimizing rankings.',
    },
    {
      question: 'Which change most directly improves the odds that an AI answer engine cites your explainer?',
      options: [
        'Adding hidden keyword blocks at the bottom of the page',
        'Leading with a direct answer and supporting specific claims with sources and clear headings',
        'Blocking all AI crawlers from the page',
        'Removing dates so the content looks timeless',
      ],
      answer: 1,
      explanation:
        'Answer engines favor content they can extract, verify and trust. A direct answer plus specific, sourced claims and clean structure is easier to quote accurately than hidden keywords or vague prose.',
    },
    {
      question: 'Which Search Console metrics tell you how often a page appeared in results versus how often people clicked it?',
      options: [
        'Impressions and clicks',
        'Crawl requests and redirects',
        'Sessions and bounce rate',
        'Core Web Vitals and mobile usability',
      ],
      answer: 0,
      explanation:
        'Impressions count how often a page appeared in search results, while clicks count visits from those results. CTR is clicks divided by impressions and is useful for spotting weak titles and descriptions.',
    },
  ],
  resources: [
    { label: 'Google — SEO Starter Guide', url: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide' },
    { label: 'Google — Creating helpful content', url: 'https://developers.google.com/search/docs/fundamentals/creating-helpful-content' },
    { label: 'Google Search Console — Help', url: 'https://support.google.com/webmasters/' },
    { label: 'Schema.org — Structured data vocabulary', url: 'https://schema.org/' },
  ],
  snippets: {
    2: {
      language: 'json',
      label: 'A minimal Article structured-data block',
      code: `{\n  "@context": "https://schema.org",\n  "@type": "Article",\n  "headline": "How answer engines choose sources",\n  "dateModified": "2026-11-02",\n  "author": {\n    "@type": "Person",\n    "name": "Your Name",\n    "url": "https://example.com/about"\n  },\n  "publisher": {\n    "@type": "Organization",\n    "name": "Your Studio"\n  },\n  "mainEntityOfPage": "https://example.com/answer-engines"\n}`,
    },
  },
};
