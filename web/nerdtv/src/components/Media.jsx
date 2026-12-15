// Shared building blocks: thumbnails, title cards, scrolling rows, track rows, the equalizer and empty states.
import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { art, clock, length } from '../lib/format.js';

export function Thumb({ item, className = '' }) {
  if (item.thumb)
    return (
      <img className={'thumb ' + className} src={item.thumb} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} />
    );
  return (
    <div className={'thumb art ' + className} style={art(item)}>
      <span>{item.kind === 'audio' ? '♪' : '▶'}</span>
    </div>
  );
}

export const meta = (item) => [item.year, item.category, item.duration ? length(item.duration) : null].filter(Boolean).join(' · ');

export function Card({ item }) {
  const { progress, watchlist, toggleList } = useStore();
  const navigate = useNavigate();
  const p = progress[item.id];
  const pct = p && p.d ? Math.min(100, (p.t / p.d) * 100) : 0;
  const saved = watchlist.includes(item.id);
  const open = () => navigate('/watch/' + item.id);
  return (
    <div className="card" tabIndex={0} role="link" onClick={open} onKeyDown={(e) => e.key === 'Enter' && open()}>
      <div className="card-media">
        <div className="card-bg art" style={art(item)} />
        <Thumb item={item} />
        <div className="card-over">
          <span className="round">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </div>
        {item.silent && <span className="card-tag">Silent</span>}
        <button
          className={'card-plus' + (saved ? ' on' : '')}
          title={saved ? 'Remove from My List' : 'Add to My List'}
          aria-label="Toggle My List"
          onClick={(e) => {
            e.stopPropagation();
            toggleList(item.id);
          }}
        >
          {saved ? '✓' : '+'}
        </button>
        {pct > 0 && (
          <div className="card-prog">
            <i style={{ width: pct + '%' }} />
          </div>
        )}
      </div>
      <div className="card-info">
        <strong>{item.title}</strong>
        <span>{meta(item)}</span>
      </div>
    </div>
  );
}

export function Row({ title, children, action }) {
  const scroller = useRef(null);
  const scroll = (dir) => scroller.current.scrollBy({ left: dir * scroller.current.clientWidth * 0.85, behavior: 'smooth' });
  return (
    <section className="row">
      <div className="row-head">
        <h2>{title}</h2>
        {action}
      </div>
      <div className="row-wrap">
        <button className="row-arrow l" onClick={() => scroll(-1)} aria-label="Scroll left">‹</button>
        <div className="row-scroll" ref={scroller}>
          {children}
        </div>
        <button className="row-arrow r" onClick={() => scroll(1)} aria-label="Scroll right">›</button>
      </div>
    </section>
  );
}

export function TrackRow({ t, index, context, showAdd = true }) {
  const { music, liked, toggleLike, playlists, addToPlaylist, createPlaylist } = useStore();
  const isCurrent = music.current?.id === t.id;
  const ids = context || [t.id];
  return (
    <div className={'track' + (isCurrent ? ' cur' : '')} onDoubleClick={() => music.playTrack(t.id, ids)}>
      <button
        className="track-play"
        onClick={() => (isCurrent ? music.toggle() : music.playTrack(t.id, ids))}
        aria-label={isCurrent && music.playing ? 'Pause' : 'Play'}
      >
        {isCurrent && music.playing ? (
          <span className="eq">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <span className="idx">{index != null ? index + 1 : '▶'}</span>
        )}
      </button>
      <div className="track-art" style={art(t)}>♪</div>
      <div className="track-meta">
        <strong>{t.title}</strong>
        <span>
          {t.artist} · {t.category}
        </span>
      </div>
      <span className="track-dur">{t.duration ? clock(t.duration) : ''}</span>
      <button className={'icon-btn' + (liked.includes(t.id) ? ' on' : '')} onClick={() => toggleLike(t.id)} aria-label="Like" title="Like">
        {liked.includes(t.id) ? '♥' : '♡'}
      </button>
      <button className="icon-btn" onClick={() => music.enqueue(t.id)} aria-label="Add to queue" title="Add to queue">
        ⊕
      </button>
      {showAdd && (
        <select
          className="pl-select" value="" aria-label="Add to playlist"
          onChange={(e) => {
            const v = e.target.value;
            if (v === '__new') {
              const name = window.prompt('Playlist name?');
              if (name) addToPlaylist(createPlaylist(name), t.id);
            } else if (v) addToPlaylist(v, t.id);
          }}
        >
          <option value="">+ Playlist</option>
          {playlists.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          <option value="__new">New playlist…</option>
        </select>
      )}
    </div>
  );
}

export function Viz({ active, bars = 28 }) {
  return (
    <div className={'viz' + (active ? ' on' : '')} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <i key={i} style={{ animationDelay: `${(i * 97) % 700}ms`, animationDuration: `${600 + ((i * 53) % 500)}ms` }} />
      ))}
    </div>
  );
}

export function Empty({ icon = '✦', title, children }) {
  return (
    <div className="empty">
      <div className="empty-ic">{icon}</div>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
