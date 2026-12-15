// My Stuff: your uploads (kept privately in this browser) and My List.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { uploadCategories } from '../data.js';
import { fileSize, length } from '../lib/format.js';
import { Card, Empty, Thumb } from '../components/Media.jsx';

export default function Library() {
  const { categories, uploads, addFiles, busy, updateUpload, removeUpload, addSubtitle, watchlist, findMedia, music } = useStore();
  const [tab, setTab] = useState('upload');
  const [over, setOver] = useState(false);
  const [space, setSpace] = useState(null);
  const input = useRef(null);
  const myList = watchlist.map(findMedia).filter((m) => m && m.kind === 'video');

  useEffect(() => {
    navigator.storage?.estimate?.().then(setSpace).catch(() => {});
  }, [uploads.length]);

  return (
    <div className="page">
      <div className="page-head">
        <h1>My Stuff</h1>
      </div>
      <div className="chips">
        <button className={'chip' + (tab === 'upload' ? ' on' : '')} onClick={() => setTab('upload')}>
          Uploads <small>{uploads.length}</small>
        </button>
        <button className={'chip' + (tab === 'list' ? ' on' : '')} onClick={() => setTab('list')}>
          My List <small>{myList.length}</small>
        </button>
      </div>

      {tab === 'upload' && (
        <>
          <div
            className={'drop' + (over ? ' over' : '')} role="button" tabIndex={0}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOver(false);
              addFiles(e.dataTransfer.files);
            }}
            onClick={() => input.current.click()}
            onKeyDown={(e) => e.key === 'Enter' && input.current.click()}
          >
            <div className="drop-ic">⬆</div>
            <strong>{busy ? `Processing ${busy} file${busy > 1 ? 's' : ''}…` : 'Drop videos, music, or subtitles here'}</strong>
            <span>or click to browse · MP4, WebM, MOV, MP3, M4A, WAV, FLAC · .vtt/.srt subtitles</span>
            <input
              ref={input} type="file" multiple hidden accept="video/*,audio/*,.vtt,.srt,.mkv,.flac"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
          <p className="hint">
            Files are stored privately in <b>this browser</b> (IndexedDB) — they never leave your device.{' '}
            {space?.quota ? `Using ${fileSize(space.usage)} of ~${fileSize(space.quota)} available.` : ''} Your uploaded videos also
            become a 24/7 channel, <Link to="/live/c-mine">My Uploads TV</Link>.
          </p>

          {uploads.length === 0 ? (
            <Empty icon="📼" title="Your library is empty">
              Add something and it shows up in Watch, Music, search and Live automatically.
            </Empty>
          ) : (
            <div className="uploads">
              {uploads.map((u) => (
                <div key={u.id} className="upload">
                  <div className="upload-thumb">
                    {u.kind === 'video' ? <Thumb item={u} /> : <div className="thumb art">♪</div>}
                  </div>
                  <div className="upload-fields">
                    <input value={u.title} onChange={(e) => updateUpload(u.id, { title: e.target.value })} aria-label="Title" />
                    <div className="upload-row">
                      <span className="tag">{u.kind}</span>
                      <span className="muted">
                        {u.duration ? length(u.duration) : '—'} · {fileSize(u.size || 0)}
                      </span>
                      {u.kind === 'video' && (
                        <>
                          <select value={u.category} onChange={(e) => updateUpload(u.id, { category: e.target.value })} aria-label="Category">
                            {uploadCategories(categories).map((c) => (
                              <option key={c}>{c}</option>
                            ))}
                          </select>
                          <label className="link">
                            + Subtitles ({u.subs.length})
                            <input
                              type="file" accept=".vtt,.srt" hidden
                              onChange={(e) => {
                                if (e.target.files[0]) addSubtitle(u.id, e.target.files[0]);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="upload-actions">
                    {u.kind === 'video' ? (
                      <Link className="btn sm primary" to={'/watch/' + u.id}>▶ Play</Link>
                    ) : (
                      <button
                        className="btn sm primary"
                        onClick={() => music.playTrack(u.id, uploads.filter((x) => x.kind === 'audio').map((x) => x.id))}
                      >
                        ▶ Play
                      </button>
                    )}
                    <button className="btn sm" onClick={() => window.confirm(`Delete "${u.title}"?`) && removeUpload(u.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'list' &&
        (myList.length ? (
          <div className="grid">
            {myList.map((v) => <Card key={v.id} item={v} />)}
          </div>
        ) : (
          <Empty icon="＋" title="Your list is empty">
            Tap the + on any title to save it here.
          </Empty>
        ))}
    </div>
  );
}
