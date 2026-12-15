import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' so one build works anywhere: GitHub Pages (/plug-os/nerdtv/), Netlify, or a local folder.
export default defineConfig({ plugins: [react()], base: './', build: { chunkSizeWarningLimit: 700 } });
