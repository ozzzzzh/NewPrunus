export type LearningType = 'course' | 'roadmap' | 'guide' | 'quiz';

export type UiLanguage = 'en' | 'zh';

export type Level = 'Beginner' | 'Intermediate' | 'Advanced';

export type Category =
  | 'Development'
  | 'Data & AI'
  | 'Infrastructure'
  | 'Security'
  | 'Search & Growth'
  | 'General';

export interface Resource {
  label: string;
  url: string;
}

export interface LearningBrief {
  audience?: string;
  goal?: string;
  duration?: string;
}

export interface BaseLearningItem {
  id: string;
  type: LearningType;
  /** The raw goal the learner typed. */
  topic: string;
  title: string;
  description: string;
  level: Level;
  estimatedMinutes: number;
  tags: string[];
  packId: string;
  category: Category;
  /** Language of the learner-facing content, used when loading details lazily. */
  language?: UiLanguage;
  /** Audience, target outcome and time budget confirmed before generation. */
  brief?: LearningBrief;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt: string;
}

/* ---------------------------------- Course --------------------------------- */

export interface LessonKeyTerm {
  term: string;
  definition: string;
}

export interface LessonTable {
  caption?: string;
  columns: string[];
  rows: string[][];
}

export interface LessonQuote {
  text: string;
  source?: string;
}

export interface LessonFigure {
  url: string;
  alt: string;
  caption?: string;
}

export interface LessonSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  steps?: string[];
  keyTerms?: LessonKeyTerm[];
  callout?: GuideCallout;
  table?: LessonTable;
  quote?: LessonQuote;
  figure?: LessonFigure;
  code?: GuideCode;
}

export interface LessonSource {
  title: string;
  url?: string;
  description?: string;
  /** Where the cited passage sits inside the material (page, section, URL…). */
  locator?: string;
  /** Short supporting excerpt from a learner-provided material. */
  quote?: string;
  kind?: 'material' | 'public' | 'ai';
}

/* --------------------------- Goals & contracts ---------------------------- */

export type GoalKind = 'skill' | 'knowledge' | 'credential' | 'project';

export interface GoalHints {
  goalKind?: GoalKind;
  currentLevel?: 'new' | 'some' | 'confident';
  weeklyMinutes?: number;
  deadline?: string;
}

export interface OutcomeCriterion {
  id: string;
  text: string;
  evidence: string;
}

export interface Capstone {
  title: string;
  description: string;
  deliverables: string[];
  criteria: string[];
}

export interface OutcomeContract {
  id: string;
  version: 1;
  intensity: 'minimal' | 'standard';
  goalKind: GoalKind;
  outcomeStatement: string;
  deliverables: string[];
  criteria: OutcomeCriterion[];
  excluded: string[];
  assumptions: string[];
  capstone: Capstone;
  estimatedMinutes: number;
  engine: 'llm' | 'local';
}

/* ------------------------------- Materials -------------------------------- */

export type MaterialKind = 'text' | 'url' | 'pdf';

export interface MaterialChunk {
  id: string;
  /** Human-readable position inside the original material (page/section). */
  locator: string;
  text: string;
}

export interface MaterialSummary {
  id: string;
  kind: MaterialKind;
  title: string;
  sourceUrl?: string;
  chars: number;
  pages?: number;
}

export interface MaterialDoc extends MaterialSummary {
  chunks: MaterialChunk[];
}

export interface MaterialExcerpt {
  id: string;
  title: string;
  url?: string;
  kind: MaterialKind;
  chunks: MaterialChunk[];
}

export interface MaterialCoverage {
  criterionId: string;
  criterion: string;
  covered: 'yes' | 'partial' | 'no';
  evidence?: string;
}

export interface MaterialAnalysis {
  objectives: string[];
  scope: string[];
  keyTerms: string[];
  assessmentPoints: string[];
  coverage: MaterialCoverage[];
  gaps: string[];
  conflicts: string[];
}

