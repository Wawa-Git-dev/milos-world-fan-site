import { CHANNEL, SOCIALS, businessEmail } from '../data/channel';
import { Avatar, StatusPill, useDatasetStatus } from './Live';
import { ArrowUpRight, MailIcon, socialIcon } from './Icons';

const EXPLORE = [
  { href: '#home', label: 'Home' },
  { href: '#videos', label: 'Videos' },
  { href: '#about', label: 'About' },
  { href: '#socials', label: 'Socials' },
  { href: '#community', label: 'Community' },
];

export function Footer() {
  const year = new Date().getFullYear();
  const uploads = useDatasetStatus((s) => s.uploads);
  return (
    <footer className="relative mt-10 overflow-hidden border-t border-white/[.07] bg-night-950/80 backdrop-blur-xl">
      <div className="container-x py-16 sm:py-20">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <a href="#home" className="inline-flex items-center gap-3">
              <span className="block size-12 overflow-hidden rounded-full bg-white sketch">
                <Avatar size={128} />
              </span>
              <span className="font-display text-2xl font-extrabold tracking-tight">
                MILO’S <span className="text-star">WORLD</span>
              </span>
            </a>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-moon/70">
              An unofficial, fan-made concept showing what a creator website for {CHANNEL.handle} could look like.
            </p>
            <p className="mt-4 font-hand text-xl text-star/80">{CHANNEL.tagline}</p>
          </div>

          <nav aria-label="Explore">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.22em] text-moon/55">Explore</h2>
            <ul className="mt-5 space-y-3">
              {EXPLORE.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="group inline-flex items-center font-semibold text-moon/75 transition-colors hover:text-moon">
                    <span className="h-px w-0 bg-star transition-all duration-300 group-hover:mr-2 group-hover:w-4" />
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Connect">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.22em] text-moon/55">Connect</h2>
            <ul className="mt-5 space-y-3">
              {SOCIALS.map((s) => {
                const Icon = socialIcon[s.id];
                return (
                  <li key={s.id}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-3 font-semibold text-moon/75 transition-colors hover:text-moon">
                      <span className="grid size-8 place-items-center rounded-full bg-white/[.06] transition-colors group-hover:text-night-950" style={{ ['--c' as string]: `#${s.color}` }}>
                        <Icon size={15} className="transition-colors group-hover:text-[var(--c)]" />
                      </span>
                      {s.platform}
                      <ArrowUpRight size={14} className="opacity-0 transition-opacity group-hover:opacity-60" />
                    </a>
                  </li>
                );
              })}
              <li>
                <a href={`mailto:${businessEmail()}?subject=${encodeURIComponent('Business inquiry for Milo')}`} className="group inline-flex items-center gap-3 font-semibold text-moon/75 transition-colors hover:text-moon">
                  <span className="grid size-8 place-items-center rounded-full bg-white/[.06]">
                    <MailIcon size={15} className="transition-colors group-hover:text-star" />
                  </span>
                  Business email
                </a>
                <a href="#business" className="ml-11 mt-1 block text-xs text-moon/50 transition-colors hover:text-star">
                  Inquiry options and copy
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/[.07] pt-8 text-xs leading-relaxed text-moon/55 md:flex-row md:items-start md:justify-between">
          <p className="max-w-3xl">
            © {year} Milo’s World concept. Unofficial and fan-made: this site is not operated by, affiliated with or endorsed by
            Milo ({CHANNEL.handle}). The channel name, profile picture, banner artwork, thumbnails and videos belong to their
            respective owners and are shown for demonstration only. YouTube is a trademark of Google LLC. TikTok and Spotify are
            trademarks of their respective owners.
          </p>
          <div className="shrink-0">
            <StatusPill tone={uploads.tone} label={uploads.label} />
            <p className="mt-2 md:text-right">Channel data from YouTube, refreshed automatically.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
