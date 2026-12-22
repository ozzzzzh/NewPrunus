import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeAllDatabases, getDb } from './db.mjs';
import {
  CommunityError,
  addPathFeedback,
  deleteSharedPath,
  getSharedPath,
  incrementPathReuse,
  listSharedPaths,
  publishPath,
  updateSharedPath,
} from './community-store.mjs';

const contract = {
  id: 'contract-1',
  version: 1,
  intensity: 'standard',
  goalKind: 'skill',
  outcomeStatement: 'Ship a small Rust CLI',
  deliverables: ['A working CLI'],
  criteria: [{ id: 'c1', text: 'Handles arguments', evidence: 'A demo run' }],
  excluded: ['Procedural macros'],
  assumptions: ['Some programming experience'],
  capstone: { title: 'CLI demo', description: 'Demo the CLI', deliverables: ['Repo'], criteria: ['Works'] },
  estimatedMinutes: 600,
  engine: 'llm',
};

function pathPayload(overrides = {}) {
  return {
    title: 'Rust CLI',
    description: 'Build a command line tool',
    topic: 'Rust CLI',
    level: 'Beginner',
    estimatedMinutes: 600,
    tags: ['Rust'],
    language: 'en',
    category: 'Development',
    contract,
    modules: [
      {
        id: 'm1',
        title: 'Foundations',
        summary: 'Learn the basics',
        lessons: [
          {
            id: 'l1',
            title: 'Arguments',
            summary: 'Read arguments',
            minutes: 20,
            paragraphs: ['Use std::env::args.'],
            practice: 'Print the first argument',
            highlights: ['personal highlight must be stripped'],
            highlightColors: { x: 'green' },
            sources: [
              {
                title: 'The Rust Book',
                url: 'https://doc.rust-lang.org/book/',
                locator: 'Chapter 1',
                quote: 'private excerpt should not be shared',
                kind: 'material',
              },
            ],
          },
        ],
      },
    ],
    ...overrides,
  };
}

let dataDir;
const originalDataDir = process.env.COMMUNITY_DATA_DIR;

const originalDatabase = process.env.SKILLTRAIL_DB;

beforeEach(() => {
  dataDir = mkdtempSync(join(tmpdir(), 'skilltrail-community-test-'));
  process.env.COMMUNITY_DATA_DIR = dataDir;
  process.env.SKILLTRAIL_DB = join(dataDir, 'community-test.sqlite');
});

afterEach(() => {
  closeAllDatabases();
  if (originalDataDir === undefined) delete process.env.COMMUNITY_DATA_DIR;
  else process.env.COMMUNITY_DATA_DIR = originalDataDir;
  if (originalDatabase === undefined) delete process.env.SKILLTRAIL_DB;
  else process.env.SKILLTRAIL_DB = originalDatabase;
  if (dataDir.startsWith(tmpdir()) && dataDir.includes('skilltrail-community-test-')) {
    rmSync(dataDir, { recursive: true, force: true });
  }
});

describe('community path store', () => {
  it('publishes, lists, reuses and strips personal or uploaded content', () => {
    const published = publishPath({ path: pathPayload(), authorName: 'Ada' });
    expect(published.id).toMatch(/^path-/);
    expect(published.ownerToken).toBeTruthy();
    expect(published.version).toBe(1);
    expect(published.lessonsCount).toBe(1);
    expect(published.sourcesCount).toBe(1);
    expect(published.authorName).toBe('Ada');

    const list = listSharedPaths('rust');
    expect(list).toHaveLength(1);
    expect(list[0].outcomeStatement).toBe('Ship a small Rust CLI');
    expect(list[0]).not.toHaveProperty('modules');
    expect(list[0]).not.toHaveProperty('ownerToken');

    incrementPathReuse(published.id);
    const detail = getSharedPath(published.id);
    expect(detail.reuseCount).toBe(1);
    expect(detail.modules[0].lessons[0]).not.toHaveProperty('highlights');
    expect(detail.modules[0].lessons[0]).not.toHaveProperty('highlightColors');
    expect(detail.modules[0].lessons[0].sources[0]).not.toHaveProperty('quote');

    const row = getDb()
      .prepare('SELECT payload, owner_token_hash FROM community_paths LIMIT 1')
      .get();
    const storedPayload = JSON.parse(row.payload);
    expect(storedPayload).not.toHaveProperty('progress');
    expect(storedPayload).not.toHaveProperty('knowledgeTree');
    expect(row.owner_token_hash).not.toContain(published.ownerToken);
  });

  it('requires the owner token to update or delete and aggregates feedback', () => {
    const published = publishPath({ path: pathPayload() });
    expect(() => updateSharedPath(published.id, 'wrong-token', { path: pathPayload() })).toThrow(CommunityError);
    const updated = updateSharedPath(published.id, published.ownerToken, {
      path: pathPayload({ title: 'Rust CLI v2' }),
    });
    expect(updated.version).toBe(2);
    expect(updated.title).toBe('Rust CLI v2');

    const summary = addPathFeedback(published.id, {
      version: 2,
      reused: true,
      completed: true,
      difficulty: 'matched',
      time: 'longer',
      clarity: 5,
      capstone: 'passed',
      background: 'beginner',
      comment: 'Clear route',
    });
    expect(summary.count).toBe(1);
    expect(summary.completedCount).toBe(1);
    expect(summary.difficulty.matched).toBe(1);
    expect(summary.time.longer).toBe(1);
    expect(summary.capstone.passed).toBe(1);
    expect(summary.clarityAvg).toBe(5);
    expect(summary.recent[0].comment).toBe('Clear route');

    expect(() => deleteSharedPath(published.id, 'wrong-token')).toThrow(CommunityError);
    deleteSharedPath(published.id, published.ownerToken);
    expect(listSharedPaths()).toHaveLength(0);
  });
});
