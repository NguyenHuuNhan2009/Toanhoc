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
import { motion, motionConfig, startMotion } from './audio/motion';
import { player } from './player/controller';
import { usePlayer } from './store/player';
import { useSettings } from './store/settings';
import { engineRef } from './visualizer/VisualizerCanvas';

// phân tích âm thanh → lớp chuyển động (Smooth Beat Engine) → engine 3D → giao diện, cùng một vòng rAF
startAnalysis();
startMotion();

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>
);

// Công cụ kiểm tra: mở trang với ?debug để truy cập window.__nova trong DevTools
if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as { __nova: unknown }).__nova = { frame, motion, motionConfig, player, usePlayer, useSettings, engineRef };
}
