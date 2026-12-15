import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

export const NAV = [
  ['/', 'Home', '⌂'],
  ['/live', 'Live', '●'],
  ['/browse', 'Watch', '▶'],
  ['/music', 'Music', '♪'],
  ['/library', 'My Stuff', '☰'],
];

export default function Header() {
  const navigate = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQ(loc.pathname === '/search' ? new URLSearchParams(loc.search).get('q') || '' : '');
  }, [loc.pathname, loc.search]);

  // "/" jumps to search from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        e.preventDefault();
        document.getElementById('gsearch')?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const go = (text, replace) => text.trim() && navigate('/search?q=' + encodeURIComponent(text.trim()), { replace });

  return (
    <>
      <header className="nav">
        <NavLink to="/" className="logo" aria-label="NerdTV home">
          <span className="logo-mark">▶</span>nerd<b>tv</b>
        </NavLink>
        <nav className="nav-links">
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'}>
              {label}
            </NavLink>
          ))}
        </nav>
        <form
          className={'search' + (open ? ' open' : '')}
          onSubmit={(e) => {
            e.preventDefault();
            go(q, false);
          }}
        >
          <input
            id="gsearch" type="search" placeholder="Search movies, channels, music…  ( / )" value={q}
            onChange={(e) => {
              setQ(e.target.value);
              go(e.target.value, loc.pathname === '/search');
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
          />
        </form>
      </header>
      <nav className="tabbar" aria-label="Primary">
        {NAV.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <span>{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
