import { useEffect, useMemo, useRef, useState } from 'react';
import { CHANNELS, SAMPLE_CONTENT, TICKER } from './content.js';

const RED = '#e63946';
const DISPLAY = "'Bebas Neue', Impact, sans-serif";
const CONTENT_URL = import.meta.env.VITE_CONTENT_URL;

// ─── Wallet (mock) ───────────────────────────────────────────────────────────
// Swap for wagmi + WalletConnect: useAccount() for address, useReadContract()
// on the $PLUG ERC-20 balanceOf for the balance. The gating logic below stays the same.
function useWallet() {
  const [address, setAddress] = useState(null);
  const [balance, setBalance] = useState(0);
  return {
    address, balance, connected: !!address,
    demo: true,   // preview until wagmi + WalletConnect are wired in
    connect: () => { setAddress('0x7a3F…c91D'); setBalance(2400); },
    disconnect: () => { setAddress(null); setBalance(0); },
  };
}

function useCatalog() {
  const [items, setItems] = useState(SAMPLE_CONTENT);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!CONTENT_URL) return;
    fetch(CONTENT_URL).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(data => Array.isArray(data) && data.length && setItems(data))
      .catch(() => setError('Showing sample episodes — the catalog feed could not be reached.'));
  }, []);
  return { items, error };
}

