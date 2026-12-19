import { useEffect, useRef, useState } from 'react';
import { useSettings, type Settings } from '../store/settings';
import { Engine, type EngineSettings } from './engine/Engine';

/** Engine đang chạy (bảng điều khiển đọc số liệu: số voxel, số hạt, fps…) */
export const engineRef: { current: Engine | null } = { current: null };

const pick = (s: Settings): EngineSettings => ({
    mode: s.mode,
    paletteId: s.paletteId,
    particleAmount: s.particleAmount,
    voxelDensity: s.voxelDensity,
    terrainHeight: s.terrainHeight,
    bassSensitivity: s.bassSensitivity,
    beatIntensity: s.beatIntensity,
    glowIntensity: s.glowIntensity,
    fogDensity: s.fogDensity,
    cameraSpeed: s.cameraSpeed,
    bloomIntensity: s.bloomIntensity,
    cameraMode: s.cameraMode,
    autoRotate: s.autoRotate,
    quality: s.quality,
    beatSensitivity: s.beatSensitivity,
    attackSpeed: s.attackSpeed,
    releaseSpeed: s.releaseSpeed,
    motionSmoothness: s.motionSmoothness,
    bassIntensity: s.bassIntensity,
    waveSpeed: s.waveSpeed,
    voxelElasticity: s.voxelElasticity,
    cameraResponse: s.cameraResponse,
    glowResponse: s.glowResponse
});

function webglAvailable() {
    try {
        const c = document.createElement('canvas');
        return !!c.getContext('webgl2');
    } catch {
        return false;
    }
}

export function VisualizerCanvas({ onReady }: { onReady?: () => void }) {
    const wrap = useRef<HTMLDivElement>(null);
    const quality = useSettings((s) => s.quality);
    const [generation, setGeneration] = useState(0);
    const [state, setState] = useState<'loading' | 'ready' | 'error' | 'lost'>(() => (webglAvailable() ? 'loading' : 'error'));

    useEffect(() => {
        if (state === 'error' || !wrap.current) return;
        // canvas mới cho mỗi lần dựng engine (đổi chất lượng / khôi phục sau mất ngữ cảnh WebGL)
        const canvas = document.createElement('canvas');
        canvas.className = 'nova-canvas';
        wrap.current.appendChild(canvas);
        let engine: Engine;
        try {
            engine = new Engine(canvas, pick(useSettings.getState()));
        } catch (err) {
            console.error('[NOVA] Không khởi tạo được WebGL:', err);
            canvas.remove();
            setState('error');
            return;
        }
        engineRef.current = engine;
        engine.onCameraMode = (mode) => useSettings.getState().set({ cameraMode: mode });
        engine.onContextLost = () => setState('lost');
        let alive = true;
        engine.ready.then(() => {
            if (!alive) return;
            setState('ready');
            onReady?.();
        });
        const unsub = useSettings.subscribe((s) => engine.apply(pick(s)));
        return () => {
            alive = false;
            unsub();
            engine.dispose();
            if (engineRef.current === engine) engineRef.current = null;
            canvas.remove();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [quality, generation]);

    // không có WebGL: vẫn mở giao diện để nghe nhạc
    useEffect(() => {
        if (state === 'error') onReady?.();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state]);

    // khôi phục sau khi trình duyệt thu hồi ngữ cảnh WebGL
    useEffect(() => {
        if (state !== 'lost') return;
        const t = setTimeout(() => {
            setState('loading');
            setGeneration((g) => g + 1);
        }, 1200);
        return () => clearTimeout(t);
    }, [state]);

    return (
        <div ref={wrap} className={`nova-stage ${state === 'ready' ? 'is-ready' : ''}`} aria-hidden="true">
            {state === 'error' && (
                <div className="absolute inset-0 grid place-items-center p-8 text-center">
                    <div className="max-w-md text-sm text-white/70">
                        <p className="mb-2 font-display text-lg tracking-[0.3em] text-white">WEBGL KHÔNG KHẢ DỤNG</p>
                        Trình duyệt hoặc thiết bị này chưa bật WebGL 2 nên không dựng được thế giới 3D. Bạn vẫn có thể nghe nhạc bình thường;
                        hãy thử Chrome, Edge, Firefox hoặc Safari bản mới và bật tăng tốc phần cứng.
                    </div>
                </div>
            )}
        </div>
    );
}
