// NerdTV catalog: movies, scheduled channels, live streams and music.
//
// The catalog lives in catalog/titles.json. At build time scripts/build-catalog.mjs checks every
// Internet Archive title against the Archive's metadata API, drops any whose file is gone, and
// publishes the result as catalog.json next to the app. The app loads that feed when it starts
// (or the feed named by VITE_CATALOG_URL), and falls back to the copy built into the app.
//
// Sources: Blender Foundation open movies (Creative Commons Attribution, credited on each title) and
// the NerdTV public-domain rights review (cleared-pending-counsel only; research, not legal clearance).
// Silent films always play muted, because archive uploads often add modern music.
import BUILT_IN from '../catalog/titles.json';

const asset = (p) => (/^https?:/.test(p) ? p : './' + p);

// Turns a catalog feed into the shapes the app uses.
export function readCatalog(feed) {
  const videos = feed.videos.map((v) => ({ ...v, id: 'v-' + v.id, kind: 'video', source: 'catalog', thumb: v.thumb && asset(v.thumb) }));
  const byId = new Map(videos.map((v) => [v.id, v]));
  const channels = feed.channels
    .map((c) => (c.type === 'sim' ? { ...c, items: c.items.map((id) => byId.get('v-' + id)).filter(Boolean) } : c))
    .filter((c) => c.type !== 'sim' || c.items.length);
  const tracks = feed.tracks.map((t) => ({ ...t, kind: 'audio', source: 'catalog' }));
  return { videos, channels, tracks, categories: feed.categories };
}

export const BUILT_IN_CATALOG = readCatalog(BUILT_IN);
export const CATALOG_URL = import.meta.env.VITE_CATALOG_URL || './catalog.json';

// Loads the published feed. Returns null if it can't be reached or looks wrong.
export async function loadCatalog() {
  try {
    const res = await fetch(CATALOG_URL, { cache: 'no-cache' });
    if (!res.ok) return null;
    const feed = await res.json();
    if (!Array.isArray(feed.videos) || !Array.isArray(feed.channels) || !Array.isArray(feed.tracks)) return null;
    return readCatalog(feed);
  } catch {
    return null;
  }
}

// Categories your uploads can be filed under.
export const uploadCategories = (cats) => ['Uploads', ...cats.filter((c) => c !== 'All' && c !== 'Uploads')];

// Where a scheduled channel is right now. Everyone shares the wall clock, so everyone sees the same thing.
export function schedule(channel, now = Date.now(), n = 4) {
  const items = channel.items || [];
  const total = items.reduce((s, i) => s + (i.duration || 0), 0);
  if (!items.length || !total) return null;
  const pos = (((now / 1000 + (channel.offset || 0)) % total) + total) % total;
  let start = 0;
  let i = 0;
  for (; i < items.length && !(pos < start + items[i].duration); i++) start += items[i].duration;
  i = Math.min(i, items.length - 1);
  const offset = pos - start;
  const item = items[i];
  const startMs = now - offset * 1000;
  const next = [];
  let t = startMs + item.duration * 1000;
  for (let k = 1; k <= n; k++) {
    const it = items[(i + k) % items.length];
    next.push({ item: it, startMs: t, endMs: t + it.duration * 1000 });
    t += it.duration * 1000;
  }
  return { item, offset, startMs, endMs: startMs + item.duration * 1000, next };
}
