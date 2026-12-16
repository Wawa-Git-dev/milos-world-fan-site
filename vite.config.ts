import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// the dev API server's port (scripts/dev.mjs); PORT is not used here because it may be Vite's own
const API = `http://localhost:${process.env.DEV_API_PORT ?? 8787}`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { '/api': API } },
  preview: { proxy: { '/api': API } },
  // hashed build output goes to /_app/ so it can be cached forever (see public/_headers),
  // apart from the un-hashed images in /assets/
  build: { target: 'es2022', cssCodeSplit: true, assetsDir: '_app' },
});
