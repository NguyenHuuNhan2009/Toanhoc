import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// base './' để bản dựng chạy được ở bất kỳ thư mục con nào (GitHub Pages: /Toanhoc/nova-music/)
export default defineConfig({
    base: './',
    plugins: [react(), tailwindcss()],
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        target: 'es2020',
        chunkSizeWarningLimit: 1500
    },
    // Chromaprint (WebAssembly) tự nạp file .wasm: để nguyên, không gộp trước
    optimizeDeps: { exclude: ['@unimusic/chromaprint'] },
    server: { host: true }
});
