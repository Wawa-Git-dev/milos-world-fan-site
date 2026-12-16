import { useUI } from '../context/UIContext';
import { CheckIcon, CloseIcon, SparkIcon } from './Icons';

export function Toasts() {
  const { toasts, dismiss } = useUI();
  return (
    <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-4 sm:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className="glass pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl bg-night-800/90 p-4 pr-3 animate-[pop-in_.4s_cubic-bezier(.2,.7,.2,1)_forwards]"
        >
          <span className={`grid size-8 shrink-0 place-items-center rounded-full ${t.tone === 'success' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-star/15 text-star'}`}>
            {t.tone === 'success' ? <CheckIcon size={16} /> : <SparkIcon size={14} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold">{t.title}</p>
            {t.body && <p className="mt-0.5 break-words text-[13px] text-moon/60">{t.body}</p>}
          </div>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="grid size-7 shrink-0 place-items-center rounded-full text-moon/65 hover:bg-white/10 hover:text-moon">
            <CloseIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
