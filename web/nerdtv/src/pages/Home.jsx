import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { schedule } from '../data.js';
import { art, length } from '../lib/format.js';
import { Card, Row, Thumb, TrackRow } from '../components/Media.jsx';

export default function Home() {
  const { videos, tracks, channels, progress, watchlist, toggleList, findMedia, uploads } = useStore();
  const navigate = useNavigate();
  const featured = useMemo(() => videos.filter((v) => v.featured), [videos]);
  const [slide, setSlide] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % featured.length), 9000);
    return () => clearInterval(t);
  }, [featured.length]);

  const hero = featured[slide] || videos[0];
  const continueWatching = Object.entries(progress)
    .filter(([, p]) => p.t > 10 && p.d && p.t < p.d * 0.95)
    .sort((a, b) => b[1].u - a[1].u)
    .map(([id]) => findMedia(id))
    .filter((m) => m && m.kind === 'video');
  const onNow = channels.filter((c) => c.type === 'sim').slice(0, 6);
  const myList = watchlist.map(findMedia).filter(Boolean);
  const inCategory = (c) => videos.filter((v) => v.category === c);

  return (
    <div>
      <section className="hero">
        <img key={hero.id} className="hero-bg" src={hero.thumb} alt="" />
        <div className="hero-shade" />
        <div className="hero-body">
          <span className="eyebrow">Featured · {hero.category}</span>
          <h1>{hero.title}</h1>
          <p>{hero.desc}</p>
          <div className="hero-meta">
            {hero.year} · {length(hero.duration)} · {(hero.tags || []).slice(0, 2).join(' · ')}
          </div>
          <div className="hero-btns">
            <button className="btn primary" onClick={() => navigate('/watch/' + hero.id)}>▶ Play</button>
            <button className="btn" onClick={() => toggleList(hero.id)}>
              {watchlist.includes(hero.id) ? '✓ In My List' : '+ My List'}
            </button>
            <Link className="btn ghost" to="/live">● Watch Live</Link>
          </div>
          <div className="hero-dots">
            {featured.map((f, i) => (
              <button key={f.id} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={'Show ' + f.title} />
            ))}
          </div>
        </div>
      </section>

      <div className="page tight">
        {continueWatching.length > 0 && (
          <Row title="Continue watching">
            {continueWatching.map((v) => <Card key={v.id} item={v} />)}
          </Row>
        )}

        <Row title="On now" action={<Link to="/live" className="more">Open guide ›</Link>}>
          {onNow.map((c) => {
            const s = schedule(c, now);
            if (!s) return null;
            const pct = ((now - s.startMs) / (s.endMs - s.startMs)) * 100;
            return (
              <Link key={c.id} to={'/live/' + c.id} className="card live-card">
                <div className="card-media">
                  <div className="card-bg art" style={art(s.item)} />
                  <Thumb item={s.item} />
                  <span className="live-badge">● LIVE · CH {c.num}</span>
                  <div className="card-prog">
                    <i style={{ width: pct + '%', background: c.color }} />
                  </div>
                </div>
                <div className="card-info">
                  <strong>{c.name}</strong>
                  <span>{s.item.title}</span>
                </div>
              </Link>
            );
          })}
        </Row>

        <Row title="Trending now">
          {videos.filter((v) => v.source === 'catalog' && v.featured).map((v) => <Card key={v.id} item={v} />)}
          {inCategory('Animation').concat(inCategory('Sci-Fi')).filter((v) => !v.featured).map((v) => <Card key={v.id} item={v} />)}
        </Row>

        {myList.some((m) => m.kind === 'video') && (
          <Row title="My List">
            {myList.filter((m) => m.kind === 'video').map((v) => <Card key={v.id} item={v} />)}
          </Row>
        )}

        {uploads.some((u) => u.kind === 'video') && (
          <Row title="Your uploads" action={<Link to="/library" className="more">Manage ›</Link>}>
            {inCategory('Uploads').map((v) => <Card key={v.id} item={v} />)}
          </Row>
        )}

        <Row title="Sci-Fi & Fantasy">
          {[...inCategory('Sci-Fi'), ...inCategory('Fantasy')].map((v) => <Card key={v.id} item={v} />)}
        </Row>
        <Row title="Classic cartoons">
          {inCategory('Classic Cartoons').map((v) => <Card key={v.id} item={v} />)}
        </Row>
        <Row title="Classic films">
          {inCategory('Classic Films').map((v) => <Card key={v.id} item={v} />)}
        </Row>
        <Row title="The silent era">
          {inCategory('Silent Era').map((v) => <Card key={v.id} item={v} />)}
        </Row>

        <section className="row">
          <div className="row-head">
            <h2>Music for coding</h2>
            <Link to="/music" className="more">Open music ›</Link>
          </div>
          <div className="tracklist">
            {tracks.slice(0, 5).map((t, i) => (
              <TrackRow key={t.id} t={t} index={i} context={tracks.map((x) => x.id)} showAdd={false} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
