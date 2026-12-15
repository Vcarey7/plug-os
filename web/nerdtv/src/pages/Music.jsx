import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { art, clock } from '../lib/format.js';
import { Empty, TrackRow, Viz } from '../components/Media.jsx';

export default function Music() {
  const { tracks, liked, playlists, createPlaylist, deletePlaylist, removeFromPlaylist, music: m, findMedia } = useStore();
  const [view, setView] = useState('all');
  const [genre, setGenre] = useState('All');
  const genres = useMemo(() => ['All', ...new Set(tracks.map((t) => t.category))], [tracks]);

  let list = tracks;
  let heading = 'All tracks';
  let playlist = null;
  if (view === 'liked') {
    list = liked.map(findMedia).filter(Boolean);
    heading = 'Liked songs';
  } else if (view === 'queue') {
    list = m.queue.map(findMedia).filter(Boolean);
    heading = 'Queue';
  } else if (view.startsWith('pl-')) {
    playlist = playlists.find((p) => p.id === view);
    list = playlist ? playlist.items.map(findMedia).filter(Boolean) : [];
    heading = playlist?.name || 'Playlist';
  } else if (genre !== 'All') list = tracks.filter((t) => t.category === genre);
  const ids = list.map((t) => t.id);
  const cur = m.current;

  return (
    <div className="page music">
      <div className="music-grid">
        <aside className="music-side">
          <button className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>♪ All tracks</button>
          <button className={view === 'liked' ? 'on' : ''} onClick={() => setView('liked')}>
            ♥ Liked songs <small>{liked.length}</small>
          </button>
          <button className={view === 'queue' ? 'on' : ''} onClick={() => setView('queue')}>
            ☰ Queue <small>{m.queue.length}</small>
          </button>
          <div className="side-h">
            Playlists{' '}
            <button
              className="icon-btn" aria-label="New playlist"
              onClick={() => {
                const name = window.prompt('Playlist name?');
                if (name) setView(createPlaylist(name));
              }}
            >
              ＋
            </button>
          </div>
          {playlists.map((p) => (
            <button key={p.id} className={view === p.id ? 'on' : ''} onClick={() => setView(p.id)}>
              {p.name} <small>{p.items.length}</small>
            </button>
          ))}
          {!playlists.length && <p className="muted sm pad">Create a playlist, then use “+ Playlist” on any track.</p>}
        </aside>

        <section className="music-main">
          <div className={'now-panel' + (cur ? '' : ' idle')}>
            <div className="now-art" style={cur ? art(cur) : undefined}>{cur ? '♪' : '♫'}</div>
            <div className="now-info">
              <span className="eyebrow">{cur ? (m.playing ? 'Now playing' : 'Paused') : 'Nothing playing'}</span>
              <h1>{cur ? cur.title : 'Pick something'}</h1>
              <p>
                {cur
                  ? `${cur.artist} · ${cur.album || ''}`
                  : 'Music keeps playing while you browse movies and live TV — and pauses itself when you start a video.'}
              </p>
              <Viz active={m.playing} />
              {cur && (
                <div className="now-ctrl">
                  <button onClick={() => m.step(-1)} aria-label="Previous">⏮</button>
                  <button className="mini-play" onClick={m.toggle} aria-label="Play/pause">{m.playing ? '❚❚' : '▶'}</button>
                  <button onClick={() => m.step(1)} aria-label="Next">⏭</button>
                  <span className="muted">
                    {clock(m.time)} / {clock(m.dur)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="page-head">
            <h2>{heading}</h2>
            <div className="head-actions">
              {list.length > 0 && (
                <button className="btn sm primary" onClick={() => m.playQueue(ids, 0)}>▶ Play all</button>
              )}
              {list.length > 1 && (
                <button
                  className="btn sm"
                  onClick={() => {
                    m.setShuffle(true);
                    m.playQueue(ids, Math.floor(Math.random() * ids.length));
                  }}
                >
                  ⤮ Shuffle
                </button>
              )}
              {playlist && (
                <button
                  className="btn sm"
                  onClick={() => {
                    if (window.confirm('Delete this playlist?')) {
                      deletePlaylist(playlist.id);
                      setView('all');
                    }
                  }}
                >
                  Delete
                </button>
              )}
            </div>
          </div>

          {view === 'all' && (
            <div className="chips sm">
              {genres.map((g) => (
                <button key={g} className={'chip' + (genre === g ? ' on' : '')} onClick={() => setGenre(g)}>
                  {g}
                </button>
              ))}
            </div>
          )}

          {list.length === 0 ? (
            <Empty icon={view === 'liked' ? '♡' : '♪'} title="Nothing here yet">
              {view === 'queue' ? 'Add tracks with the ⊕ button.' : view === 'liked' ? 'Tap ♡ on any track.' : 'Add tracks with “+ Playlist”.'}
            </Empty>
          ) : (
            <div className="tracklist">
              {list.map((t, i) => (
                <div key={t.id + i} className="track-wrap">
                  <TrackRow t={t} index={i} context={ids} showAdd={view !== 'queue'} />
                  {playlist && (
                    <button className="icon-btn rm" onClick={() => removeFromPlaylist(playlist.id, t.id)} aria-label="Remove from playlist">✕</button>
                  )}
                  {view === 'queue' && (
                    <button className="icon-btn rm" onClick={() => m.removeFromQueue(i)} aria-label="Remove from queue">✕</button>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="hint">
            Demo tracks are algorithmic music from SoundHelix. Upload your own audio in <b>My Stuff</b> and it appears here.
          </p>
        </section>
      </div>
    </div>
  );
}
