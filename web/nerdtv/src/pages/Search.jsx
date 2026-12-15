import { Link, useSearchParams } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { schedule } from '../data.js';
import { Card, Empty, TrackRow } from '../components/Media.jsx';

export default function Search() {
  const [params] = useSearchParams();
  const q = (params.get('q') || '').trim().toLowerCase();
  const { videos, tracks, channels } = useStore();
  const has = (...fields) => fields.filter(Boolean).join(' ').toLowerCase().includes(q);
  const vids = q ? videos.filter((v) => has(v.title, v.category, v.desc, (v.tags || []).join(' '))) : [];
  const songs = q ? tracks.filter((t) => has(t.title, t.artist, t.category)) : [];
  const chans = q ? channels.filter((c) => has(c.name, c.tag, c.desc)) : [];
  const none = !vids.length && !songs.length && !chans.length;

  return (
    <div className="page">
      <h1>{q ? <>Results for “{params.get('q')}”</> : 'Search'}</h1>
      {!q && (
        <Empty icon="⌕" title="Search everything">
          Movies, live channels, and music in one place. Press <kbd>/</kbd> anywhere to jump here.
        </Empty>
      )}
      {q && none && (
        <Empty icon="∅" title="No matches">
          Try a different word, or check your spelling.
        </Empty>
      )}
      {chans.length > 0 && (
        <section className="row">
          <div className="row-head">
            <h2>Live channels</h2>
          </div>
          <div className="list">
            {chans.map((c) => {
              const s = c.type === 'sim' ? schedule(c) : null;
              return (
                <Link key={c.id} to={'/live/' + c.id} className="list-item">
                  <span className="ch-num" style={{ background: c.color }}>{c.num}</span>
                  <div>
                    <strong>{c.name}</strong>
                    <span>{s ? 'Now: ' + s.item.title : c.desc || 'Live stream'}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {vids.length > 0 && (
        <section className="row">
          <div className="row-head">
            <h2>Movies & shows</h2>
          </div>
          <div className="grid">
            {vids.map((v) => <Card key={v.id} item={v} />)}
          </div>
        </section>
      )}
      {songs.length > 0 && (
        <section className="row">
          <div className="row-head">
            <h2>Music</h2>
          </div>
          <div className="tracklist">
            {songs.map((t, i) => (
              <TrackRow key={t.id} t={t} index={i} context={songs.map((x) => x.id)} showAdd={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
