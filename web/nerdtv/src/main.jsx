import React from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { StoreProvider } from './store.jsx';
import App from './App.jsx';
import './styles.css';

// HashRouter so deep links work on any static host (GitHub Pages has no SPA fallback)
// and when Plug OS opens the app from a folder.
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </HashRouter>
  </React.StrictMode>,
);
