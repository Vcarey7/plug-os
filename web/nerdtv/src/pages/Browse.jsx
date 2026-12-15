import { useMemo, useState } from 'react';
import { useStore } from '../store.jsx';
import { CATEGORIES } from '../data.js';
import { Card, Empty } from '../components/Media.jsx';

export default function Browse() {
  const { videos } = useStore();
  const [cat, setCat] = useState('All');
  const [sort, setSort] = useState('featured');
  const list = useMemo(() => {
    let l = cat === 'All' ? videos : videos.filter((v) => v.category === cat);
    if (sort === 'az') l = [...l].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'short') l = [...l].sort((a, b) => a.duration - b.duration);
    if (sort === 'long') l = [...l].sort((a, b) => b.duration - a.duration);
    if (sort === 'new') l = [...l].sort((a, b) => (b.year || 9999) - (a.year || 9999));
    if (sort === 'old') l = [...l].sort((a, b) => (a.year || 9999) - (b.year || 9999));
    return l;
  }, [videos, cat, sort]);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Movies & Shows</h1>
        <label className="sort">
          Sort{' '}
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Featured</option>
            <option value="new">Newest</option>
            <option value="old">Oldest</option>
            <option value="az">A–Z</option>
            <option value="short">Shortest first</option>
            <option value="long">Longest first</option>
          </select>
        </label>
      </div>
      <div className="chips" role="tablist">
        {CATEGORIES.map((c) => (
          <button key={c} role="tab" aria-selected={cat === c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>
      {list.length ? (
        <div className="grid">
          {list.map((v) => <Card key={v.id} item={v} />)}
        </div>
      ) : (
        <Empty icon="⬆" title="Nothing here yet">
          Upload videos in <b>My Stuff</b> and they'll show up in this category.
        </Empty>
      )}
    </div>
  );
}
