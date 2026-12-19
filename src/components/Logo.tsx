import { Link } from 'react-router-dom';
import { useAppPreferences } from '../context/AppContext';
import { cn } from '../lib/utils';
import prunusLogo from '../assets/prunus-logo.png';

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white shadow-[0_0_26px_-8px_rgba(103,137,94,0.55)]',
        className,
      )}
      aria-hidden="true"
    >
      <img src={prunusLogo} alt="" className="h-full w-full object-cover" />
    </span>
  );
}

export function Logo({ onClick, className }: { onClick?: () => void; className?: string }) {
  const { t } = useAppPreferences();
  return (
    <Link
      to="/"
      onClick={onClick}
      className={cn('focus-ring flex items-center gap-2.5 rounded-xl', className)}
      aria-label={t('Skilltrail home')}
    >
      <LogoMark />
      <span className="font-display text-[19px] font-bold leading-none tracking-[-0.03em] text-white">
        skill<span className="text-brand-300">trail</span>
      </span>
    </Link>
  );
}
