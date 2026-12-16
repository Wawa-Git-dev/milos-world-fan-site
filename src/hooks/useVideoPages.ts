import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveVideo, VideoFilter, VideoPage } from '../../shared/types';
import { getJson } from '../lib/api';

const PAGE = 12;

interface State {
  items: LiveVideo[];
  total: number;
  hasMore: boolean;
  counts: VideoPage['counts'] | null;
  complete: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}

const initial: State = { items: [], total: 0, hasMore: false, counts: null, complete: false, loading: true, loadingMore: false, error: null };

// The first page of each category is kept in the browser, so a visit while our server
// is unreachable still shows the last real videos (clearly marked as not refreshed).
const cacheKey = (f: VideoFilter) => `milos-world:videos:${f}:v1`;
const readCache = (f: VideoFilter): VideoPage | null => {
  try {
    return JSON.parse(localStorage.getItem(cacheKey(f)) ?? 'null');
  } catch {
    return null;
  }
};
const writeCache = (f: VideoFilter, p: VideoPage) => {
  try {
    localStorage.setItem(cacheKey(f), JSON.stringify({ ...p, items: p.items.slice(0, PAGE) }));
  } catch {
    /* storage full or blocked */
  }
};

/**
 * Paginated library from /api/videos. `version` changes whenever the backend refreshes
 * uploads or statistics; the loaded pages are then re-fetched so numbers stay current.
 */
export function useVideoPages(filter: VideoFilter, query: string, version: string) {
  const [state, setState] = useState<State>(initial);
  const loaded = useRef(PAGE); // how many items the user has loaded
  const req = useRef(0);

  const fetchRange = useCallback(
    async (offset: number, limit: number, signal?: AbortSignal) =>
      getJson<VideoPage>(`/api/videos?filter=${filter}&offset=${offset}&limit=${limit}&q=${encodeURIComponent(query)}`, 10_000, signal),
    [filter, query],
  );

  // reset when filter or search changes
  useEffect(() => {
    loaded.current = PAGE;
    setState((s) => ({ ...s, loading: true, error: null }));
  }, [filter, query]);

  // (re)load everything currently shown: on filter/search change and on data refresh
  useEffect(() => {
    const id = ++req.current;
    const ctrl = new AbortController();
    (async () => {
      try {
        // the server caps a page at 48 items, so fetch large views in chunks
        const pages: VideoPage[] = [];
        for (let off = 0; off < loaded.current; off += 48) {
          pages.push(await fetchRange(off, Math.min(48, loaded.current - off), ctrl.signal));
          if (!pages[pages.length - 1].hasMore) break;
        }
        if (id !== req.current) return;
        const last = pages[pages.length - 1];
        if (!query) writeCache(filter, pages[0]);
        setState({
          items: pages.flatMap((p) => p.items),
          total: last.total,
          hasMore: last.hasMore,
          counts: last.counts,
          complete: last.complete,
          loading: false,
          loadingMore: false,
          error: null,
        });
      } catch (err) {
        if (id !== req.current || ctrl.signal.aborted) return;
        const message = (err as Error).message;
        // keep whatever was already on screen; with nothing shown yet, fall back to the browser copy
        setState((s) => {
          const cached = s.items.length === 0 && !query ? readCache(filter) : null;
          if (cached)
            return { items: cached.items, total: cached.total, hasMore: false, counts: cached.counts, complete: cached.complete, loading: false, loadingMore: false, error: message };
          return { ...s, loading: false, loadingMore: false, error: message };
        });
      }
    })();
    return () => ctrl.abort();
  }, [fetchRange, version, filter, query]);

  const loadMore = useCallback(async () => {
    const id = ++req.current;
    setState((s) => ({ ...s, loadingMore: true }));
    try {
      const p = await fetchRange(loaded.current, PAGE);
      if (id !== req.current) return;
      loaded.current += p.items.length;
      setState((s) => ({
        ...s,
        items: [...s.items, ...p.items.filter((v) => !s.items.some((x) => x.id === v.id))],
        total: p.total,
        hasMore: p.hasMore,
        counts: p.counts,
        complete: p.complete,
        loadingMore: false,
        error: null,
      }));
    } catch (err) {
      if (id !== req.current) return;
      setState((s) => ({ ...s, loadingMore: false, error: (err as Error).message }));
    }
  }, [fetchRange]);

  return { ...state, loadMore };
}