/* ------------------------------- Community -------------------------------- */

export interface CommunityMeta {
  id: string;
  version: number;
  publishedAt: string;
  authorName?: string;
}

export interface CourseOrigin {
  communityId: string;
  version: number;
  authorName?: string;
  reusedAt: string;
}

export interface SharedPathSummary {
  id: string;
  version: number;
  title: string;
  description: string;
  topic: string;
  level: Level;
  estimatedMinutes: number;
  tags: string[];
  language: UiLanguage;
  category: Category;
  authorName?: string;
  outcomeStatement: string;
  modulesCount: number;
  lessonsCount: number;
  sourcesCount: number;
  materialTitles: string[];
  createdAt: string;
  updatedAt: string;
  reuseCount: number;
  feedbackCount: number;
  completionCount: number;
  capstonePassRate: number | null;
}

export interface SharedPath extends SharedPathSummary {
  contract: OutcomeContract;
  modules: CourseModule[];
  feedback: PathFeedbackSummary;
}

export type FeedbackDifficulty = 'too-easy' | 'matched' | 'too-hard';
export type FeedbackTime = 'shorter' | 'matched' | 'longer';
export type FeedbackCapstone = 'passed' | 'failed' | 'not-yet';

export interface PathFeedbackInput {
  version: number;
  reused: boolean;
  completed: boolean;
  difficulty: FeedbackDifficulty;
  time: FeedbackTime;
  clarity: number;
  capstone: FeedbackCapstone;
  background?: string;
  comment?: string;
}

export interface PathFeedbackSummary {
  count: number;
  completedCount: number;
  difficulty: Record<FeedbackDifficulty, number>;
  time: Record<FeedbackTime, number>;
  capstone: Record<FeedbackCapstone, number>;
  clarityAvg: number | null;
  recent: Array<PathFeedbackInput & { createdAt: string }>;
}

/** Highlighter colour for user-created marks in the lesson reader. */
export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink' | 'purple';

export interface LessonAnnotation {
  id: string;
  text: string;
  note: string;
}

