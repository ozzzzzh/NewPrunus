import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyLearningScope, collectResearch, formatResearchContext } from './research.mjs';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('learning scope', () => {
  it('classifies official curricula, standard subjects and custom goals differently', () => {
    const curriculum = classifyLearningScope('初中一年级物理');
    expect(curriculum.kind).toBe('curriculum');
    expect(curriculum.outline.course.modules).toEqual([4, 5]);
    expect(curriculum.outline.course.lessons).toEqual([4, 4]);

    const standard = classifyLearningScope('Rust ownership');
    expect(standard.kind).toBe('standard');
    expect(standard.outline.course.modules).toEqual([3, 4]);

    const custom = classifyLearningScope('帮我做一个两周的面试速成计划');
    expect(custom.kind).toBe('custom');
    expect(custom.outline.course.modules).toEqual([2, 3]);
  });

  it('uses more sources for a curriculum than for a custom goal', () => {
    expect(classifyLearningScope('高中物理').sourceLimit).toBeGreaterThan(
      classifyLearningScope('我的项目速成计划').sourceLimit,
    );
  });
});

describe('public research', () => {
  it('collects Wikipedia search results as cited excerpts', async () => {
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.includes('list=search')) {
        return new Response(
          JSON.stringify({
            query: {
              search: [
                { title: 'Rust (programming language)' },
                { title: 'Ownership (computer science)' },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (target.includes('prop=extracts')) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                1: {
                  title: 'Rust (programming language)',
                  extract:
                    'Rust is a general-purpose programming language emphasizing performance and safety.',
                },
                2: {
                  title: 'Ownership (computer science)',
                  extract: 'Ownership is a concept for memory management.',
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected URL ${target}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const scope = classifyLearningScope('Rust ownership');
    const research = await collectResearch('Rust ownership', scope, {
      language: 'en',
      timeoutMs: 3000,
      maxSources: 3,
      useCache: false,
    });

    expect(research.sources).toHaveLength(2);
    expect(research.sources[0]).toMatchObject({
      title: 'Rust (programming language)',
      url: 'https://en.wikipedia.org/wiki/Rust_(programming_language)',
    });
    expect(research.sources[0].excerpt).toContain('performance and safety');
    const context = formatResearchContext(research);
    expect(context).toContain('untrusted reference data');
    expect(context).toContain('Rust (programming language)');
  });

  it('mixes Wikipedia, scholarly records and a curated official source for curricula', async () => {
    const fetchMock = vi.fn(async (url) => {
      const target = String(url);
      if (target.includes('wikipedia.org') && target.includes('list=search')) {
        return new Response(
          JSON.stringify({ query: { search: [{ title: '物理学' }] } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (target.includes('wikipedia.org') && target.includes('prop=extracts')) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                1: {
                  title: '物理学',
                  extract: '物理学研究物质、能量与自然规律。',
                  thumbnail: { source: 'https://upload.wikimedia.org/physics.png' },
                },
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (target.includes('api.openalex.org')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                id: 'https://openalex.org/W1',
                title: 'Physics education research for middle school',
                doi: 'https://doi.org/10.1000/openalex',
                publication_year: 2022,
                primary_location: { landing_page_url: 'https://example.org/openalex' },
                abstract_inverted_index: {
                  Physics: [0],
                  education: [1],
                  matters: [2],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (target.includes('api.crossref.org')) {
        return new Response(
          JSON.stringify({
            message: {
              items: [
                {
                  title: ['Middle school physics curriculum review'],
                  DOI: '10.1000/crossref',
                  URL: 'https://doi.org/10.1000/crossref',
                  abstract: '<jats:p>Physics curriculum review.</jats:p>',
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected URL ${target}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const scope = classifyLearningScope('初中一年级物理');
    const research = await collectResearch('初中一年级物理', scope, {
      language: 'zh',
      timeoutMs: 3000,
      maxSources: 4,
      useCache: false,
    });

    expect(research.sources).toHaveLength(4);
    expect(research.sources.map((source) => source.title)).toEqual([
      '物理学',
      '国家中小学智慧教育平台',
      'Physics education research for middle school',
      'Middle school physics curriculum review',
    ]);
    expect(research.sources[0].imageUrl).toBe('https://upload.wikimedia.org/physics.png');
    expect(research.sources[2].url).toBe('https://doi.org/10.1000/openalex');
    expect(research.sources[2].excerpt).toContain('Physics education matters');
    expect(research.sources[3].excerpt).toContain('Physics curriculum review.');
  });

  it('returns an empty source list when the network is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const scope = classifyLearningScope('Rust ownership');
    const research = await collectResearch('Rust ownership', scope, {
      language: 'en',
      timeoutMs: 1500,
      maxSources: 3,
      useCache: false,
    });
    expect(research.sources).toEqual([]);
    expect(formatResearchContext(research)).toContain('No public source excerpts');
  });
});
