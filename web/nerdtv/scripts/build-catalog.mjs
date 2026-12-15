// Publishes the NerdTV catalog feed (public/catalog.json) from catalog/titles.json.
//
// For every title hosted on the Internet Archive it asks the Archive's metadata API whether the
// item and file still exist, and fills in the length if the catalog has none. Titles whose file
// is gone are left out of the feed (and listed in the log) so nobody sees a dead link. If the
// Archive can't be reached at all, the catalog is published as it is.
//
// Usage: node scripts/build-catalog.mjs   (runs automatically before `npm run build`)
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const feed = JSON.parse(await readFile(new URL('catalog/titles.json', root), 'utf8'));

const seconds = (len) => {
  if (len == null) return 0;
  if (/^\d+(\.\d+)?$/.test(String(len))) return Number(len);
  return String(len).split(':').reduce((s, p) => s * 60 + Number(p), 0);
};

async function check(v) {
  if (!v.ia) return { ok: true };
  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(v.ia)}`, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const meta = await res.json();
  if (!meta.files) return { ok: false, why: 'item not found' };
  if (meta.is_dark) return { ok: false, why: 'item taken down' };
  const file = meta.files.find((f) => f.name === v.iaFile);
  if (!file) return { ok: false, why: 'file not found: ' + v.iaFile };
  return { ok: true, length: seconds(file.length) };
}

let reachable = true;
const kept = [];
const dropped = [];
for (const v of feed.videos) {
  if (!reachable) {
    kept.push(v);
    continue;
  }
  try {
    const r = await check(v);
    if (r.ok) {
      if (!v.duration && r.length) v.duration = Math.round(r.length);
      kept.push(v);
    } else dropped.push(`${v.id} (${r.why})`);
  } catch (e) {
    console.warn(`Archive not reachable (${e.message}); publishing the catalog without checks.`);
    reachable = false;
    kept.push(v);
  }
}

const out = { ...feed, videos: kept.filter((v) => v.duration > 0), checked: reachable ? new Date().toISOString() : null };
await writeFile(new URL('public/catalog.json', root), JSON.stringify(out));
console.log(`catalog.json: ${out.videos.length} titles, ${out.channels.length} channels${reachable ? ', checked against the Internet Archive' : ''}.`);
if (dropped.length) console.log('Left out (gone from the Archive):\n  ' + dropped.join('\n  '));
