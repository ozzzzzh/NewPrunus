import { getAvatarOption } from '../lib/avatar';
import { cn, initials } from '../lib/utils';

export function UserAvatar({
  name,
  avatar,
  className,
}: {
  name: string;
  avatar?: string | null;
  className?: string;
}) {
  const option = getAvatarOption(avatar);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-[var(--line)] bg-brand-500/10 text-sm font-semibold text-brand-100',
        option?.tint,
        className,
      )}
    >
      {option ? <span className="text-base leading-none">{option.emoji}</span> : initials(name)}
    </span>
  );
}
