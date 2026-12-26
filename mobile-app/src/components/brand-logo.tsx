import { cn } from '@/lib/utils';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  className,
}: BrandLogoProps) {
  const boxSize = size === 'sm' ? 'size-8 rounded-lg' : size === 'lg' ? 'size-12 rounded-2xl' : 'size-10 rounded-xl';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'shrink-0 bg-white border border-border/80 shadow-xs flex items-center justify-center p-1 overflow-hidden',
          boxSize
        )}
      >
        <img
          src="./logo-mark.webp"
          alt="PayTrail"
          className="w-full h-full object-contain"
        />
      </div>
      {showWordmark && (
        <span className={cn('font-display font-black tracking-tight text-foreground', textSize)}>
          PayTrail
        </span>
      )}
    </div>
  );
}
