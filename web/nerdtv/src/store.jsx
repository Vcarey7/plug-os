// App-wide state: your uploads (kept in this browser's IndexedDB), saved lists in localStorage,
// toasts, the channel list and the music player that keeps playing while you browse.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { get, set, del } from 'idb-keyval';
import { BUILT_IN_CATALOG, loadCatalog } from './data.js';
import { uid } from './lib/format.js';

const Store = createContext(null);
export const useStore = () => useContext(Store);

const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

function useSaved(key, fallback) {
  const [value, setValue] = useState(() => load(key, fallback));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}

// Reads a file's length and, for video, grabs a thumbnail about 10% in.
function probe(file, kind) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    el.muted = true;
    let done = false;
    const finish = (r) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve(r);
    };
    el.onloadedmetadata = () => {
      const d = isFinite(el.duration) ? el.duration : 0;
      if (kind === 'audio') return finish({ duration: d });
      el.currentTime = Math.min(d * 0.1, 10);
    };
    el.onseeked = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 480;
        c.height = Math.round((480 * (el.videoHeight || 9)) / (el.videoWidth || 16));
        c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
        finish({ duration: el.duration, thumb: c.toDataURL('image/jpeg', 0.7) });
      } catch {
        finish({ duration: el.duration });
      }
    };
    el.onerror = () => finish({ duration: 0 });
    setTimeout(() => finish({ duration: 0 }), 15000);
    el.src = url;
  });
}

const srtToVtt = (text) => {
  const t = text.replace(/\r+/g, '').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return t.startsWith('WEBVTT') ? t : 'WEBVTT\n\n' + t;
};

// Turns a stored file into a playable URL (cached for the session).
const blobUrls = new Map();
export async function blobUrl(key) {
  if (blobUrls.has(key)) return blobUrls.get(key);
  const blob = await get(key);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  blobUrls.set(key, url);
  return url;
}

const AUDIO_EXT = /\.(mp3|m4a|wav|flac|aac|opus)$/i;
const MEDIA_EXT = /\.(mp4|webm|mkv|mov|m4v|ogv|mp3|m4a|wav|ogg|flac|aac|opus)$/i;

