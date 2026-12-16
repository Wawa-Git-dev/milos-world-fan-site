import type { ReactNode } from 'react';
import { ago, useLiveData, useNow } from '../context/LiveDataContext';
import { useUI } from '../context/UIContext';
import { useInView } from '../hooks/useInView';
import { compact, cn, full, longDate } from '../lib/format';
import { PlayIcon } from './Icons';
import { AnimatedNumber, LiveBadge, StatusPill, useDatasetStatus } from './Live';
import { Reveal } from './Reveal';
import { Thumb } from './Thumb';

interface CardProps {
  label: string;
  value: number | null;
  format: (n: number) => string;
  suffix?: string;
  note: ReactNode;
  footer: ReactNode;
  start: boolean;
  delay: number;
  accent: string;
  span: string;
  big?: boolean;
  live?: boolean;
  loading?: boolean;
}

function Card({ children, delay, span, accent }: { children: ReactNode; delay: number; span: string; accent: string }) {
  return (
    <Reveal delay={delay} className={span}>
      <div
        className="spotlight glass group relative flex h-full flex-col overflow-hidden rounded-panel p-7 transition-transform duration-500 hover:-translate-y-1 sm:p-8"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
          e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
        }}
      >
        <span aria-hidden className="absolute -right-10 -top-10 size-36 rounded-full opacity-25 blur-3xl transition-opacity duration-500 group-hover:opacity-50" style={{ background: accent }} />
        {children}
      </div>
    </Reveal>
  );
}

function StatCard({ label, value, format, suffix, note, footer, start, delay, accent, span, big, live, loading }: CardProps) {
  return (
    <Card delay={delay} span={span} accent={accent}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-moon/65">{label}</p>
        {live && value !== null && <LiveBadge />}
      </div>
      <p
        className={cn(
          'mt-5 whitespace-nowrap font-display font-extrabold leading-none tracking-[-0.04em]',
          big ? 'text-[clamp(1.85rem,6.4vw,3.6rem)] sm:text-[clamp(2.4rem,5vw,4.2rem)]' : 'text-[clamp(2.6rem,4.4vw,3.9rem)]',
        )}
      >
        {loading ? (
          <span className="inline-block h-[0.8em] w-[4ch] animate-pulse rounded-xl bg-white/10 align-middle" />
        ) : (
          <AnimatedNumber value={value} format={format} start={start} className={value === null ? 'text-moon/30' : undefined} />
        )}
        {suffix && value !== null && <span className="ml-1 text-[0.45em] font-bold tracking-normal text-moon/60">{suffix}</span>}
      </p>
      <div className="mt-5 h-px w-full bg-gradient-to-r from-white/15 to-transparent" />
      <p className="mt-4 text-sm leading-relaxed text-moon/70">{note}</p>
      <p className="mt-auto pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-moon/50">{footer}</p>
    </Card>
  );
}

