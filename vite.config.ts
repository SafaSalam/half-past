import { defineConfig } from 'vite';

// Relative asset paths, so the build runs from any folder or host.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900, assetsInlineLimit: 0 } });
