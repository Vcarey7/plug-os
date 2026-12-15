// The music bar along the bottom. It stays while you browse.
import { Link, useLocation } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { art, clock } from '../lib/format.js';
import { Viz } from './Media.jsx';

export default function MiniPlayer() {
  const { music: m, liked, toggleLike, prefs, setPrefs } = useStore();
  const loc = useLocation();
  if (!m.current) return null;
  const t = m.current;
  const mins = m.sleepAt ? Math.max(0, Math.round((m.sleepAt - Date.now()) / 60000)) : 0;
  const vol = prefs.muted ? 0 : prefs.volume;
  const raised = loc.pathname.startsWith('/watch') || loc.pathname.startsWith('/live');
  return (
    <div className={'mini' + (raised ? ' above-nav' : '')} role="region" aria-label="Music player">
      <Link to="/music" className="mini-art" style={art(t)}>
        <Viz active={m.playing} bars={5} />
      </Link>
      <div className="mini-meta">
        <strong>{t.title}</strong>
        <span>{t.artist}</span>
      </div>
      <div className="mini-ctrl">
        <button onClick={() => m.setShuffle(!m.shuffle)} className={m.shuffle ? 'on' : ''} aria-label="Shuffle" title="Shuffle">⤮</button>
        <button onClick={() => m.step(-1)} aria-label="Previous">⏮</button>
        <button className="mini-play" onClick={m.toggle} aria-label={m.playing ? 'Pause' : 'Play'}>
          {m.playing ? '❚❚' : '▶'}
        </button>
        <button onClick={() => m.step(1)} aria-label="Next">⏭</button>
        <button
          onClick={() => m.setRepeat(m.repeat === 'off' ? 'all' : m.repeat === 'all' ? 'one' : 'off')}
          className={m.repeat !== 'off' ? 'on' : ''} aria-label="Repeat" title={'Repeat: ' + m.repeat}
        >
          {m.repeat === 'one' ? '↻1' : '↻'}
        </button>
      </div>
      <div className="mini-seek">
        <span>{clock(m.time)}</span>
        <input
          type="range" min="0" max={m.dur || 0} step="0.5" value={Math.min(m.time, m.dur || 0)}
          onChange={(e) => m.seek(Number(e.target.value))} aria-label="Seek"
          style={{ '--p': m.dur ? (m.time / m.dur) * 100 + '%' : '0%' }}
        />
        <span>{clock(m.dur)}</span>
      </div>
      <div className="mini-extra">
        <button onClick={() => toggleLike(t.id)} className={liked.includes(t.id) ? 'on' : ''} aria-label="Like">
          {liked.includes(t.id) ? '♥' : '♡'}
        </button>
        <select
          aria-label="Sleep timer" value={m.sleepAt ? 'on' : ''}
          onChange={(e) => {
            const v = e.target.value;
            m.setSleepAt(v && v !== 'on' ? Date.now() + Number(v) * 60000 : null);
          }}
        >
          <option value="">{m.sleepAt ? `Sleep ${mins}m` : '☾ Sleep'}</option>
          {m.sleepAt && <option value="">Cancel timer</option>}
          <option value="15">15 min</option>
          <option value="30">30 min</option>
          <option value="60">60 min</option>
        </select>
        <input
          className="vol" type="range" min="0" max="1" step="0.05" value={vol}
          onChange={(e) => setPrefs((p) => ({ ...p, volume: Number(e.target.value), muted: false }))}
          aria-label="Volume" style={{ '--p': vol * 100 + '%' }}
        />
        <button onClick={m.stop} aria-label="Close player" title="Close">✕</button>
      </div>
    </div>
  );
}