// ─── Saved on this device: progress and My List ─────────────────────────────
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('nerdtv:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('nerdtv:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
function useSaved(key, initial) {
  const [v, setV] = useState(() => store.get(key, initial));
  useEffect(() => store.set(key, v), [key, v]);
  return [v, setV];
}

// ─── Pieces ──────────────────────────────────────────────────────────────────
function Ticker() {
  const line = TICKER.join('     ◆     ');
  return (
    <div style={{ background: RED, overflow: 'hidden', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600, padding: '7px 0' }} aria-label="Announcements">
      <div style={{ display: 'inline-block', animation: 'ticker 40s linear infinite' }}>{line}     ◆     {line}     ◆     </div>
      <style>{`@keyframes ticker{from{transform:translateX(0)}to{transform:translateX(-50%)}}`}</style>
    </div>
  );
}

function Header({ wallet, search, setSearch }) {
  return (
    <header style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(5,5,5,0.92)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', gap: 16, padding: '14px clamp(16px,4vw,48px)', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
      <div style={{ fontFamily: DISPLAY, fontSize: 34, letterSpacing: 1 }}>Nerd<span style={{ color: RED }}>TV</span></div>
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search shows or tags" aria-label="Search"
        style={{ flex: 1, maxWidth: 360, marginLeft: 'auto', background: '#111', border: '1px solid #222', color: '#f4f4f4', borderRadius: 8, padding: '9px 12px', fontSize: 14 }} />
      {wallet.connected ? (
        <button onClick={wallet.disconnect} title="Disconnect wallet"
          style={{ background: '#111', color: '#f4f4f4', border: `1px solid ${RED}`, borderRadius: 8, padding: '9px 14px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
          {wallet.balance.toLocaleString()} $PLUG · {wallet.address}{wallet.demo ? ' · preview' : ''}
        </button>
      ) : (
        <button onClick={wallet.connect}
          style={{ background: RED, color: '#fff', border: 'none', borderRadius: 8, padding: '10px 16px', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
          Connect wallet
        </button>
      )}
    </header>
  );
}

function Hero({ item, onPlay }) {
  return (
    <section style={{ position: 'relative', minHeight: 'min(72vh, 640px)', display: 'flex', alignItems: 'flex-end',
      background: `linear-gradient(90deg, #050505 30%, rgba(5,5,5,0.2)), url(${item.thumb}) center/cover`, padding: 'clamp(24px,6vw,72px)' }}>
      <div style={{ maxWidth: 620 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: RED, marginBottom: 12 }}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: RED, animation: 'pulse 1.6s infinite' }} /> Now streaming{item.year ? ` · ${item.year}` : ''}
          <style>{`@keyframes pulse{50%{opacity:.3}}`}</style>
        </div>
        <h1 style={{ fontFamily: DISPLAY, fontSize: 'clamp(56px, 10vw, 128px)', lineHeight: 0.9, margin: 0, letterSpacing: 1 }}>{item.title}</h1>
        <p style={{ color: 'rgba(244,244,244,0.75)', fontSize: 17, lineHeight: 1.6, margin: '16px 0 24px', maxWidth: 520 }}>{item.desc}</p>
        <button onClick={() => onPlay(item)} style={{ background: '#f4f4f4', color: '#050505', border: 'none', borderRadius: 8, padding: '13px 26px', fontWeight: 800, fontSize: 16, cursor: 'pointer' }}>
          ▶ Play{item.channel === 'classics' ? '' : ' ' + item.episode}
        </button>
      </div>
    </section>
  );
}

function Card({ item, locked, onOpen, progress = 0 }) {
  return (
    <button onClick={() => onOpen(item)} aria-label={`${item.title} ${item.episode}${locked ? ', requires $PLUG' : ''}`}
      style={{ all: 'unset', cursor: 'pointer', display: 'block', borderRadius: 10, overflow: 'hidden', background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.06)' }}>
      <div style={{ position: 'relative', aspectRatio: '16/9' }}>
        <img src={item.thumb} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', filter: locked ? 'blur(6px) brightness(0.5)' : 'none' }} />
        {locked && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 14 }}>🔒 Hold $PLUG to watch</div>}
        {item.comingSoon ? <span style={{ position: 'absolute', top: 10, left: 10, background: '#f4f4f4', color: '#050505', fontSize: 11, fontWeight: 800, padding: '3px 8px', borderRadius: 4 }}>Coming soon</span>
          : item.isNew && <span style={{ position: 'absolute', top: 10, left: 10, background: RED, fontSize: 11, fontWeight: 800, padding: '3px 8px', borderRadius: 4 }}>New</span>}
        {progress > 0 && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, background: 'rgba(255,255,255,0.2)' }}><div style={{ width: `${Math.min(100, progress * 100)}%`, height: '100%', background: RED }} /></div>}
        <span style={{ position: 'absolute', bottom: 8, right: 10, fontSize: 12, background: 'rgba(0,0,0,0.7)', padding: '2px 6px', borderRadius: 4 }}>{item.duration}</span>
      </div>
      <div style={{ padding: '12px 14px 16px' }}>
        <div style={{ fontFamily: DISPLAY, fontSize: 26, letterSpacing: 0.5 }}>{item.title}</div>
        <div style={{ fontSize: 13, color: 'rgba(244,244,244,0.5)', marginTop: 2 }}>{item.episode}{item.channel === 'classics' ? ` · ${item.duration}` : ''}{item.views ? ` · ${item.views} views` : ''}</div>
      </div>
    </button>
  );
}

function Player({ item, startAt, onProgress }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current; if (!v) return;
    const seek = () => { if (startAt > 5 && startAt < v.duration - 10) v.currentTime = startAt; };
    v.addEventListener('loadedmetadata', seek, { once: true });
    let last = 0;
    const tick = () => { if (Math.abs(v.currentTime - last) >= 5 && v.duration) { last = v.currentTime; onProgress(v.currentTime, v.duration); } };
    const end = () => onProgress(v.duration, v.duration);
    // Silent films ship without sound (archive copies can carry modern music), so they stay muted.
    const keepMuted = () => { if (item.silent && !v.muted) v.muted = true; };
    v.addEventListener('timeupdate', tick); v.addEventListener('ended', end); v.addEventListener('volumechange', keepMuted);
    return () => { onProgress(v.currentTime, v.duration); v.removeEventListener('timeupdate', tick); v.removeEventListener('ended', end); v.removeEventListener('volumechange', keepMuted); };
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <video ref={ref} src={item.videoUrl} controls autoPlay playsInline muted={!!item.silent} preload="metadata"
        controlsList={item.silent ? 'nodownload' : undefined} style={{ width: '100%', height: '100%', background: '#000' }} />
      {item.silent && <span style={{ position: 'absolute', top: 10, left: 10, fontSize: 12, background: 'rgba(0,0,0,0.7)', padding: '3px 8px', borderRadius: 4 }}>Silent film</span>}
    </div>
  );
}

