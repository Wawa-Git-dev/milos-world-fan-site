/** YouTube-style compact numbers: 78K, 685K, 1.4M, 2.18B. */
export const compact = (n: number, digits = 1) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: n < 1_000_000 ? 0 : digits }).format(n);

export const full = (n: number) => new Intl.NumberFormat('en-US').format(Math.round(n));

export const duration = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = String(s % 60).padStart(2, '0');
  return `${m}:${sec}`;
};

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Los_Angeles' });

/** Relative to a fixed reference date, so labels never drift as the snapshot ages. */
export const relativeTo = (iso: string, refIso: string) => {
  // measured from midday on the snapshot date, floored like YouTube's own labels
  const days = Math.max(0, Math.floor((Date.parse(refIso + 'T12:00:00-08:00') - Date.parse(iso)) / 86_400_000));
  if (days === 0) return 'today';
  if (days === 1) return '1 day ago';
  if (days < 7) return `${days} days ago`;
  const w = Math.floor(days / 7);
  if (days < 30) return `${w} week${w > 1 ? 's' : ''} ago`;
  const mo = Math.round(days / 30);
  return `${mo} month${mo > 1 ? 's' : ''} ago`;
};

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
