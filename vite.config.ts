import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare({ viteEnvironment: { name: 'worker' } })],
  build: {
    // Vite 8 minifies CSS with lightningcss, which rejects Tailwind's @theme.
    cssMinify: 'esbuild',
  },
  environments: {
    worker: { build: { sourcemap: true } },
  },
  server: {
    host: '::',
    port: 5173,
    strictPort: true,
  },
});
