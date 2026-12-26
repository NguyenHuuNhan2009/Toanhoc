import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const apiPort = process.env.PORT || '3100';

export default defineConfig({
    root: here,
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@shared': path.resolve(here, '../shared') } },
    server: {
        port: 5173,
        proxy: { '/api': { target: `http://localhost:${apiPort}`, changeOrigin: false } }
    },
    build: {
        outDir: path.resolve(here, '../dist/client'),
        emptyOutDir: true,
        sourcemap: false,
        chunkSizeWarningLimit: 900
    }
});