function Modal({ item, locked, onClose, onConnect, startAt, onProgress, inList, onToggleList }) {
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={item.title} onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,0.85)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <div onClick={e => e.stopPropagation()} style={{ width: 'min(900px, 100%, calc((100vh - 280px) * 16 / 9))', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto',
        background: '#0d0d0d', borderRadius: 12, border: '1px solid #222' }}>
        <div style={{ aspectRatio: '16/9', background: `url(${item.thumb}) center/cover`, display: 'grid', placeItems: 'center' }}>
          {locked ? (
            <button onClick={onConnect} style={{ background: RED, color: '#fff', border: 'none', borderRadius: 8, padding: '12px 20px', fontWeight: 700, cursor: 'pointer' }}>
              Connect a wallet holding $PLUG to watch
            </button>
          ) : item.videoUrl ? (
            <Player item={item} startAt={startAt} onProgress={onProgress} />
          ) : (
            <div style={{ background: 'rgba(0,0,0,0.7)', padding: '12px 18px', borderRadius: 8, fontSize: 15, fontWeight: 600 }}>Coming soon to NerdTV. Add it to My List and we'll keep it here.</div>
          )}
        </div>
        <div style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
            <h2 style={{ fontFamily: DISPLAY, fontSize: 44, margin: 0, lineHeight: 1 }}>{item.title}</h2>
            <button onClick={onClose} aria-label="Close" style={{ background: 'none', border: 'none', color: '#aaa', fontSize: 28, cursor: 'pointer' }}>×</button>
          </div>
          <div style={{ fontSize: 13, color: 'rgba(244,244,244,0.5)', margin: '6px 0 14px' }}>{[item.episode, item.duration, item.views && `${item.views} views`, item.credit].filter(Boolean).join(' · ')}</div>
          {item.advisory && <p style={{ fontSize: 13, lineHeight: 1.5, color: '#f4a261', margin: '0 0 12px', border: '1px solid #4a3520', borderRadius: 8, padding: '8px 12px' }}>{item.advisory}</p>}
          <p style={{ lineHeight: 1.6, color: 'rgba(244,244,244,0.8)', margin: 0 }}>{item.desc}</p>
          <button onClick={onToggleList} style={{ marginTop: 16, background: 'transparent', color: '#f4f4f4', border: '1px solid #444', borderRadius: 8, padding: '9px 14px', fontWeight: 600, cursor: 'pointer' }}>
            {inList ? '✓ In My List' : '+ My List'}
          </button>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            {(item.tags || []).map(t => <span key={t} style={{ fontSize: 12, border: '1px solid #333', borderRadius: 20, padding: '4px 10px' }}>{t}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function NerdTV() {
  const wallet = useWallet();
  const { items, error } = useCatalog();
  const [channel, setChannel] = useState('all');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(null);
  const [progress, setProgress] = useSaved('progress', {});   // id -> {t, d, at}
  const [myList, setMyList] = useSaved('mylist', []);
  const frac = id => { const p = progress[id]; return p && p.d ? p.t / p.d : 0; };
  const saveProgress = (id) => (t, d) => {
    if (!d || !isFinite(d)) return;
    setProgress(p => ({ ...p, [id]: { t: t >= d - 15 ? 0 : t, d, done: t >= d - 15, at: Date.now() } }));
  };
  const toggleList = id => setMyList(l => l.includes(id) ? l.filter(x => x !== id) : [id, ...l]);
  const hero = items.find(i => i.videoUrl && !i.advisory) || items[0];
  const continueRow = items.filter(i => frac(i.id) > 0.02 && !progress[i.id]?.done)
    .sort((a, b) => progress[b.id].at - progress[a.id].at);
  const listRow = myList.map(id => items.find(i => i.id === id)).filter(Boolean);
  const GATE_MIN = 100;
  const isLocked = it => it.plugGated && wallet.balance < GATE_MIN;

  const filtered = useMemo(() => items.filter(c => {
    const q = search.trim().toLowerCase();
    return (channel === 'all' || c.channel === channel) &&
      (!q || c.title.toLowerCase().includes(q) || (c.tags || []).some(t => t.toLowerCase().includes(q)));
  }), [items, channel, search]);

  return (
    <div>
      <Ticker />
      <Header wallet={wallet} search={search} setSearch={setSearch} />
      <Hero item={hero} onPlay={setOpen} />

      <main style={{ padding: '32px clamp(16px,4vw,48px) 64px' }}>
        {error && <p style={{ color: '#f4a261', fontSize: 14 }}>{error}</p>}
        <nav aria-label="Channels" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6, marginBottom: 24 }}>
          {CHANNELS.map(c => (
            <button key={c.id} onClick={() => setChannel(c.id)} aria-pressed={channel === c.id}
              style={{ background: channel === c.id ? RED : 'transparent', color: '#f4f4f4', border: `1px solid ${channel === c.id ? RED : '#333'}`,
                borderRadius: 20, padding: '8px 16px', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>{c.label}</button>
          ))}
        </nav>

        {!search && channel === 'all' && [['Continue watching', continueRow], ['My List', listRow]].map(([label, row]) => row.length > 0 && (
          <section key={label} style={{ marginBottom: 36 }}>
            <h2 style={{ fontFamily: DISPLAY, fontSize: 34, margin: '0 0 12px', letterSpacing: 0.5 }}>{label}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
              {row.slice(0, 8).map(it => <Card key={it.id} item={it} locked={isLocked(it)} onOpen={setOpen} progress={frac(it.id)} />)}
            </div>
          </section>
        ))}

        {filtered.length ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 20 }}>
            {filtered.map(it => <Card key={it.id} item={it} locked={isLocked(it)} onOpen={setOpen} progress={frac(it.id)} />)}
          </div>
        ) : (
          <p style={{ color: 'rgba(244,244,244,0.6)' }}>No shows match “{search}”. Try another title or tag.</p>
        )}

        <section style={{ marginTop: 64, padding: 'clamp(24px,4vw,40px)', borderRadius: 14, border: `1px solid ${RED}`, display: 'grid', gap: 12, maxWidth: 760 }}>
          <h2 style={{ fontFamily: DISPLAY, fontSize: 48, margin: 0, lineHeight: 1 }}>Watch to earn</h2>
          <p style={{ margin: 0, lineHeight: 1.6, color: 'rgba(244,244,244,0.8)' }}>
            Connect a Polygon wallet and earn $PLUG for the episodes you finish. Holding {GATE_MIN}+ $PLUG unlocks premium shows like After Hours and Glitch Girl Origins.
          </p>
          {!wallet.connected && (
            <button onClick={wallet.connect} style={{ justifySelf: 'start', background: RED, color: '#fff', border: 'none', borderRadius: 8, padding: '11px 18px', fontWeight: 700, cursor: 'pointer' }}>Connect wallet</button>
          )}
        </section>
      </main>

      <footer style={{ padding: '28px clamp(16px,4vw,48px)', borderTop: '1px solid #151515', fontSize: 13, color: 'rgba(244,244,244,0.45)' }}>
        NerdTV is a Digital Plug Co. network · Digital Black Wall Street · $PLUG on Polygon
        <div style={{ marginTop: 8 }}>Classic films are public domain in the US and stream from the Internet Archive. Wallet and $PLUG features are a preview.</div>
      </footer>

      {open && <Modal item={open} locked={isLocked(open)} onClose={() => setOpen(null)} onConnect={wallet.connect}
        startAt={progress[open.id]?.t || 0} onProgress={saveProgress(open.id)}
        inList={myList.includes(open.id)} onToggleList={() => toggleList(open.id)} />}
    </div>
  );
}
