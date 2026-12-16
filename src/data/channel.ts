/**
 * Static, verified facts about the channel: links and identity only.
 * All statistics and videos are fetched live by the backend (server/) from YouTube.
 * Nothing here is a number that could go stale.
 */

export type { LiveVideo as Video, VideoKind } from '../../shared/types';
import type { LiveVideo } from '../../shared/types';

export const CHANNEL = {
  name: 'Milo',
  handle: '@Milosworldus',
  channelId: 'UCtQ_9aZaGvAaCeeVXLh2qnQ',
  url: 'https://www.youtube.com/@Milosworldus',
  subscribeUrl: 'https://www.youtube.com/@Milosworldus?sub_confirmation=1',
  videosUrl: 'https://www.youtube.com/@Milosworldus/videos',
  shortsUrl: 'https://www.youtube.com/@Milosworldus/shorts',
  communityUrl: 'https://www.youtube.com/@Milosworldus/posts',
  tagline: 'Be kind to one another : )',
} as const;

/**
 * Listed as "Business Email" in the Links section of Milo's YouTube About panel.
 * Kept in two parts and joined at runtime so the plain address isn't sitting in the page for scrapers.
 */
const BIZ = ['emiliopadron072', 'gmail.com'] as const;
export const businessEmail = () => `${BIZ[0]}@${BIZ[1]}`;

export type SocialId = 'youtube' | 'tiktok' | 'spotify' | 'discord' | 'merch';

export interface Social {
  id: SocialId;
  platform: string;
  label: string;
  handle: string;
  url: string;
  blurb: string;
  cta: string;
  /** brand accent (hex, no #) */
  color: string;
}

/**
 * Accounts listed in the "Links" section of Milo's own YouTube About panel, plus the
 * "Milo's World" community Discord (a permanent invite, not linked from YouTube).
 * No Instagram or Facebook account is linked from the channel, so none are shown.
 */
export const SOCIALS: Social[] = [
  {
    id: 'youtube',
    platform: 'YouTube',
    label: 'Main channel',
    handle: '@Milosworldus',
    url: CHANNEL.url,
    blurb: 'Rankings, backstories and the funniest moments on the internet. New uploads almost every day.',
    cta: 'Visit channel',
    color: 'FF0033',
  },
  {
    id: 'tiktok',
    platform: 'TikTok',
    label: 'Linked on YouTube',
    handle: '@miloanalyzes',
    url: 'https://www.tiktok.com/@miloanalyzes',
    blurb: 'Quick-fire analysis and short-form chaos, linked straight from the channel.',
    cta: 'Visit TikTok',
    color: '25F4EE',
  },
  {
    id: 'spotify',
    platform: 'Spotify',
    label: 'Podcast',
    handle: 'MiloRanks',
    url: 'https://open.spotify.com/show/033du6spVVjqb4vFHgCTHO',
    blurb: 'The MiloRanks show on Spotify, for when you want the rankings in your ears.',
    cta: 'Listen now',
    color: '1ED760',
  },
  {
    id: 'discord',
    platform: 'Discord',
    label: 'Community',
    handle: 'Milo’s World',
    url: 'https://discord.gg/4JUJs9q365',
    blurb: 'The Milo’s World server: a place to hang out and talk about Milo, his videos and everything else.',
    cta: 'Join server',
    color: '5865F2',
  },
  {
    id: 'merch',
    platform: 'Milo Merch',
    label: 'Official store',
    handle: 'milosworld.us',
    url: 'https://www.milosworld.us/',
    blurb: 'The official merch store linked from the channel, plushies and hoodies included.',
    cta: 'Visit store',
    color: 'B9C6FF',
  },
];

export const thumb = (id: string, size: 'maxres' | 'hq' | 'sd' | 'mq' = 'maxres') => `https://i.ytimg.com/vi/${id}/${size}default.jpg`;

export const shortThumb = (id: string) => `https://i.ytimg.com/vi/${id}/oar2.jpg`;

export const watchUrl = (v: Pick<LiveVideo, 'id' | 'kind'>) =>
  v.kind === 'short' ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`;

/** Bundled copies of the real channel profile picture, used if /api/avatar is unreachable. */
export const AVATAR_FALLBACK: Record<number, string> = {
  128: '/assets/milo-avatar-128.jpg',
  256: '/assets/milo-avatar-256.jpg',
  480: '/assets/milo-avatar-480.jpg',
  900: '/assets/milo-avatar.jpg',
};