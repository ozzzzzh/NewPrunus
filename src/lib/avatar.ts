export interface AvatarOption {
  id: string;
  emoji: string;
  label: string;
  tint: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'sprout', emoji: '🌱', label: 'Sprout', tint: 'bg-emerald-500/15' },
  { id: 'fox', emoji: '🦊', label: 'Fox', tint: 'bg-orange-500/15' },
  { id: 'owl', emoji: '🦉', label: 'Owl', tint: 'bg-sky-500/15' },
  { id: 'cat', emoji: '🐱', label: 'Cat', tint: 'bg-violet-500/15' },
  { id: 'rocket', emoji: '🚀', label: 'Rocket', tint: 'bg-rose-500/15' },
  { id: 'compass', emoji: '🧭', label: 'Compass', tint: 'bg-amber-500/15' },
  { id: 'leaf', emoji: '🍃', label: 'Leaf', tint: 'bg-teal-500/15' },
  { id: 'star', emoji: '✨', label: 'Star', tint: 'bg-yellow-500/15' },
];

export function getAvatarOption(id?: string | null): AvatarOption | null {
  return AVATAR_OPTIONS.find((option) => option.id === id) ?? null;
}
