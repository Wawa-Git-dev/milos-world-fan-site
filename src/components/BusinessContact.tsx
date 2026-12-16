import { useEffect, useRef, useState } from 'react';
import { businessEmail } from '../data/channel';
import { useUI } from '../context/UIContext';
import { prefersReducedMotion, useInView } from '../hooks/useInView';
import { cn } from '../lib/format';
import { ArrowUpRight, CheckIcon, CopyIcon, MailIcon } from './Icons';
import { Reveal } from './Reveal';

const TOPICS = [
  { id: 'sponsorship', label: 'Sponsorship', subject: 'Sponsorship inquiry', hint: 'Brand integrations and sponsored segments.' },
  { id: 'collab', label: 'Collab', subject: 'Collaboration idea', hint: 'Video ideas with another creator.' },
  { id: 'press', label: 'Press', subject: 'Press / interview request', hint: 'Interviews, features and media.' },
  { id: 'other', label: 'Something else', subject: 'Business inquiry', hint: 'Anything else business-related.' },
] as const;

const GLYPHS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const SCRAMBLE_MS = 900;

/** Letters settle one by one from random glyphs, the first time the address scrolls into view. */
function useScramble(text: string, run: boolean) {
  const [out, setOut] = useState(text.replace(/[^@.]/g, '·'));
  useEffect(() => {
    if (!run) return;
    if (prefersReducedMotion()) {
      setOut(text);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      // time-based, so it always lands in ~0.9s even when the browser throttles frames
      const settled = Math.floor(Math.min(1, (t - t0) / SCRAMBLE_MS) * text.length);
      if (settled >= text.length) return setOut(text);
      setOut(
        [...text]
          .map((ch, i) => (i < settled || ch === '@' || ch === '.' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
          .join(''),
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // safety net: never leave a half-scrambled address on screen
    const done = window.setTimeout(() => setOut(text), SCRAMBLE_MS + 400);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(done);
    };
  }, [run, text]);
  return out;
}

export function BusinessContact() {
  const { toast } = useUI();
  const email = businessEmail();
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef(0);
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.35 });
  const shown = useScramble(email, inView);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const mailto = `mailto:${email}?subject=${encodeURIComponent(`${topic.subject} for Milo`)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 2200);
      toast({ title: 'Business email copied', body: email, tone: 'success' });
    } catch {
      toast({ title: 'Couldn’t copy automatically', body: email });
    }
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = panel.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  return (
    <Reveal delay={120} className="mt-5">
      <div
        id="business"
        ref={panel}
        onPointerMove={onMove}
        className="group/biz glass spotlight is-interactive relative overflow-clip rounded-shell p-6 sm:p-10 lg:p-12"
      >
        <span aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-star/20 blur-3xl transition-transform duration-1000 group-hover/biz:translate-x-10" />
        <span aria-hidden className="pointer-events-none absolute -bottom-28 -right-20 size-80 rounded-full bg-lilac/25 blur-3xl transition-transform duration-1000 group-hover/biz:-translate-x-10" />

        <div className="relative grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-center">
          {/* left: pitch + topic picker */}
          <div>
            <div className="flex items-center gap-4">
              <Envelope open={inView} />
              <div>
                <span className="eyebrow">Business inquiries</span>
              </div>
            </div>
            <h3 className="mt-6 font-display text-[clamp(2rem,4.4vw,3.4rem)] font-extrabold uppercase leading-[0.95] tracking-[-0.03em]">
              Work with <span className="text-gradient">Milo.</span>
            </h3>
            <p className="mt-4 max-w-md text-[16px] leading-relaxed text-moon/65">
              For brands, creators and press. This is the business email Milo lists on his YouTube channel, so your message
              goes straight to him, not to this fan site.
            </p>

            <fieldset className="mt-7">
              <legend className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-moon/55">What’s it about?</legend>
              <div role="radiogroup" aria-label="Inquiry topic" className="mt-3 flex flex-wrap gap-2">
                {TOPICS.map((t) => {
                  const on = t.id === topic.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setTopic(t)}
                      className={cn(
                        'rounded-full border px-4 py-2 text-sm font-bold transition-all duration-300 active:scale-95',
                        on
                          ? 'border-star bg-star text-night-950 shadow-[0_10px_30px_-10px_rgb(127_227_236/.8)]'
                          : 'border-white/15 bg-white/[.04] text-moon/75 hover:border-star/50 hover:text-moon',
                      )}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <p key={topic.id} className="mt-3 animate-[pop-in_.35s_ease] text-sm text-moon/55">
                {topic.hint}
              </p>
            </fieldset>
          </div>

          {/* right: the address card */}
          <div ref={ref} className="relative rounded-panel border border-white/10 bg-night-950/60 p-5 sm:p-7">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-moon/55">Business email</p>
            <button
              type="button"
              onClick={copy}
              className="group/addr mt-3 block w-full text-left"
              aria-label={`Copy business email ${email}`}
              title="Click to copy"
            >
              <span className="block break-all font-display text-[clamp(1rem,4.4vw,2.1rem)] lg:text-[clamp(1.25rem,2.2vw,2.1rem)] font-extrabold tracking-tight text-moon transition-colors group-hover/addr:text-star">
                <span aria-hidden>{shown}</span>
              </span>
              <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-moon/50 transition-colors group-hover/addr:text-moon/75">
                {copied ? <CheckIcon size={13} className="text-star" /> : <CopyIcon size={13} />}
                {copied ? 'Copied to clipboard' : 'Click the address to copy it'}
              </span>
            </button>

            <div className="mt-5 rounded-2xl border border-white/[.07] bg-white/[.03] px-4 py-3 text-sm">
              <span className="text-moon/50">Subject · </span>
              <span key={topic.id} className="inline-block animate-[pop-in_.35s_ease] font-semibold text-moon/85">
                {topic.subject} for Milo
              </span>
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <a href={mailto} className="btn-moon flex-1">
                <MailIcon size={18} /> Write an email <ArrowUpRight size={15} />
              </a>
              <button type="button" onClick={copy} className="btn-ghost" aria-live="polite">
                {copied ? (
                  <>
                    <CheckIcon size={17} className="text-star" /> Copied
                  </>
                ) : (
                  <>
                    <CopyIcon size={17} /> Copy email
                  </>
                )}
              </button>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-moon/50">
              “Write an email” opens your own mail app with the subject filled in. Nothing is sent from this site.
            </p>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

/** Line-art envelope whose flap lifts and a letter peeks out once the card is in view (and on hover). */
function Envelope({ open }: { open: boolean }) {
  return (
    <span className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-star text-night-950 shadow-[0_16px_40px_-12px_rgb(127_227_236/.9)] transition-transform duration-500 group-hover/biz:-rotate-6 group-hover/biz:scale-105">
      <svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect
          x="13"
          y="14"
          width="22"
          height="16"
          rx="2"
          fill="#fff"
          className={cn('transition-transform duration-700 ease-out group-hover/biz:-translate-y-2', open ? '-translate-y-1' : 'translate-y-3')}
        />
        <rect x="8" y="18" width="32" height="22" rx="3.5" fill="var(--color-star)" />
        <path d="m8.8 38.5 11.6-9.2M39.2 38.5l-11.6-9.2" />
        <path
          d="M8.5 20 24 31l15.5-11"
          style={{ transformOrigin: '24px 19px', transformBox: 'view-box' }}
          className={cn('transition-transform duration-700 ease-out', open ? '[transform:scaleY(-1)]' : '')}
        />
      </svg>
    </span>
  );
}
