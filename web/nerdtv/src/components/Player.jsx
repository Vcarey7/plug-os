// The video player: MP4 and HLS (native, or hls.js loaded only when needed), subtitles,
// keyboard shortcuts, speed, A–B loop, picture-in-picture, theater mode and fullscreen.
// Silent films (silent: true) always play muted.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import { clock, typing } from '../lib/format.js';

export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

const Icon = ({ d, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d={d} />
  </svg>
);

const I = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zm8 0h4v14h-4z',
  back: 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z',
  fwd: 'M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z',
  vol: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z',
  mute: 'M3 9v6h4l5 5V4L7 9H3zm13 .6L17.4 8 19.5 10.1 21.6 8 23 9.4 20.9 11.5 23 13.6 21.6 15 19.5 12.9 17.4 15 16 13.6l2.1-2.1z',
  cc: 'M19 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM11 11H9.5v-.5h-2v3h2V13H11v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1zm7 0h-1.5v-.5h-2v3h2V13H18v1a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1z',
  pip: 'M19 11h-8v6h8v-6zm4 8V4.98C23 3.88 22.1 3 21 3H3c-1.1 0-2 .88-2 1.98V19c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2zm-2 .02H3V4.97h18v14.05z',
  theater: 'M19 6H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2zm0 10H5V8h14v8z',
  fs: 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z',
  fsx: 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z',
  ab: 'M4 5h4l4 14h-2.2l-.9-3H6.1l-.9 3H3L4 5zm1.5 8h2.4L6.7 8.6 5.5 13zM14 5h3.5a3 3 0 0 1 1.6 5.5A3.2 3.2 0 0 1 17.8 19H14V5zm2 2v3h1.5a1.5 1.5 0 0 0 0-3H16zm0 5v5h1.8a2.5 2.5 0 0 0 0-5H16z',
};

