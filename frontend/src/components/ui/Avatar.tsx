import { cn } from '@/lib/cn';

export type AvatarTone = 'neutral' | 'accent' | 'orange' | 'pink' | 'violet' | 'emerald';
export type AvatarSize = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  name: string;
  src?: string;
  tone?: AvatarTone;
  size?: AvatarSize;
  className?: string;
}

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'h-8 w-8 text-caption',
  md: 'h-9 w-9 text-caption',
  lg: 'h-11 w-11 text-body-sm',
};

const TONE_CLASSES: Record<AvatarTone, string> = {
  neutral: 'bg-surface-card text-ink border border-hairline',
  accent: 'bg-brand-accent-soft text-brand-accent border border-brand-accent-border',
  orange: 'bg-badge-orange text-ink',
  pink: 'bg-badge-pink text-ink',
  violet: 'bg-badge-violet text-on-primary',
  emerald: 'bg-badge-emerald text-ink',
};

const AUTO_TONES: AvatarTone[] = ['accent', 'orange', 'emerald', 'violet', 'pink', 'neutral'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickTone(name: string): AvatarTone {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AUTO_TONES[hash % AUTO_TONES.length];
}

export function Avatar({ name, src, tone, size = 'md', className }: AvatarProps) {
  const resolvedTone = tone ?? pickTone(name);

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(
          'rounded-full object-cover shrink-0 border border-hairline',
          SIZE_CLASSES[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold select-none',
        SIZE_CLASSES[size],
        TONE_CLASSES[resolvedTone],
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
