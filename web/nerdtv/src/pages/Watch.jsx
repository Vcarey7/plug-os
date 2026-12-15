import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useStore, blobUrl } from '../store.jsx';
import Player from '../components/Player.jsx';
import { Card, meta } from '../components/Media.jsx';

const SHORTCUTS = [
  ['Space / K', 'Play/pause'], ['J / L', '±10s'], ['← →', '±5s'], ['↑ ↓', 'Volume'], ['< >', 'Speed'],
  ['0–9', 'Jump to %'], ['C', 'Subtitles'], ['I', 'Picture-in-picture'], ['T', 'Theater'], ['F', 'Fullscreen'],
];

export default function Watch() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { findMedia, videos, progress, setProgress, clearProgress, watchlist, toggleList, ready } = useStore();
  const item = findMedia(id);
  const [src, setSrc] = useState(null);
  const [subs, setSubs] = useState([]);
  const [theater, setTheater] = useState(false);
  const [upNext, setUpNext] = useState(null);
  const [countdown, setCountdown] = useState(8);
  const lastSave = useRef(0);
  const player = useRef(null);

  useEffect(() => {
    setSrc(null);
    setSubs([]);
    setUpNext(null);
    if (!item) return;
    let gone = false;
    (async () => {
      const url = item.src || (await blobUrl(item.blobKey));
      const tracks = [];
      for (const s of item.subs || []) {
        const u = await blobUrl(s.key);
        if (u) tracks.push({ label: s.label, src: u });
      }
      if (!gone) {
        setSrc(url);
        setSubs(tracks);
      }
    })();
    return () => {
      gone = true;
    };
  }, [id, item?.blobKey, item?.src, item?.subs?.length]);

  const more = useMemo(
    () => (item ? videos.filter((v) => v.id !== item.id).sort((a, b) => (b.category === item.category) - (a.category === item.category)) : []),
    [videos, item],
  );
  const next = more.find((v) => v.category === item?.category) || more[0];

  // "Up next" counts down, then plays the next title.
  useEffect(() => {
    if (!upNext) return;
    setCountdown(8);
    const t = setInterval(
      () =>
        setCountdown((c) => {
          if (c <= 1) {
            clearInterval(t);
            navigate('/watch/' + upNext.id);
            return 0;
          }
          return c - 1;
        }),
      1000,
    );
    return () => clearInterval(t);
  }, [upNext, navigate]);

  if (!item)
    return (
      <div className="page">
        <h1>{ready ? 'Not found' : 'Loading…'}</h1>
        {ready && (
          <p>
            That title doesn’t exist (or was deleted). <Link to="/browse">Browse titles</Link>
          </p>
        )}
      </div>
    );
  if (item.kind === 'audio') return <Navigate to="/music" replace />;

  const p = progress[item.id];
  const resumeAt = p && p.d && p.t < p.d * 0.95 ? p.t : 0;

  return (
    <div className={'watch' + (theater ? ' theater-on' : '')}>
      <div className="watch-stage">
        {src ? (
          <Player
            key={item.id} ref={player} src={src} poster={item.thumb} startAt={resumeAt} subs={subs} title={item.title}
            silent={!!item.silent} theater={theater} onTheater={() => setTheater((t) => !t)}
            onTime={(t, d) => {
              const now = Date.now();
              if (now - lastSave.current > 4000 && t > 3) {
                lastSave.current = now;
                setProgress(item.id, t, d);
              }
            }}
            onEnded={() => {
              clearProgress(item.id);
              if (next) setUpNext(next);
            }}
          />
        ) : (
          <div className="player">
            <div className="player-spin" />
          </div>
        )}
        {upNext && (
          <div className="upnext">
            <span>Up next in {countdown}s</span>
            <strong>{upNext.title}</strong>
            <div>
              <button className="btn primary sm" onClick={() => navigate('/watch/' + upNext.id)}>Play now</button>{' '}
              <button className="btn sm" onClick={() => setUpNext(null)}>Cancel</button>
            </div>
          </div>
        )}
      </div>

      <div className="page tight">
        <div className="watch-info">
          <div>
            <h1>{item.title}</h1>
            <div className="meta">{meta(item)}</div>
            <p>{item.desc}</p>
            {item.silent && <p className="note">Silent film: it plays without sound, the way it was first shown.</p>}
            {item.advisory && <p className="advisory">⚠ {item.advisory}</p>}
            {item.credit && <p className="credit">{item.credit}</p>}
            {resumeAt > 0 && (
              <p className="hint">
                Resumed from {Math.floor(resumeAt / 60)}:{String(Math.floor(resumeAt % 60)).padStart(2, '0')}.{' '}
                <button
                  className="link"
                  onClick={() => {
                    clearProgress(item.id);
                    const el = player.current?.el();
                    if (el) el.currentTime = 0;
                  }}
                >
                  Start over
                </button>
              </p>
            )}
          </div>
          <div className="watch-actions">
            <button className="btn" onClick={() => toggleList(item.id)}>
              {watchlist.includes(item.id) ? '✓ In My List' : '+ My List'}
            </button>
            <details className="shortcuts">
              <summary>Shortcuts</summary>
              <dl>
                {SHORTCUTS.map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={k + 'd'}>{v}</dd>])}
              </dl>
            </details>
          </div>
        </div>

        <section className="row">
          <div className="row-head">
            <h2>More like this</h2>
          </div>
          <div className="grid">
            {more.slice(0, 8).map((v) => <Card key={v.id} item={v} />)}
          </div>
        </section>
      </div>
    </div>
  );
}