const Player = forwardRef(function Player(
  { src, poster, startAt = 0, live = false, silent = false, subs = [], title, onTime, onEnded, onError, autoPlay = true,
    onTheater, theater, extra, shortcuts = true },
  ref,
) {
  const { prefs, setPrefs } = useStore();
  const wrap = useRef(null);
  const video = useRef(null);
  useImperativeHandle(ref, () => ({ el: () => video.current, wrap: () => wrap.current }));

  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [dur, setDur] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [showUi, setShowUi] = useState(true);
  const [menu, setMenu] = useState(null);
  const [subIdx, setSubIdx] = useState(-1);
  const [loop, setLoop] = useState([null, null]);
  const [isFs, setIsFs] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState(null);
  const hideTimer = useRef(null);
  const cbs = useRef({});
  cbs.current = { onTime, onEnded, onError };

  const say = (txt) => setFlash({ txt, k: Math.random() });
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 700);
    return () => clearTimeout(t);
  }, [flash]);

  // Load the source.
  useEffect(() => {
    const el = video.current;
    if (!el || !src) return;
    let gone = false;
    let hls;
    setError(null);
    setLoading(true);
    setTime(0);
    setDur(0);
    setBuffered(0);
    setLoop([null, null]);
    const start = () => {
      if (gone) return;
      if (startAt > 1 && !live) {
        try {
          el.currentTime = startAt;
        } catch {}
      }
      el.playbackRate = prefs.rate || 1;
      if (autoPlay)
        el.play().catch(() => {
          el.muted = true;
          el.play().catch(() => {});
        });
    };
    if (/\.m3u8(\?|$)/i.test(src) && !el.canPlayType('application/vnd.apple.mpegurl')) {
      import('hls.js').then(({ default: Hls }) => {
        if (gone) return;
        if (!Hls.isSupported()) {
          setError('This browser can’t play HLS streams.');
          setLoading(false);
          return;
        }
        hls = new Hls({ lowLatencyMode: true, backBufferLength: 90 });
        hls.loadSource(src);
        hls.attachMedia(el);
        hls.on(Hls.Events.MANIFEST_PARSED, start);
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (!data.fatal) return;
          setError('This channel is offline or blocked right now.');
          setLoading(false);
          cbs.current.onError?.(data);
        });
      });
    } else {
      el.src = src;
      el.addEventListener('loadedmetadata', start, { once: true });
    }
    return () => {
      gone = true;
      hls?.destroy();
      el.removeAttribute('src');
      el.load();
    };
  }, [src]);

  // Show the chosen subtitle track.
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const apply = () => [...el.textTracks].forEach((t, i) => (t.mode = i === subIdx ? 'showing' : 'disabled'));
    apply();
    el.textTracks.addEventListener?.('addtrack', apply);
    return () => el.textTracks.removeEventListener?.('addtrack', apply);
  }, [subIdx, subs]);

  const poke = useCallback(() => {
    setShowUi(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (!video.current?.paused) {
        setShowUi(false);
        setMenu(null);
      }
    }, 3200);
  }, []);
  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const togglePlay = useCallback(() => {
    const el = video.current;
    if (!el) return;
    if (el.paused) {
      document.querySelectorAll('audio').forEach((a) => a.pause());
      el.play().catch(() => {});
    } else el.pause();
  }, []);

  const skip = useCallback(
    (s) => {
      const el = video.current;
      if (!el || live) return;
      el.currentTime = Math.max(0, Math.min((el.duration || 1e9) - 0.1, el.currentTime + s));
      say((s > 0 ? '+' : '') + s + 's');
    },
    [live],
  );
  const setVolume = (v) => setPrefs((p) => ({ ...p, volume: Math.max(0, Math.min(1, v)), muted: false }));
  const setRate = (r) => {
    setPrefs((p) => ({ ...p, rate: r }));
    if (video.current) video.current.playbackRate = r;
    setMenu(null);
  };
  const toggleFs = useCallback(() => {
    const w = wrap.current;
    if (!w) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else (w.requestFullscreen || w.webkitRequestFullscreen)?.call(w);
  }, []);
  const togglePip = useCallback(async () => {
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await video.current.requestPictureInPicture();
    } catch {}
  }, []);
  useEffect(() => {
    const f = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);

  const abLoop = () => {
    const t = video.current.currentTime;
    if (loop[0] == null) {
      setLoop([t, null]);
      say('Loop start');
    } else if (loop[1] == null) {
      setLoop([loop[0], t]);
      say('Looping A–B');
    } else {
      setLoop([null, null]);
      say('Loop off');
    }
  };

  // Keyboard shortcuts.
  useEffect(() => {
    if (!shortcuts) return;
    const onKey = (e) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = video.current;
      if (!el) return;
      const k = e.key;
      const vol = prefs.muted ? 0 : prefs.volume;
      let handled = true;
      if (k === ' ' || k === 'k') togglePlay();
      else if (k === 'j') skip(-10);
      else if (k === 'l') skip(10);
      else if (k === 'ArrowLeft' && !live) skip(-5);
      else if (k === 'ArrowRight' && !live) skip(5);
      else if (k === 'ArrowUp' && !live) {
        setVolume(vol + 0.1);
        say('Volume');
      } else if (k === 'ArrowDown' && !live) {
        setVolume(vol - 0.1);
        say('Volume');
      } else if (k === 'm') setPrefs((p) => ({ ...p, muted: !p.muted }));
      else if (k === 'f') toggleFs();
      else if (k === 'c' && subs.length) setSubIdx((i) => (i + 1 >= subs.length ? -1 : i + 1));
      else if (k === 'i') togglePip();
      else if (k === 't') onTheater?.();
      else if (k === '<' || k === ',') {
        const r = SPEEDS[Math.max(0, SPEEDS.indexOf(prefs.rate) - 1)] ?? 1;
        setRate(r);
        say(r + '×');
      } else if (k === '>' || k === '.') {
        const r = SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(prefs.rate) + 1)] ?? 1;
        setRate(r);
        say(r + '×');
      } else if (/^[0-9]$/.test(k) && !live && el.duration) el.currentTime = (el.duration * Number(k)) / 10;
      else handled = false;
      if (handled) {
        e.preventDefault();
        poke();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcuts, live, prefs, subs.length, togglePlay, skip, toggleFs, togglePip, onTheater, poke]);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    el.volume = prefs.volume;
    el.muted = silent || prefs.muted;
  }, [prefs.volume, prefs.muted, silent]);

  const vol = silent || prefs.muted ? 0 : prefs.volume;

  return (
    <div
      ref={wrap}
      className={'player' + (showUi || !playing ? ' show' : '') + (theater ? ' theater' : '') + (isFs ? ' fs' : '')}
      onMouseMove={poke}
      onTouchStart={poke}
      onMouseLeave={() => playing && setShowUi(false)}
    >
      <video
        ref={video}
        poster={poster || undefined}
        playsInline
        muted={silent}
        onClick={togglePlay}
        onDoubleClick={toggleFs}
        onPlay={() => {
          setPlaying(true);
          poke();
        }}
        onPause={() => {
          setPlaying(false);
          setShowUi(true);
        }}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
        onCanPlay={() => setLoading(false)}
        onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
        onError={() => {
          if (!src) return;
          setError('Couldn’t load this video.');
          setLoading(false);
          cbs.current.onError?.();
        }}
        onProgress={(e) => {
          const b = e.currentTarget.buffered;
          if (b.length) setBuffered(b.end(b.length - 1));
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setTime(el.currentTime);
          if (loop[1] != null && el.currentTime >= loop[1]) el.currentTime = loop[0];
          cbs.current.onTime?.(el.currentTime, el.duration);
        }}
        onEnded={() => cbs.current.onEnded?.()}
      >
        {subs.map((s, i) => (
          <track key={s.src + i} kind="subtitles" label={s.label} src={s.src} srcLang={s.lang || 'en'} />
        ))}
      </video>

      {loading && !error && <div className="player-spin" aria-label="Loading" />}
      {error && (
        <div className="player-err">
          <strong>⚠ {error}</strong>
          <span>Try another title or channel.</span>
        </div>
      )}
      {flash && (
        <div key={flash.k} className="player-flash">
          {flash.txt}
        </div>
      )}
      {!playing && !loading && !error && (
        <button className="player-bigplay" onClick={togglePlay} aria-label="Play">
          <Icon d={I.play} size={44} />
        </button>
      )}
      {title && (
        <div className="player-title">
          {title}
          {live && <span className="live-pill">● LIVE</span>}
          {silent && <span className="live-pill silent-pill">SILENT FILM</span>}
        </div>
      )}

      <div className="player-ui" onClick={(e) => e.stopPropagation()}>
        <div className="player-bar">
          {live ? (
            <div className="seek live-line" />
          ) : (
            <div className="seek">
              <div className="seek-buf" style={{ width: dur ? (buffered / dur) * 100 + '%' : 0 }} />
              {loop[0] != null && dur > 0 && <i className="ab-mark" style={{ left: (loop[0] / dur) * 100 + '%' }} />}
              {loop[1] != null && dur > 0 && <i className="ab-mark" style={{ left: (loop[1] / dur) * 100 + '%' }} />}
              <input
                type="range" min="0" max={dur || 0} step="0.1" value={Math.min(time, dur || 0)}
                onChange={(e) => (video.current.currentTime = Number(e.target.value))}
                aria-label="Seek" style={{ '--p': dur ? (time / dur) * 100 + '%' : '0%' }}
              />
            </div>
          )}
          <div className="controls">
            <button onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              <Icon d={playing ? I.pause : I.play} />
            </button>
            {!live && (
              <button onClick={() => skip(-10)} aria-label="Back 10 seconds" title="Back 10s (J)">
                <Icon d={I.back} size={20} />
              </button>
            )}
            {!live && (
              <button onClick={() => skip(10)} aria-label="Forward 10 seconds" title="Forward 10s (L)">
                <Icon d={I.fwd} size={20} />
              </button>
            )}
            <button
              onClick={() => setPrefs((p) => ({ ...p, muted: !p.muted }))}
              aria-label="Mute" title={silent ? 'Silent film: no sound' : 'Mute (M)'} disabled={silent}
            >
              <Icon d={vol === 0 ? I.mute : I.vol} />
            </button>
            <input
              className="vol" type="range" min="0" max="1" step="0.05" value={vol} disabled={silent}
              onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" style={{ '--p': vol * 100 + '%' }}
            />
            <span className="time">{live ? 'LIVE' : `${clock(time)} / ${clock(dur)}`}</span>
            <span className="spacer" />
            {extra}
            {!live && (
              <button className={loop[0] != null ? 'on' : ''} onClick={abLoop} aria-label="A-B loop" title="Loop a section (A–B)">
                <Icon d={I.ab} size={20} />
              </button>
            )}
            {subs.length > 0 && (
              <div className="menu-wrap">
                <button className={subIdx >= 0 ? 'on' : ''} onClick={() => setMenu(menu === 'cc' ? null : 'cc')} aria-label="Subtitles" title="Subtitles (C)">
                  <Icon d={I.cc} />
                </button>
                {menu === 'cc' && (
                  <div className="menu">
                    <button className={subIdx === -1 ? 'sel' : ''} onClick={() => { setSubIdx(-1); setMenu(null); }}>
                      Off
                    </button>
                    {subs.map((s, i) => (
                      <button key={i} className={subIdx === i ? 'sel' : ''} onClick={() => { setSubIdx(i); setMenu(null); }}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="menu-wrap">
              <button onClick={() => setMenu(menu === 'speed' ? null : 'speed')} aria-label="Speed" title="Playback speed (< >)">
                <span className="rate">{prefs.rate || 1}×</span>
              </button>
              {menu === 'speed' && (
                <div className="menu">
                  {SPEEDS.map((r) => (
                    <button key={r} className={prefs.rate === r ? 'sel' : ''} onClick={() => setRate(r)}>
                      {r}×
                    </button>
                  ))}
                </div>
              )}
            </div>
            {document.pictureInPictureEnabled && (
              <button onClick={togglePip} aria-label="Picture in picture" title="Picture in picture (I)">
                <Icon d={I.pip} size={20} />
              </button>
            )}
            {onTheater && (
              <button className={theater ? 'on' : ''} onClick={onTheater} aria-label="Theater mode" title="Theater mode (T)">
                <Icon d={I.theater} />
              </button>
            )}
            <button onClick={toggleFs} aria-label="Fullscreen" title="Fullscreen (F)">
              <Icon d={isFs ? I.fsx : I.fs} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default Player;
