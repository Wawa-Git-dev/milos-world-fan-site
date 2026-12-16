import { siDiscord, siSpotify, siTiktok, siYoutube } from 'simple-icons';
import type { SVGProps } from 'react';
import type { SocialId } from '../data/channel';

type P = SVGProps<SVGSVGElement> & { size?: number };

const brand = (path: string) =>
  function BrandIcon({ size = 24, ...p }: P) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" {...p}>
        <path d={path} />
      </svg>
    );
  };

/** Official brand marks from the simple-icons project. */
export const YouTubeIcon = brand(siYoutube.path);
export const TikTokIcon = brand(siTiktok.path);
export const SpotifyIcon = brand(siSpotify.path);
export const DiscordIcon = brand(siDiscord.path);

const line = (children: React.ReactNode) =>
  function LineIcon({ size = 20, ...p }: P) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...p}
      >
        {children}
      </svg>
    );
  };

export const BagIcon = line(
  <>
    <path d="M6 7h12l1 13H5L6 7Z" />
    <path d="M9 10V6a3 3 0 0 1 6 0v4" />
  </>,
);
export const PlayIcon = ({ size = 20, ...p }: P) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" {...p}>
    <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
  </svg>
);
export const ArrowUpRight = line(<path d="M7 17 17 7M8 7h9v9" />);
export const ArrowUp = line(<path d="M12 19V5M5 12l7-7 7 7" />);
export const CloseIcon = line(<path d="M18 6 6 18M6 6l12 12" />);
export const MenuIcon = line(<path d="M4 7h16M4 12h16M4 17h10" />);
export const LinkIcon = line(
  <>
    <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
    <path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5" />
  </>,
);
export const SearchIcon = line(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>,
);
export const SparkIcon = ({ size = 16, ...p }: P) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" {...p}>
    <path d="M12 2c.4 4.6 2.5 7.4 8 8-5.5.6-7.6 3.4-8 10-.4-6.6-2.5-9.4-8-10 5.5-.6 7.6-3.4 8-8Z" />
  </svg>
);
export const StarIcon = ({ size = 16, ...p }: P) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" {...p}>
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9 2.9-6Z" />
  </svg>
);
export const CheckIcon = line(<path d="m5 12 5 5L20 7" />);
export const MailIcon = line(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="m4 7 8 6 8-6" />
  </>,
);
export const CopyIcon = line(
  <>
    <rect x="9" y="9" width="11" height="11" rx="2.5" />
    <path d="M5 15V6a2 2 0 0 1 2-2h9" />
  </>,
);

export const socialIcon: Record<SocialId, (p: P) => React.ReactElement> = {
  youtube: YouTubeIcon,
  tiktok: TikTokIcon,
  spotify: SpotifyIcon,
  discord: DiscordIcon,
  merch: BagIcon,
};