export function StoreProvider({ children }) {
  // ---- Uploads ----
  const [uploads, setUploads] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    get('uploads')
      .then((u) => {
        setUploads(u || []);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, []);
  useEffect(() => {
    if (ready) set('uploads', uploads).catch(() => {});
  }, [uploads, ready]);

  const [toast, setToast] = useState(null);
  const notify = useCallback((msg) => {
    setToast({ msg, id: uid() });
    setTimeout(() => setToast((t) => (t && t.msg === msg ? null : t)), 3500);
  }, []);

  async function attachSub(item, file) {
    const text = await file.text();
    const vtt = /\.srt$/i.test(file.name) ? srtToVtt(text) : text;
    const key = `sub:${item.id}:${item.subs.length}:${uid()}`;
    await set(key, new Blob([vtt], { type: 'text/vtt' }));
    item.subs = [...item.subs, { label: file.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Subtitles', key }];
  }

  const [busy, setBusy] = useState(0);
  const addFiles = useCallback(
    async (fileList) => {
      const files = [...fileList];
      const subs = files.filter((f) => /\.(vtt|srt)$/i.test(f.name));
      const media = files.filter((f) => /^(video|audio)\//.test(f.type) || MEDIA_EXT.test(f.name));
      if (!media.length && !subs.length) {
        notify('Drop video, audio, or subtitle files (.vtt/.srt).');
        return;
      }
      setBusy((b) => b + media.length);
      const added = [];
      for (const f of media) {
        const kind = f.type.startsWith('audio/') || AUDIO_EXT.test(f.name) ? 'audio' : 'video';
        const id = (kind === 'video' ? 'u-v-' : 'u-a-') + uid();
        const meta = await probe(f, kind);
        try {
          await set('blob:' + id, f);
        } catch {
          notify(`Couldn't store "${f.name}" — browser storage is full.`);
          setBusy((b) => b - 1);
          continue;
        }
        const base = f.name.replace(/\.[^.]+$/, '');
        added.push({
          id, kind, source: 'upload', title: base.replace(/[._]+/g, ' ').trim(), category: 'Uploads',
          desc: 'Uploaded by you', duration: meta.duration || 0, thumb: meta.thumb || null, blobKey: 'blob:' + id,
          artist: kind === 'audio' ? 'You' : undefined, album: kind === 'audio' ? 'Uploads' : undefined,
          size: f.size, added: Date.now(), baseName: base.toLowerCase(), subs: [],
        });
        setBusy((b) => b - 1);
      }
      // Subtitles dropped with a video go to the video with the matching name.
      for (const f of subs) {
        const name = f.name.replace(/\.[^.]+$/, '').toLowerCase();
        const vids = added.filter((a) => a.kind === 'video');
        const target = vids.find((a) => name === a.baseName || name.startsWith(a.baseName)) || (vids.length === 1 ? vids[0] : null);
        if (target) await attachSub(target, f);
      }
      if (added.length) {
        setUploads((u) => [...added, ...u]);
        notify(`Added ${added.length} ${added.length === 1 ? 'item' : 'items'} to your library.`);
      }
    },
    [notify],
  );

  const addSubtitle = useCallback(
    async (id, file) => {
      const item = uploads.find((u) => u.id === id);
      if (!item) return;
      const copy = { ...item, subs: [...item.subs] };
      await attachSub(copy, file);
      setUploads((u) => u.map((x) => (x.id === id ? copy : x)));
      notify('Subtitles added.');
    },
    [uploads, notify],
  );

  const updateUpload = useCallback((id, patch) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, ...patch } : x))), []);

  const removeUpload = useCallback(
    async (id) => {
      const item = uploads.find((u) => u.id === id);
      if (!item) return;
      await del(item.blobKey).catch(() => {});
      for (const s of item.subs || []) await del(s.key).catch(() => {});
      setUploads((u) => u.filter((x) => x.id !== id));
    },
    [uploads],
  );

  // ---- Catalog: the built-in copy first, then the published feed when it arrives ----
  const [catalog, setCatalog] = useState(BUILT_IN_CATALOG);
  useEffect(() => {
    loadCatalog().then((c) => c && setCatalog(c));
  }, []);
  const videos = useMemo(() => [...catalog.videos, ...uploads.filter((u) => u.kind === 'video')], [catalog, uploads]);
  const tracks = useMemo(() => [...catalog.tracks, ...uploads.filter((u) => u.kind === 'audio')], [catalog, uploads]);
  const findMedia = useCallback((id) => videos.find((v) => v.id === id) || tracks.find((t) => t.id === id), [videos, tracks]);

  // ---- Saved lists ----
  const [progress, setProgressMap] = useSaved('ntv.progress', {});
  const [watchlist, setWatchlist] = useSaved('ntv.watchlist', []);
  const [favChannels, setFavChannels] = useSaved('ntv.favch', []);
  const [customChannels, setCustomChannels] = useSaved('ntv.customch', []);
  const [liked, setLiked] = useSaved('ntv.liked', []);
  const [playlists, setPlaylists] = useSaved('ntv.playlists', []);
  const [prefs, setPrefs] = useSaved('ntv.prefs', { rate: 1, volume: 1, muted: false });

  const setProgress = useCallback((id, t, d) => setProgressMap((p) => ({ ...p, [id]: { t, d, u: Date.now() } })), [setProgressMap]);
  const clearProgress = useCallback(
    (id) =>
      setProgressMap((p) => {
        const n = { ...p };
        delete n[id];
        return n;
      }),
    [setProgressMap],
  );
  const toggleIn = (setter, front) => (id) => setter((l) => (l.includes(id) ? l.filter((x) => x !== id) : front ? [id, ...l] : [...l, id]));
  const toggleList = useCallback(toggleIn(setWatchlist, true), [setWatchlist]);
  const toggleFavChannel = useCallback(toggleIn(setFavChannels, false), [setFavChannels]);
  const toggleLike = useCallback(toggleIn(setLiked, true), [setLiked]);

  const addCustomChannels = useCallback(
    (list) =>
      setCustomChannels((c) => {
        const have = new Set(c.map((x) => x.src));
        return [...c, ...list.filter((x) => !have.has(x.src))];
      }),
    [setCustomChannels],
  );
  const removeCustomChannel = useCallback((id) => setCustomChannels((c) => c.filter((x) => x.id !== id)), [setCustomChannels]);

  const createPlaylist = useCallback(
    (name) => {
      const id = 'pl-' + uid();
      setPlaylists((p) => [...p, { id, name: name.trim() || 'New playlist', items: [] }]);
      return id;
    },
    [setPlaylists],
  );
  const addToPlaylist = useCallback(
    (pid, id) => setPlaylists((p) => p.map((l) => (l.id === pid && !l.items.includes(id) ? { ...l, items: [...l.items, id] } : l))),
    [setPlaylists],
  );
  const removeFromPlaylist = useCallback(
    (pid, id) => setPlaylists((p) => p.map((l) => (l.id === pid ? { ...l, items: l.items.filter((x) => x !== id) } : l))),
    [setPlaylists],
  );
  const deletePlaylist = useCallback((pid) => setPlaylists((p) => p.filter((l) => l.id !== pid)), [setPlaylists]);

  // Your uploads become channel 9, and imported M3U channels start at 20.
  const channels = useMemo(() => {
    const list = [...catalog.channels];
    const mine = uploads.filter((u) => u.kind === 'video' && u.duration > 5);
    if (mine.length)
      list.push({ id: 'c-mine', num: 9, name: 'My Uploads TV', type: 'sim', color: '#ff7ad9', tag: 'Yours', offset: 0, items: mine });
    customChannels.forEach((c, i) =>
      list.push({ ...c, num: 20 + i, type: 'hls', color: '#7fd1ff', tag: c.group || 'Imported', custom: true }),
    );
    return list;
  }, [catalog, uploads, customChannels]);

  // ---- Music player ----
  const audio = useRef(null);
  const [queue, setQueue] = useState([]);
  const [qi, setQi] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off');
  const [sleepAt, setSleepAt] = useState(null);
  const current = queue[qi] ? findMedia(queue[qi]) : null;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const pauseVideos = () => document.querySelectorAll('video').forEach((v) => v.pause());

  const load = useCallback(
    async (item) => {
      const el = audio.current;
      if (!el || !item) return;
      const src = item.src || (await blobUrl(item.blobKey));
      if (!src) {
        notify('That file is missing from storage.');
        return;
      }
      el.src = src;
      el.volume = prefsRef.current.muted ? 0 : prefsRef.current.volume;
      try {
        await el.play();
      } catch {}
    },
    [notify],
  );

  const playQueue = useCallback(
    (ids, start = 0) => {
      pauseVideos();
      setQueue(ids);
      setQi(start);
      load(findMedia(ids[start]));
    },
    [findMedia, load],
  );
  const playTrack = useCallback(
    (id, context) => {
      const ids = context && context.length ? context : [id];
      playQueue(ids, Math.max(0, ids.indexOf(id)));
    },
    [playQueue],
  );
  const enqueue = useCallback(
    (id) => {
      setQueue((q) => {
        if (q.length) return [...q, id];
        setTimeout(() => playQueue([id], 0), 0);
        return q;
      });
      notify('Added to queue');
    },
    [notify, playQueue],
  );
  const step = useCallback(
    (dir, ended = false) => {
      if (!queue.length) return;
      if (ended && repeat === 'one') {
        audio.current.currentTime = 0;
        audio.current.play();
        return;
      }
      let n = qi;
      if (shuffle && queue.length > 1) {
        do n = Math.floor(Math.random() * queue.length);
        while (n === qi);
      } else {
        n = qi + dir;
        if (n >= queue.length) {
          if (repeat === 'all' || !ended) n = 0;
          else {
            setPlaying(false);
            return;
          }
        }
        if (n < 0) n = queue.length - 1;
      }
      setQi(n);
      load(findMedia(queue[n]));
    },
    [queue, qi, shuffle, repeat, load, findMedia],
  );
  const toggle = useCallback(() => {
    const el = audio.current;
    if (!el || !current) return;
    if (el.paused) {
      pauseVideos();
      if (el.src) el.play().catch(() => {});
      else load(current);
    } else el.pause();
  }, [current, load]);
  const seek = useCallback((t) => {
    if (audio.current) audio.current.currentTime = t;
  }, []);
  const stop = useCallback(() => {
    const el = audio.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    setQueue([]);
    setQi(-1);
    setPlaying(false);
    setTime(0);
    setDur(0);
  }, []);
  const removeFromQueue = useCallback((i) => {
    setQueue((q) => q.filter((_, k) => k !== i));
    setQi((c) => (i < c ? c - 1 : c));
  }, []);

  useEffect(() => {
    if (audio.current) audio.current.volume = prefs.muted ? 0 : prefs.volume;
  }, [prefs.volume, prefs.muted]);

  useEffect(() => {
    if (!sleepAt) return;
    const t = setInterval(() => {
      if (Date.now() >= sleepAt) {
        audio.current?.pause();
        pauseVideos();
        setSleepAt(null);
        notify('Sleep timer: playback paused. Good night 🌙');
      }
    }, 1000);
    return () => clearInterval(t);
  }, [sleepAt, notify]);

  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return;
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: current.title,
      artist: current.artist || 'NerdTV',
      album: current.album || '',
    });
    navigator.mediaSession.setActionHandler('play', toggle);
    navigator.mediaSession.setActionHandler('pause', toggle);
    navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
    navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
  }, [current, toggle, step]);

  const value = {
    ready, uploads, addFiles, addSubtitle, updateUpload, removeUpload, busy, notify, toast,
    videos, tracks, channels, findMedia, categories: catalog.categories,
    progress, setProgress, clearProgress, watchlist, toggleList, favChannels, toggleFavChannel,
    customChannels, addCustomChannels, removeCustomChannel, liked, toggleLike,
    playlists, createPlaylist, addToPlaylist, removeFromPlaylist, deletePlaylist, prefs, setPrefs,
    music: {
      queue, qi, current, playing, time, dur, shuffle, repeat, sleepAt,
      playTrack, playQueue, enqueue, step, toggle, seek, stop, removeFromQueue, setShuffle, setRepeat, setSleepAt,
    },
  };

  return (
    <Store.Provider value={value}>
      {children}
      <audio
        ref={audio}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)}
        onEnded={() => step(1, true)}
        onError={() => current && notify(`Couldn't play "${current.title}".`)}
      />
    </Store.Provider>
  );
}
