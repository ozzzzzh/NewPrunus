import {
  BookOpen,
  BrainCircuit,
  Code2,
  Compass,
  FileText,
  ListChecks,
  Server,
  ShieldCheck,
  TrendingUp,
  Waypoints,
  type LucideIcon,
} from 'lucide-react';
import type { ActivityKind, Category, LearningType } from '../types';

export interface TypeVisual {
  label: string;
  Icon: LucideIcon;
  gradient: string;
  softBg: string;
  text: string;
  border: string;
  hex: string;
}

export const TYPE_META: Record<LearningType, TypeVisual> = {
  course: {
    label: 'Course',
    Icon: BookOpen,
    gradient: 'from-brand-500 to-brand-400',
    softBg: 'bg-brand-500/10',
    text: 'text-brand-200',
    border: 'border-brand-400/20',
    hex: '#a1a1aa',
  },
  roadmap: {
    label: 'Roadmap',
    Icon: Waypoints,
    gradient: 'from-sky-500 to-cyan-400',
    softBg: 'bg-sky-500/10',
    text: 'text-sky-200',
    border: 'border-sky-400/20',
    hex: '#a1a1aa',
  },
  guide: {
    label: 'Guide',
    Icon: FileText,
    gradient: 'from-emerald-500 to-teal-400',
    softBg: 'bg-emerald-500/10',
    text: 'text-emerald-200',
    border: 'border-emerald-400/20',
    hex: '#a1a1aa',
  },
  quiz: {
    label: 'Quiz',
    Icon: ListChecks,
    gradient: 'from-amber-500 to-orange-500',
    softBg: 'bg-amber-500/10',
    text: 'text-amber-200',
    border: 'border-amber-400/20',
    hex: '#a1a1aa',
  },
};

export interface CategoryVisual {
  Icon: LucideIcon;
  gradient: string;
  softBg: string;
  text: string;
  border: string;
}

export const CATEGORY_META: Record<Category, CategoryVisual> = {
  Development: {
    Icon: Code2,
    gradient: 'from-violet-500 to-indigo-500',
    softBg: 'bg-violet-500/10',
    text: 'text-violet-200',
    border: 'border-violet-400/20',
  },
  'Data & AI': {
    Icon: BrainCircuit,
    gradient: 'from-fuchsia-500 to-pink-500',
    softBg: 'bg-fuchsia-500/10',
    text: 'text-fuchsia-200',
    border: 'border-fuchsia-400/20',
  },
  Infrastructure: {
    Icon: Server,
    gradient: 'from-emerald-500 to-cyan-500',
    softBg: 'bg-emerald-500/10',
    text: 'text-emerald-200',
    border: 'border-emerald-400/20',
  },
  Security: {
    Icon: ShieldCheck,
    gradient: 'from-rose-500 to-orange-500',
    softBg: 'bg-rose-500/10',
    text: 'text-rose-200',
    border: 'border-rose-400/20',
  },
  'Search & Growth': {
    Icon: TrendingUp,
    gradient: 'from-amber-500 to-yellow-400',
    softBg: 'bg-amber-500/10',
    text: 'text-amber-200',
    border: 'border-amber-400/20',
  },
  General: {
    Icon: Compass,
    gradient: 'from-sky-500 to-violet-500',
    softBg: 'bg-sky-500/10',
    text: 'text-sky-200',
    border: 'border-sky-400/20',
  },
};

export const ACTIVITY_META: Record<
  ActivityKind,
  { Icon: LucideIcon; text: string; bg: string; label: string }
> = {
  lesson: { Icon: BookOpen, text: 'text-brand-200', bg: 'bg-brand-500/10', label: 'Lesson complete' },
  node: { Icon: Waypoints, text: 'text-sky-300', bg: 'bg-sky-500/10', label: 'Milestone complete' },
  section: { Icon: FileText, text: 'text-emerald-300', bg: 'bg-emerald-500/10', label: 'Section read' },
  quiz: { Icon: ListChecks, text: 'text-amber-300', bg: 'bg-amber-500/10', label: 'Quiz attempt' },
};

export const STAGE_ACCENTS = [
  'var(--stage-accent-1)',
  'var(--stage-accent-2)',
  'var(--stage-accent-3)',
  'var(--stage-accent-4)',
  'var(--stage-accent-5)',
  'var(--stage-accent-6)',
];
