/**
 * Types shared by the Node backend (server/) and the React frontend (src/).
 * Every number in these shapes comes from YouTube. `null` means "YouTube did not
 * give us this value" and the UI shows it as unavailable, never as a made-up number.
 */

export type VideoKind = 'video' | 'short';

export interface LiveVideo {
  id: string;
  title: string;
  kind: VideoKind;
  /** ISO 8601 */
  publishedAt: string;
  views: number | null;
  /** null when likes are hidden or the source (RSS) doesn't provide them */
  likes: number | null;
  durationSec: number | null;
  /** best thumbnail URL YouTube reported, if any */
  thumbnail: string | null;
  url: string;
  /** when this video's statistics were last refreshed (ISO) */
  statsAt: string | null;
}

export interface ChannelInfo {
  id: string;
  title: string;
  handle: string | null;
  /** YouTube rounds this to 3 significant figures in public data */
  subscribers: number | null;
  subscribersHidden: boolean;
  views: number | null;
  videoCount: number | null;
  joinedAt: string | null;
  avatarUrl: string | null;
}

export type DataSource = 'youtube-api' | 'rss';

export interface DatasetState {
  /** last successful refresh (ISO) */
  updatedAt: string | null;
  lastAttemptAt: string | null;
  /** human-readable, never contains secrets */
  error: string | null;
  source: DataSource | null;
  nextRefreshAt: string | null;
  intervalSec: number;
}

export interface DataStatus {
  mode: 'api' | 'rss';
  apiKeyConfigured: boolean;
  channel: DatasetState;
  uploads: DatasetState;
  stats: DatasetState;
  library: DatasetState & { total: number; complete: boolean };
  shortsDetection: 'youtube-playlist' | 'duration-heuristic' | null;
  serverTime: string;
}

export interface Snapshot {
  channel: ChannelInfo | null;
  /** newest upload of any kind */
  latest: LiveVideo | null;
  latestVideo: LiveVideo | null;
  latestShort: LiveVideo | null;
  /** titles of the most viewed known uploads, for the hero ticker */
  tickerTitles: string[];
  /** null when we can't be sure we've seen every upload in the window */
  uploadsLast7Days: number | null;
  status: DataStatus;
}

export type VideoFilter = 'latest' | 'popular' | 'shorts' | 'videos';

export interface VideoPage {
  filter: VideoFilter;
  items: LiveVideo[];
  offset: number;
  limit: number;
  total: number;
  hasMore: boolean;
  counts: Record<VideoFilter, number>;
  /** false when the server only knows recent uploads (e.g. RSS-only mode) */
  complete: boolean;
  status: DataStatus;
}
