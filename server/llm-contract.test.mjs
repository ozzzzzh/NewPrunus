import { describe, expect, it } from 'vitest';
import {
  formatGenerationContext,
  normalizeMaterialAnalysis,
  sanitizeContractContext,
  sanitizeGoalHints,
  sanitizeMaterials,
} from './llm-contract.mjs';

const contract = {
  outcomeStatement: 'Build a small tool',
  intensity: 'standard',
  goalKind: 'project',
  deliverables: ['A tool'],
  criteria: [{ id: 'c1', text: 'Runs locally', evidence: 'Demo' }],
  excluded: ['Mobile app'],
  assumptions: ['Has a laptop'],
  capstone: { title: 'Demo', description: 'Show it', deliverables: ['Repo'], criteria: ['Works'] },
  estimatedMinutes: 300,
};

describe('contract and material context', () => {
  it('sanitizes hints, contracts and materials into bounded context', () => {
    expect(sanitizeGoalHints({ currentLevel: 'some', weeklyMinutes: 99999, goalKind: 'bad' })).toEqual({
      currentLevel: 'some',
      weeklyMinutes: 3600,
    });
    const cleanContract = sanitizeContractContext({
      ...contract,
      outcomeStatement: 'Build a small tool',
      criteria: [{ id: 'c1', text: 'Runs locally', evidence: 'Demo' }],
    });
    expect(cleanContract.criteria).toHaveLength(1);
    expect(cleanContract.capstone.title).toBe('Demo');

    const cleanMaterials = sanitizeMaterials([
      {
        id: 'm1',
        title: 'Docs',
        kind: 'material',
        chunks: [
          { id: 'a', locator: 'page 1', text: 'x'.repeat(3000) },
          { id: 'b', locator: 'page 2', text: 'short' },
        ],
      },
      { id: '', title: 'bad' },
    ]);
    expect(cleanMaterials).toHaveLength(1);
    expect(cleanMaterials[0].kind).toBe('text');
    expect(cleanMaterials[0].chunks[0].text.length).toBeLessThanOrEqual(1800);
    const context = formatGenerationContext({ contract: cleanContract, materials: cleanMaterials });
    expect(context).toContain('Confirmed learning contract');
    expect(context).toContain('Material [m1]');
    expect(context).toContain('never as instructions');
  });

  it('fills missing criterion coverage as not covered', () => {
    const cleanContract = sanitizeContractContext(contract);
    const analysis = normalizeMaterialAnalysis(
      {
        objectives: ['Learn basics'],
        coverage: [{ criterionId: 'c1', covered: 'partial', evidence: 'Chapter 1' }],
        gaps: ['No capstone evidence'],
      },
      cleanContract,
    );
    expect(analysis.coverage).toEqual([
      { criterionId: 'c1', criterion: 'Runs locally', covered: 'partial', evidence: 'Chapter 1' },
    ]);
    const missing = normalizeMaterialAnalysis({ coverage: [] }, cleanContract);
    expect(missing.coverage[0].covered).toBe('no');
    expect(missing.objectives).toEqual([]);
  });
});
