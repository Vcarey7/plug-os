import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { useStore } from './store.jsx';
import Header from './components/Header.jsx';
import MiniPlayer from './components/MiniPlayer.jsx';
import Home from './pages/Home.jsx';
import Live from './pages/Live.jsx';
import Browse from './pages/Browse.jsx';
import Watch from './pages/Watch.jsx';
import Music from './pages/Music.jsx';
import Library from './pages/Library.jsx';
import Search from './pages/Search.jsx';

export default function App() {
  const { toast, music, addFiles } = useStore();
  const loc = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  // Drop files anywhere to add them to your library.
  useEffect(() => {
    const over = (e) => e.dataTransfer?.types?.includes('Files') && e.preventDefault();
    const drop = (e) => {
      if (e.dataTransfer?.files?.length) {
        e.preventDefault();
        addFiles(e.dataTransfer.files);
      }
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [addFiles]);

  return (
    <div className={'app' + (music.current ? ' has-mini' : '')}>
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/live" element={<Live />} />
          <Route path="/live/:channelId" element={<Live />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/watch/:id" element={<Watch />} />
          <Route path="/music" element={<Music />} />
          <Route path="/library" element={<Library />} />
          <Route path="/search" element={<Search />} />
          <Route
            path="*"
            element={
              <div className="page">
                <h1>404</h1>
                <p>
                  Nothing here. <Link to="/">Go home</Link>.
                </p>
              </div>
            }
          />
        </Routes>
      </main>
      <MiniPlayer />
      {toast && (
        <div key={toast.id} className="toast" role="status">
          {toast.msg}
        </div>
      )}
    </div>
  );
}