export function Stats() {
  const { snapshot, connection } = useLiveData();
  const { play } = useUI();
  const now = useNow();
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.2 });
  const keyless = snapshot ? !snapshot.status.apiKeyConfigured : false;
  const channelStatus = useDatasetStatus((s) => s.channel);
  const uploadsStatus = useDatasetStatus((s) => s.uploads);
  const statsStatus = useDatasetStatus((s) => s.stats);
  const headline = keyless ? uploadsStatus : channelStatus;

  const ch = snapshot?.channel ?? null;
  const latest = snapshot?.latest ?? null;
  const loading = !snapshot && connection === 'loading';
  const channelUpdated = snapshot?.status.channel.updatedAt;
  const statsUpdated = snapshot?.status.stats.updatedAt;
  const needsKey = 'Needs a YouTube Data API key on the server (see README).';
  const updated = (iso: string | null | undefined, needsApi = false) =>
    iso ? `Updated ${ago(iso, now)}` : needsApi && keyless ? 'Not available in keyless mode' : connection === 'error' ? 'Unavailable' : 'Waiting for data';

  return (
    <section id="stats" aria-labelledby="stats-title" className="relative py-24 sm:py-32">
      <div className="container-x">
        <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <Reveal>
              <span className="eyebrow">Live channel activity</span>
            </Reveal>
            <Reveal delay={80}>
              <h2 id="stats-title" className="h-section mt-5">
                A world <span className="text-gradient">this big.</span>
              </h2>
            </Reveal>
          </div>
          <Reveal delay={160} className="flex flex-col items-start gap-2 md:items-end">
            <StatusPill tone={headline.tone} label={headline.label} />
            <p className="max-w-xs text-xs text-moon/55 md:text-right">
              From YouTube, refreshed by our server every few minutes. YouTube rounds subscriber counts and may update them with a delay.
            </p>
          </Reveal>
        </div>

        <div ref={ref} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:gap-5">
          <StatCard
            label="Subscribers"
            value={ch?.subscribers ?? null}
            format={(n) => compact(n, 2)}
            live={channelStatus.tone === 'live'}
            loading={loading}
            note={ch?.subscribersHidden ? 'This channel hides its subscriber count.' : keyless ? needsKey : 'Public count, rounded by YouTube to 3 significant figures.'}
            footer={updated(channelUpdated, true)}
            start={inView}
            delay={0}
            accent="var(--color-yt)"
            span="lg:col-span-2"
          />
          <StatCard
            label="Total channel views"
            value={ch?.views ?? null}
            format={(n) => full(n)}
            live={channelStatus.tone === 'live'}
            loading={loading}
            note={ch?.views != null ? `${compact(ch.views, 2)} lifetime views across every video and Short.` : keyless ? needsKey : 'Waiting for YouTube.'}
            footer={updated(channelUpdated, true)}
            start={inView}
            delay={90}
            accent="var(--color-star)"
            span="sm:col-span-2 lg:col-span-4"
            big
          />
          <StatCard
            label="Uploaded videos"
            value={ch?.videoCount ?? null}
            format={(n) => full(n)}
            loading={loading}
            note={
              ch?.videoCount != null
                ? `Long-form videos and Shorts${ch.joinedAt ? `, since joining YouTube in ${new Date(ch.joinedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}` : ''}.`
                : keyless
                  ? needsKey
                  : 'Waiting for YouTube.'
            }
            footer={updated(channelUpdated, true)}
            start={inView}
            delay={180}
            accent="var(--color-lilac)"
            span="lg:col-span-2"
          />

          {/* latest upload */}
          <Card delay={270} span="lg:col-span-2" accent="var(--color-moon)">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-moon/65">Latest upload</p>
            {latest ? (
              <button type="button" onClick={() => play(latest)} className="group/l mt-5 flex items-center gap-4 text-left" aria-label={`Play ${latest.title}`}>
                <span className={cn('relative block shrink-0 overflow-hidden rounded-xl ring-1 ring-white/10', latest.kind === 'short' ? 'aspect-[9/16] w-14' : 'aspect-video w-28')}>
                  <Thumb video={latest} sizes="120px" className="size-full transition-transform duration-700 group-hover/l:scale-110" />
                  <span aria-hidden className="absolute inset-0 grid place-items-center bg-night-950/30 opacity-0 transition-opacity group-hover/l:opacity-100">
                    <PlayIcon size={16} />
                  </span>
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 font-display text-lg font-bold leading-snug transition-colors group-hover/l:text-star">{latest.title}</span>
                  <span className="mt-1 block text-sm text-moon/70">
                    {latest.kind === 'short' ? 'Short' : 'Video'} · {longDate(latest.publishedAt)}
                  </span>
                </span>
              </button>
            ) : (
              <span className="mt-5 block h-16 animate-pulse rounded-xl bg-white/[.06]" />
            )}
            <div className="mt-5 h-px w-full bg-gradient-to-r from-white/15 to-transparent" />
            <p className="mt-4 text-sm leading-relaxed text-moon/70">
              {snapshot?.uploadsLast7Days != null ? (
                <>
                  <span className="font-bold text-moon">{snapshot.uploadsLast7Days}</span> uploads in the last 7 days.
                </>
              ) : (
                'Detected automatically the moment YouTube publishes it.'
              )}
            </p>
            <p className="mt-auto pt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-moon/50">{updated(snapshot?.status.uploads.updatedAt)}</p>
          </Card>

          <StatCard
            label="Latest upload views"
            value={latest?.views ?? null}
            format={(n) => full(n)}
            live={statsStatus.tone === 'live'}
            loading={loading}
            note={
              latest
                ? latest.likes !== null
                  ? `${full(latest.likes)} likes so far.`
                  : keyless
                    ? 'Like counts need the YouTube Data API key.'
                    : 'Likes are hidden on this upload.'
                : 'Waiting for YouTube.'
            }
            footer={updated(statsUpdated)}
            start={inView}
            delay={360}
            accent="var(--color-yt)"
            span="sm:col-span-2 lg:col-span-2"
          />
        </div>
      </div>
    </section>
  );
}
