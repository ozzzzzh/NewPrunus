import type {
  Capstone,
  GoalHints,
  GoalKind,
  OutcomeContract,
  OutcomeCriterion,
} from '../types';

const GOAL_KINDS: GoalKind[] = ['skill', 'knowledge', 'credential', 'project'];
const LEVEL_HINTS: GoalHints['currentLevel'][] = ['new', 'some', 'confident'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function stringList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string') continue;
    const text = entry.trim().slice(0, maxLength);
    if (text) out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function normalizeGoalHints(value: unknown): GoalHints {
  if (!isRecord(value)) return {};
  const hints: GoalHints = {};
  if (GOAL_KINDS.includes(value.goalKind as GoalKind)) hints.goalKind = value.goalKind as GoalKind;
  if (LEVEL_HINTS.includes(value.currentLevel as GoalHints['currentLevel'])) {
    hints.currentLevel = value.currentLevel as GoalHints['currentLevel'];
  }
  const weekly = Number(value.weeklyMinutes);
  if (Number.isFinite(weekly) && weekly >= 30) hints.weeklyMinutes = Math.min(3600, Math.round(weekly));
  if (typeof value.deadline === 'string' && value.deadline.trim()) {
    hints.deadline = value.deadline.trim().slice(0, 40);
  }
  return hints;
}

export function parseOutcomeContract(value: unknown): OutcomeContract | null {
  if (!isRecord(value)) return null;
  const outcomeStatement =
    typeof value.outcomeStatement === 'string' ? value.outcomeStatement.trim().slice(0, 600) : '';
  if (!outcomeStatement) return null;
  const criteria: OutcomeCriterion[] = [];
  if (Array.isArray(value.criteria)) {
    for (const entry of value.criteria) {
      if (!isRecord(entry) || typeof entry.text !== 'string' || !entry.text.trim()) continue;
      criteria.push({
        id:
          typeof entry.id === 'string' && entry.id.trim()
            ? entry.id.trim().slice(0, 40)
            : `c${criteria.length + 1}`,
        text: entry.text.trim().slice(0, 300),
        evidence: typeof entry.evidence === 'string' ? entry.evidence.trim().slice(0, 300) : '',
      });
      if (criteria.length >= 6) break;
    }
  }
  const rawCapstone = isRecord(value.capstone) ? value.capstone : {};
  const capstone: Capstone = {
    title:
      typeof rawCapstone.title === 'string' && rawCapstone.title.trim()
        ? rawCapstone.title.trim().slice(0, 160)
        : outcomeStatement.slice(0, 80),
    description:
      typeof rawCapstone.description === 'string'
        ? rawCapstone.description.trim().slice(0, 600)
        : '',
    deliverables: stringList(rawCapstone.deliverables, 5, 240),
    criteria: stringList(rawCapstone.criteria, 5, 240),
  };
  return {
    id:
      typeof value.id === 'string' && value.id.trim()
        ? value.id.trim().slice(0, 80)
        : `contract-${Date.now().toString(36)}`,
    version: 1,
    intensity: value.intensity === 'minimal' ? 'minimal' : 'standard',
    goalKind: GOAL_KINDS.includes(value.goalKind as GoalKind) ? (value.goalKind as GoalKind) : 'skill',
    outcomeStatement,
    deliverables: stringList(value.deliverables, 6, 240),
    criteria,
    excluded: stringList(value.excluded, 6, 240),
    assumptions: stringList(value.assumptions, 6, 320),
    capstone,
    estimatedMinutes:
      Number.isFinite(Number(value.estimatedMinutes)) && Number(value.estimatedMinutes) > 0
        ? Math.min(12000, Math.round(Number(value.estimatedMinutes)))
        : 600,
    engine: value.engine === 'local' ? 'local' : 'llm',
  };
}