export interface LessonExercise {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export type PracticeVerdict = 'correct' | 'partial' | 'incorrect';

export interface PracticeTask {
  title: string;
  goal: string;
  steps: string[];
  example?: string;
  successCriteria?: string[];
}

export interface PracticeSubmission {
  answer: string;
  verdict: PracticeVerdict;
  score: number;
  feedback: string;
  strengths?: string[];
  improvements?: string[];
  submittedAt: string;
  examiner?: 'ai' | 'local';
}

export interface LessonExerciseState {
  answers: (number | null)[];
  submitted: boolean;
  currentIndex: number;
}

export interface PracticeReview {
  verdict: PracticeVerdict;
  score: number;
  feedback: string;
  strengths?: string[];
  improvements?: string[];
}

export interface CourseLesson {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  /** Concrete points the lesson must cover, produced with the outline. */
  keyPoints?: string[];
  /** Structured article body: each section has a heading and prose. */
  sections?: LessonSection[];
  /** Flattened paragraphs kept for older clients, tutor context and fallback rendering. */
  paragraphs: string[];
  practice: string;
  /** Structured version of the practice task (title, goal, steps, example). */
  practiceTask?: PracticeTask;
  /** Latest learner submission and its feedback for this lesson. */
  practiceSubmission?: PracticeSubmission;
  /** Auto-checkable questions generated from the lesson outline. */
  exercises?: LessonExercise[];
  /** Saved answers and submission state for the post-lesson exercises. */
  exerciseState?: LessonExerciseState;
  /** Suggested follow-up questions for the AI tutor. */
  followUpQuestions?: string[];
  /** Public reference sources used while generating this lesson. */
  sources?: LessonSource[];
  /** User-created highlighter marks, matched against rendered text. */
  highlights?: string[];
  /** Chosen colour per highlighted text; entries without a colour use yellow. */
  highlightColors?: Record<string, HighlightColor>;
  /** Underlined text with optional hover notes. Match text against rendered lesson text. */
  annotations?: LessonAnnotation[];
  /** False for a progressive outline whose lesson body has not been generated yet. */
  detailLoaded?: boolean;
}

export interface CourseModule {
  id: string;
  title: string;
  summary: string;
  lessons: CourseLesson[];
}

export interface CourseProgress {
  completedLessonIds: string[];
  currentLessonId?: string;
}

export type KnowledgeNodeRole = 'root' | 'source' | 'question' | 'answer' | 'note' | 'summary';

export type KnowledgeNodeMarker = 'seed' | 'trunk' | 'leaf' | 'peach';

export interface KnowledgeSourceAnchor {
  lessonId: string;
  lessonTitle?: string;
  sectionIndex?: number;
  blockKind?: string;
  blockIndex?: string;
  quote: string;
}

export interface KnowledgeNodeSize {
  width: number;
  height: number;
}

export interface KnowledgeNode {
  id: string;
  parentId: string | null;
  childrenIds: string[];
  role: KnowledgeNodeRole;
  content: string;
  sourceAnchor?: KnowledgeSourceAnchor;
  createdAt: string;
  updatedAt?: string;
  collapsed?: boolean;
  marker?: KnowledgeNodeMarker;
  /** User-resized card dimensions (flow coordinates). */
  size?: KnowledgeNodeSize;
  /** Folded into a compact badge; children stay visible. */
  compact?: boolean;
}

export interface KnowledgeTree {
  rootId: string;
  activeNodeId: string;
  nodes: Record<string, KnowledgeNode>;
  createdAt: string;
}

export interface CourseItem extends BaseLearningItem {
  type: 'course';
  modules: CourseModule[];
  progress: CourseProgress;
  knowledgeTree?: KnowledgeTree;
  goalHints?: GoalHints;
  outcomeContract?: OutcomeContract;
  materials?: MaterialSummary[];
  community?: CommunityMeta;
  origin?: CourseOrigin;
}

/* --------------------------------- Roadmap -------------------------------- */

export interface RoadmapStage {
  id: string;
  title: string;
  summary: string;
}

export interface RoadmapNode {
  id: string;
  stageId: string;
  title: string;
  summary: string;
  minutes: number;
  /** Concrete points the milestone should cover, produced with the outline. */
  keyPoints?: string[];
  practice: string;
  why: string;
  resources: Resource[];
  /** False for a progressive outline whose milestone details are generated on demand. */
  detailLoaded?: boolean;
}

export interface RoadmapProgress {
  completedNodeIds: string[];
  lastNodeId?: string;
}

export interface RoadmapItem extends BaseLearningItem {
  type: 'roadmap';
  stages: RoadmapStage[];
  nodes: RoadmapNode[];
  progress: RoadmapProgress;
}

/* ---------------------------------- Guide --------------------------------- */

export type CalloutTone = 'tip' | 'insight' | 'warning';

export interface GuideCallout {
  tone: CalloutTone;
  title: string;
  body: string;
}

export interface GuideCode {
  language: string;
  label: string;
  code: string;
}

export interface GuideSection {
  id: string;
  title: string;
  minutes: number;
  /** Short outline description shown before the section body is generated. */
  summary?: string;
  /** Concrete points the section must cover, produced with the outline. */
  keyPoints?: string[];
  paragraphs: string[];
  bullets: string[];
  callout?: GuideCallout;
  code?: GuideCode;
  /** False for a progressive outline whose section body is generated on demand. */
  detailLoaded?: boolean;
}

export interface GuideProgress {
  readSectionIds: string[];
}

export interface GuideItem extends BaseLearningItem {
  type: 'guide';
  outcomes: string[];
  sections: GuideSection[];
  progress: GuideProgress;
}

/* ---------------------------------- Quiz ---------------------------------- */

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface QuizProgress {
  attempts: number;
  bestScore: number | null;
  lastScore: number | null;
  lastAttemptAt?: string;
  lastAnswers?: (number | null)[];
}

export interface QuizItem extends BaseLearningItem {
  type: 'quiz';
  passScore: number;
  /** Planned question count for progressive outlines; defaults to questions.length. */
  questionCount?: number;
  questions: QuizQuestion[];
  progress: QuizProgress;
}

export type LearningItem = CourseItem | RoadmapItem | GuideItem | QuizItem;

/* -------------------------------- Activity -------------------------------- */

export type ActivityKind = 'lesson' | 'node' | 'section' | 'quiz';

export interface ActivityEvent {
  id: string;
  kind: ActivityKind;
  label: string;
  itemId: string;
  unitId?: string;
  at: string;
}

export interface StudyPlanSettings {
  /** Target focused learning minutes per study day. */
  dailyMinutes: number;
  /** Study days per week (1-7). */
  daysPerWeek: number;
}

export interface UserData {
  items: LearningItem[];
  activity: ActivityEvent[];
  /** Personal study intensity, synced with the account workspace. */
  studyPlan?: StudyPlanSettings;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatar?: string | null;
  createdAt: string;
  emailVerified?: boolean;
  role?: string;
}

export interface PlanLimits {
  coursesPerMonth: number;
  tokensPerMonth: number;
  maxConcurrent: number;
  allowMaterials: boolean;
  allowCommunityShare: boolean;
}

export interface PlanInfo {
  id: string;
  name: string;
  nameZh?: string;
  priceCents: number;
  currency: string;
  interval: 'month';
  limits: PlanLimits;
}

export interface SubscriptionInfo {
  id: string;
  planId: string;
  status: string;
  provider: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UsageSummary {
  periodStart: string;
  periodEnd: string;
  tokensUsed: number;
  tokensReserved: number;
  tokenLimit: number;
  tokensRemaining: number;
  coursesUsed: number;
  coursesReserved: number;
  courseLimit: number;
  coursesRemaining: number;
}

export interface OrderSummary {
  id: string;
  planId: string;
  provider: string;
  amountCents: number;
  currency: string;
  status: string;
  createdAt: string;
  paidAt: string | null;
}

export interface AccountOverview {
  user: AuthUser | null;
  plan: PlanInfo;
  subscription: SubscriptionInfo | null;
  usage: UsageSummary | null;
  plans: PlanInfo[];
  billingMode: 'mock' | 'stripe' | 'disabled' | string;
  emailConfigured: boolean;
  requireEmailVerification: boolean;
  stripeConfigured?: boolean;
  orders?: OrderSummary[];
}

/* ------------------------------ Content packs ----------------------------- */

export interface PackConcept {
  title: string;
  summary: string;
  practice: string;
  /** Optional concrete points used for a deeper outline. */
  keyPoints?: string[];
  /** Optional authored teaching paragraphs. When omitted, the engine combines the summary with the stage summary. */
  paragraphs?: string[];
  /** Optional milestone rationale shown in roadmap details. */
  why?: string;
  /** Optional concept-specific references; falls back to the pack resources. */
  resources?: Resource[];
}

export interface PackStage {
  title: string;
  summary: string;
  concepts: PackConcept[];
  /** Optional code example for this stage in the guide view. */
  code?: PackSnippet;
}

export interface PackQuizQuestion {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface PackSnippet {
  language: string;
  label: string;
  code: string;
}

export interface FocusTitle {
  keywords: string[];
  title: string;
}

export interface TopicPack {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  keywords: string[];
  category: Category;
  level: Level;
  tags: string[];
  stages: PackStage[];
  quiz: PackQuizQuestion[];
  resources: Resource[];
  snippets?: Record<number, PackSnippet>;
  focusTitles?: FocusTitle[];
}
