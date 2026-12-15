import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// base './' so the build works from any folder (GitHub Pages /plug-os/nerdtv/ or a local file)
export default defineConfig({ plugins: [react()], base: './' });
