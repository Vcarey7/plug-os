// Live TV: scheduled channels on a shared clock, live HLS streams, a guide, and M3U import.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore, blobUrl } from '../store.jsx';
import { schedule } from '../data.js';
import { timeOfDay } from '../lib/format.js';
import Player from '../components/Player.jsx';
import { Thumb } from '../components/Media.jsx';

// Reads #EXTINF entries from an M3U/M3U8 playlist.
export function parseM3u(text) {
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith('#EXTINF')) continue;
    const name = lines[i].split(',').slice(1).join(',').trim() || 'Channel';
    const group = (lines[i].match(/group-title="([^"]*)"/) || [])[1];
    const logo = (lines[i].match(/tvg-logo="([^"]*)"/) || [])[1];
    let j = i + 1;
    while (j < lines.length && (!lines[j].trim() || lines[j].startsWith('#'))) j++;
    const url = (lines[j] || '').trim();
    if (/^https?:\/\//i.test(url))
      out.push({ id: 'imp-' + btoa(unescape(encodeURIComponent(url))).slice(-14) + out.length, name, src: url, group, logo });
  }
  return out;
}

const FILTERS = [['all', 'All'], ['fav', '★'], ['sim', 'Scheduled'], ['hls', 'Streams']];

export default function Live() {
  const { channelId } = useParams();
  const navigate = useNavigate();
  const { channels, favChannels, toggleFavChannel, addCustomChannels, removeCustomChannel, notify } = useStore();
  const [now, setNow] = useState(Date.now());
  const [filter, setFilter] = useState('all');
  const [theater, setTheater] = useState(false);
  const [offline, setOffline] = useState({});
  const player = useRef(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const ch = channels.find((c) => c.id === channelId) || channels[0];
  const s = ch.type === 'sim' ? schedule(ch, now, 5) : null;
  // A new key each time the program changes, so the player loads the next one.
  const programKey = s ? ch.id + ':' + Math.round(s.startMs / 1000) : ch.id;
  const [src, setSrc] = useState(null);
  const startAt = useRef(0);

  useEffect(() => {
    let gone = false;
    setSrc(null);
    (async () => {
      if (ch.type === 'hls') {
        if (!gone) setSrc(ch.src);
        return;
      }
      const url = s.item.src || (await blobUrl(s.item.blobKey));
      startAt.current = s.offset;
      if (!gone) setSrc(url);
    })();
    return () => {
      gone = true;
    };
  }, [programKey]);

  const shown = useMemo(() => {
    if (filter === 'fav') return channels.filter((c) => favChannels.includes(c.id));
    if (filter !== 'all') return channels.filter((c) => c.type === filter);
    return channels;
  }, [channels, filter, favChannels]);

  // Up/Down (or P/N) change channel.
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.metaKey || e.ctrlKey) return;
      const i = channels.findIndex((c) => c.id === ch.id);
      if (e.key === 'ArrowUp' || e.key === 'p') {
        e.preventDefault();
        navigate('/live/' + channels[(i - 1 + channels.length) % channels.length].id, { replace: true });
      }
      if (e.key === 'ArrowDown' || e.key === 'n') {
        e.preventDefault();
        navigate('/live/' + channels[(i + 1) % channels.length].id, { replace: true });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [channels, ch.id, navigate]);

  const startOver = () => {
    const el = player.current?.el();
    if (el) {
      el.currentTime = 0;
      el.play().catch(() => {});
    }
  };
  const goLive = () => {
    const el = player.current?.el();
    if (el && s) {
      el.currentTime = Math.max(0, (Date.now() - s.startMs) / 1000);
      el.play().catch(() => {});
    }
  };
  const behind = (() => {
    const el = player.current?.el();
    return s && el && el.currentTime ? Math.max(0, Math.round((now - s.startMs) / 1000 - el.currentTime)) : 0;
  })();

  const importFile = async (file) => {
    if (!file) return;
    const list = parseM3u(await file.text());
    if (!list.length) return notify('No channels found in that playlist.');
    addCustomChannels(list);
    notify(`Imported ${list.length} channels.`);
  };
  const importUrl = async () => {
    const url = window.prompt('Paste an M3U/M3U8 playlist URL (it must allow cross-origin requests):');
    if (!url) return;
    try {
      const list = parseM3u(await (await fetch(url)).text());
      if (!list.length) return notify('No channels found at that URL.');
      addCustomChannels(list);
      notify(`Imported ${list.length} channels.`);
    } catch {
      notify('Couldn’t fetch that playlist (blocked by CORS?). Download it and use “Import file” instead.');
    }
  };

  return (
    <div className={'live' + (theater ? ' theater-on' : '')}>
      <div className="live-main">
        <div className="live-stage">
          {src ? (
            <Player
              key={programKey} ref={player} src={src} live={ch.type === 'hls'} silent={!!s?.item.silent}
              startAt={startAt.current} title={`${ch.num} · ${ch.name}`} poster={s?.item.thumb}
              theater={theater} onTheater={() => setTheater((t) => !t)}
              onError={() => setOffline((o) => ({ ...o, [ch.id]: true }))} subs={[]}
            />
          ) : (
            <div className="player">
              <div className="player-spin" />
            </div>
          )}
        </div>

        <div className="live-info">
          <div className="live-now">
            <span className="ch-num lg" style={{ background: ch.color }}>{ch.num}</span>
            <div>
              <h1>{ch.name}</h1>
              {s ? (
                <p>
                  <b>Now:</b> {s.item.title}{' '}
                  <span className="muted">· {timeOfDay(s.startMs)}–{timeOfDay(s.endMs)}</span>
                </p>
              ) : (
                <p>{ch.desc || 'Live stream'}</p>
              )}
              {s && (
                <p className="muted">
                  <b>Next:</b> {s.next[0].item.title} at {timeOfDay(s.next[0].startMs)}
                </p>
              )}
            </div>
          </div>
          <div className="live-actions">
            {s && <button className="btn" onClick={startOver}>⟲ Start over</button>}
            {s && (
              <button className="btn" onClick={goLive} disabled={behind < 3}>
                ● Go live{behind >= 3 ? ` (−${behind}s)` : ''}
              </button>
            )}
            <button className="btn" onClick={() => toggleFavChannel(ch.id)}>
              {favChannels.includes(ch.id) ? '★ Favorite' : '☆ Favorite'}
            </button>
          </div>
        </div>

        {s && (
          <div className="upcoming">
            <h3>Coming up on {ch.name}</h3>
            <div className="upcoming-row">
              {s.next.map((n) => (
                <div key={n.startMs} className="up-item">
                  <Thumb item={n.item} />
                  <div>
                    <strong>{n.item.title}</strong>
                    <span>{timeOfDay(n.startMs)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="hint">
          Tip: <kbd>↑</kbd>/<kbd>↓</kbd> change channel. Scheduled channels run on a shared clock, so everyone sees the same thing
          at the same time, and you can <b>start over</b> any program.
        </p>
      </div>

      <aside className="guide" aria-label="Channel guide">
        <div className="guide-head">
          <h2>Guide</h2>
          <div className="chips sm">
            {FILTERS.map(([id, label]) => (
              <button key={id} className={'chip' + (filter === id ? ' on' : '')} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="guide-list">
          {shown.length === 0 && <p className="muted pad">No channels in this view.</p>}
          {shown.map((c) => {
            const cs = c.type === 'sim' ? schedule(c, now, 1) : null;
            const pct = cs ? ((now - cs.startMs) / (cs.endMs - cs.startMs)) * 100 : 100;
            return (
              <div key={c.id} className={'guide-row' + (c.id === ch.id ? ' on' : '') + (offline[c.id] ? ' off' : '')}>
                <Link to={'/live/' + c.id} replace className="guide-main">
                  <span className="ch-num" style={{ background: c.color }}>{c.num}</span>
                  <div className="guide-txt">
                    <strong>
                      {c.name}
                      {favChannels.includes(c.id) ? ' ★' : ''}
                    </strong>
                    <span>{cs ? cs.item.title : offline[c.id] ? 'Offline right now' : c.tag + ' · live stream'}</span>
                    <div className="mini-prog">
                      <i style={{ width: pct + '%', background: c.color }} />
                    </div>
                    {cs && <span className="muted sm">Next: {cs.next[0].item.title}</span>}
                  </div>
                </Link>
                {c.custom && (
                  <button className="icon-btn" title="Remove channel" aria-label="Remove channel" onClick={() => removeCustomChannel(c.id)}>
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="guide-foot">
          <label className="btn sm">
            Import M3U file
            <input
              type="file" hidden accept=".m3u,.m3u8,text/plain,audio/x-mpegurl,application/vnd.apple.mpegurl"
              onChange={(e) => {
                importFile(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </label>
          <button className="btn sm" onClick={importUrl}>Import URL</button>
        </div>
      </aside>
    </div>
  );
}
