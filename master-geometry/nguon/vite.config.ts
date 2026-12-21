/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Trình nén bỏ mọi chú thích giấy phép; Mediabunny (MPL-2.0) cần giữ thông báo ở tệp chứa mã của nó,
// nên chèn lại vào đầu gói đã nén.
const MPL_NOTICE =
    '/*! Mediabunny — Copyright (c) 2026-present, Vanilagy and contributors. This Source Code Form is subject to the terms of the ' +
    'Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at ' +
    'https://mozilla.org/MPL/2.0/. Source code: https://github.com/Vanilagy/mediabunny */\n';

function licenseNotices(): Plugin {
    return {
        name: 'mg-license-notices',
        apply: 'build',
        generateBundle(_, bundle) {
            for (const f of Object.values(bundle))
                if (f.type === 'chunk' && f.moduleIds.some((id) => id.includes('/node_modules/mediabunny/'))) f.code = MPL_NOTICE + f.code;
        }
    };
}

// base './' để bản dựng chạy được ở bất kỳ thư mục con nào (GitHub Pages: /Toanhoc/master-geometry/)
export default defineConfig({
    base: './',
    plugins: [react(), tailwindcss(), licenseNotices()],
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        target: 'es2020',
        chunkSizeWarningLimit: 1500
    },
    server: { host: true },
    test: {
        include: ['tests/**/*.test.ts'],
        environment: 'node'
    }
});
