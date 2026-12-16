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

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
