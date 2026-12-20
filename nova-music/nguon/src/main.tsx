import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/be-vietnam-pro/300.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/orbitron/500.css';
import '@fontsource/orbitron/700.css';
import './styles/index.css';
import { App } from './App';
import { frame, startAnalysis } from './audio/analysis';
import { audioEngine } from './audio/AudioEngine';
import { motion, motionConfig, startMotion } from './audio/motion';
import { player } from './player/controller';
import { usePlayer } from './store/player';
import { useSettings } from './store/settings';
import { recorder, useRecorder } from './recorder/recorder';
import { director, startDirector } from './visualizer/director';
import { engineRef } from './visualizer/VisualizerCanvas';

// phân tích âm thanh → lớp chuyển động (Smooth Beat Engine) → engine 3D → giao diện, cùng một vòng rAF
startAnalysis();
startMotion();
startDirector();

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>
);

// Cài như ứng dụng: service worker riêng của NOVA (chỉ bản dựng; khi phát triển không cache gì)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => undefined);
    });
}

// Ứng dụng đã cài trên máy tính: mở file nhạc bằng NOVA ("Mở bằng…") → thêm vào danh sách và phát
interface LaunchParams {
    files?: { getFile(): Promise<File> }[];
}
const lq = (window as unknown as { launchQueue?: { setConsumer(fn: (p: LaunchParams) => void): void } }).launchQueue;
lq?.setConsumer(async (params) => {
    if (!params.files?.length) return;
    const files = await Promise.all(params.files.map((h) => h.getFile()));
    void player.addFiles(files);
});

// Công cụ kiểm tra: mở trang với ?debug để truy cập window.__nova trong DevTools
if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as { __nova: unknown }).__nova = { audioEngine, director, recorder, useRecorder, frame, motion, motionConfig, player, usePlayer, useSettings, engineRef };
}
