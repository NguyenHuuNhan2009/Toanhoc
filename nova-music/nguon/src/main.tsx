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
import { frame } from './audio/analysis';
import { player } from './player/controller';
import { usePlayer } from './store/player';
import { useSettings } from './store/settings';
import { engineRef } from './visualizer/VisualizerCanvas';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>
);

// Công cụ kiểm tra: mở trang với ?debug để truy cập window.__nova trong DevTools
if (new URLSearchParams(location.search).has('debug')) {
    (window as unknown as { __nova: unknown }).__nova = { frame, player, usePlayer, useSettings, engineRef };
}
