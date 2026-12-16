import type { ElementType, ReactNode, CSSProperties } from 'react';
import { useInView } from '../hooks/useInView';
import { cn } from '../lib/format';

interface Props {
  children: ReactNode;
  as?: ElementType;
  delay?: number;
  className?: string;
}

/** Fades and lifts its children in the first time they scroll into view. */
export function Reveal({ children, as: Tag = 'div', delay = 0, className }: Props) {
  const { ref, inView } = useInView<HTMLElement>({ threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
  return (
    <Tag ref={ref} className={cn('reveal', inView && 'is-in', className)} style={{ '--d': `${delay}ms` } as CSSProperties}>
      {children}
    </Tag>
  );
}

/** Shared section header. */
export function SectionHeader({
  eyebrow,
  title,
  lede,
  align = 'left',
  action,
}: {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  align?: 'left' | 'center';
  action?: ReactNode;
}) {
  return (
    <div className={cn('mb-12 flex flex-col gap-6 md:mb-16', align === 'center' ? 'items-center text-center' : 'md:flex-row md:items-end md:justify-between')}>
      <div className={cn('max-w-3xl', align === 'center' && 'mx-auto')}>
        <Reveal>
          <span className="eyebrow">{eyebrow}</span>
        </Reveal>
        <Reveal delay={80}>
          <h2 className="h-section mt-5">{title}</h2>
        </Reveal>
        {lede && (
          <Reveal delay={160}>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-moon/65">{lede}</p>
          </Reveal>
        )}
      </div>
      {action && <Reveal delay={200}>{action}</Reveal>}
    </div>
  );
}
