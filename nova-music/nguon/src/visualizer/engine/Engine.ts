import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { frame, setSensitivity } from '../../audio/analysis';
import { cameraEnergy, configureMotion, HISTORY, HISTORY_RATE, motion, type MotionConfig } from '../../audio/motion';
import { damp } from '../../lib/format';
import { paletteById } from '../../lib/palettes';
import { ticker } from '../../lib/ticker';
import type { CameraMode, ModeId, Quality } from '../../types';
import { Bursts } from './Bursts';
import { CameraRig } from './CameraRig';
import { Core } from './Core';
import { Ground } from './Ground';
import { lerpParams, MODE_PARAMS, MODES, modeIndex, type ModeParams } from './modes';
import { Particles } from './Particles';
import { Sky } from './Sky';
import { AudioTexture, createNoiseTexture, HistoryTexture } from './textures';
import { Voxels } from './Voxels';

export interface EngineSettings {
    mode: ModeId;
    paletteId: string;
    particleAmount: number;
    voxelDensity: number;
    terrainHeight: number;
    bassSensitivity: number;
    beatIntensity: number;
    glowIntensity: number;
    fogDensity: number;
    cameraSpeed: number;
    bloomIntensity: number;
    cameraMode: CameraMode;
    autoRotate: boolean;
    quality: Quality;
    // Smooth Beat Engine
    beatSensitivity: number;
    attackSpeed: number;
    releaseSpeed: number;
    motionSmoothness: number;
    bassIntensity: number;
    waveSpeed: number;
    voxelElasticity: number;
    cameraResponse: number;
    glowResponse: number;
}

const motionConfigOf = (s: EngineSettings): MotionConfig => ({
    attack: s.attackSpeed,
    release: s.releaseSpeed,
    smoothness: s.motionSmoothness,
    bassIntensity: s.bassIntensity,
    bassSensitivity: s.bassSensitivity,
    beatIntensity: s.beatIntensity,
    waveSpeed: s.waveSpeed,
    elasticity: s.voxelElasticity,
    cameraResponse: s.cameraResponse,
    glowResponse: s.glowResponse
});

type Tier = 'high' | 'medium' | 'low';

interface TierSpec {
    dpr: number;
    density: number;
    particles: number;
    bursts: number;
    samples: number;
    coreDetail: number;
}

const TIERS: Record<Tier, TierSpec> = {
    high: { dpr: 1.75, density: 1, particles: 1_500_000, bursts: 3200, samples: 4, coreDetail: 6 },
    medium: { dpr: 1.5, density: 0.6, particles: 700_000, bursts: 2200, samples: 2, coreDetail: 5 },
    low: { dpr: 1.3, density: 0.3, particles: 240_000, bursts: 1400, samples: 0, coreDetail: 4 }
};

/** SwiftShader, llvmpipe, Microsoft Basic Render… = không có GPU thật */
function isSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
    try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch {
        return false;
    }
}

export function detectTier(): Tier {
    const coarse = matchMedia('(pointer: coarse)').matches;
    const small = Math.min(screen.width, screen.height) < 820;
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
    if (coarse && small) return 'low';
    if (cores >= 8 && mem >= 8) return 'high';
    return 'medium';
}

const BASE_FOG = 0.0105;

export interface EngineStats {
    tier: Tier;
    /** đang vẽ bằng CPU (tắt tăng tốc phần cứng) */
    software: boolean;
    voxels: number;
    particles: number;
    particleMax: number;
    dpr: number;
    fps: number;
    bloom: boolean;
}

export class Engine {
    private renderer: THREE.WebGLRenderer;
    private scene = new THREE.Scene();
    private camera: THREE.PerspectiveCamera;
    private composer: EffectComposer | null = null;
    private bloom: UnrealBloomPass | null = null;
    private rig: CameraRig;
    private voxels: Voxels;
    private particles: Particles;
    private bursts: Bursts;
    private core: Core;
    private ground: Ground;
    private sky: Sky;
    private noise: THREE.DataTexture;
    private audioTex = new AudioTexture();
    private histTex = new HistoryTexture(motion.history, HISTORY);
    private U: Record<string, THREE.IUniform>;
    private tier: Tier;
    private spec: TierSpec;
    private s: EngineSettings;
    private unsub: (() => void) | null = null;
    private ro: ResizeObserver;
    private height = 1;
    private dpr = 1;
    private software = false;
    private dprScale = 1;
    private perfParticles = 1;
    private bloomAllowed = true;
    private frameMs = 16;
    /** quay video: khung hình cố định (tỉ lệ + cạnh dài tính bằng pixel), null = theo màn hình */
    private recordFormat: { aspect: number; longSide: number } | null = null;
    /** số khung đã vẽ (bộ quay video chỉ chép khung vừa vẽ xong) */
    renderCount = 0;
    private perfTimer = 0;
    private goodTime = 0;
    private fps = 60;
    private disposed = false;
    // morph
    private modeA = 0;
    private modeB = 0;
    private morph = 0;
    private morphing = false;
    private queued: number | null = null;
    private params: ModeParams = { ...MODE_PARAMS.voxel };
    // âm thanh → hình ảnh (sự kiện từ lớp chuyển động)
    private lastBeat = motion.beatCount;
    private lastWave = motion.waveCount;
    private colorTarget = { a: new THREE.Color(), b: new THREE.Color(), c: new THREE.Color(), fog: new THREE.Color() };
    private pointerWorld = new THREE.Vector3();
    private pointerStrength = 0;
    private pointerActive = 0;
    private raycaster = new THREE.Raycaster();
    private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    private ndc = new THREE.Vector2();
    private densityTimer = 0;

    onCameraMode?: (mode: CameraMode) => void;
    onContextLost?: () => void;
    readonly ready: Promise<void>;

    constructor(
        private canvas: HTMLCanvasElement,
        settings: EngineSettings
    ) {
        THREE.ColorManagement.enabled = false;
        this.s = { ...settings };

        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: false,
            alpha: false,
            stencil: false,
            powerPreference: 'high-performance'
        });
        // trình duyệt tắt tăng tốc phần cứng (vẽ bằng CPU): dùng cấu hình nhẹ nhất ngay từ đầu
        this.software = isSoftwareRenderer(this.renderer.getContext());
        this.tier = settings.quality === 'auto' ? (this.software ? 'low' : detectTier()) : (settings.quality as Tier);
        this.spec = TIERS[this.tier];
        if (this.software && settings.quality === 'auto') {
            this.dprScale = 0.6;
            this.perfParticles = 0.3;
            this.bloomAllowed = false;
        }
        this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        this.renderer.toneMapping = THREE.NoToneMapping;
        this.renderer.setClearColor(0x000000, 1);

        this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1500);
        this.camera.position.set(30, 16, 30);

        this.noise = createNoiseTexture(256);
        const pal = paletteById(settings.paletteId);
        this.U = {
            uTime: { value: 0 },
            uFlow: { value: 0 },
            uSpin: { value: 0 },
            uLineFlow: { value: 0 },
            uSparkT: { value: 0 },
            uBass: { value: 0 },
            uBassL: { value: 0 },
            uMid: { value: 0 },
            uTreble: { value: 0 },
            uLevel: { value: 0 },
            uBeat: { value: 0 },
            uHeight: { value: settings.terrainHeight },
            uGlow: { value: settings.glowIntensity },
            uFogDensity: { value: BASE_FOG },
            uCoreLight: { value: 1 },
            uColA: { value: new THREE.Color(pal.colors[0]) },
            uColB: { value: new THREE.Color(pal.colors[1]) },
            uColC: { value: new THREE.Color(pal.colors[2]) },
            uFogColor: { value: new THREE.Color(pal.fog) },
            uCorePos: { value: new THREE.Vector3(0, 7, 0) },
            uPointer: { value: new THREE.Vector3(0, 0, 0) },
            uAudio: { value: this.audioTex.texture },
            uNoise: { value: this.noise },
            // sóng năng lượng: dùng chung mảng với lớp chuyển động
            uWaveT: { value: motion.waveT },
            uWaveA: { value: motion.waveA },
            uWaveSpeed: { value: 24 },
            uWaveRise: { value: 0.1 },
            uElastic: { value: settings.voxelElasticity },
            uGlowResp: { value: settings.glowResponse },
            uHist: { value: this.histTex.texture },
            uHistHead: { value: 0 },
            uHistRate: { value: HISTORY_RATE / HISTORY },
            uPropSpeed: { value: 24 },
            uJitter: { value: 0.08 },
            uModeA: { value: 0 },
            uModeB: { value: 0 },
            uMorph: { value: 0 },
            uMorphLift: { value: 1.6 },
            uPointScale: { value: 500 },
            uPixelRatio: { value: 1 }
        };
        this.setPaletteTarget(settings.paletteId);

        const m = modeIndex(settings.mode);
        this.modeA = this.modeB = m;
        this.U.uModeA.value = this.U.uModeB.value = m;
        this.params = { ...MODE_PARAMS[settings.mode] };

        this.sky = new Sky(this.U);
        this.ground = new Ground(this.U);
        this.voxels = new Voxels(this.U, this.effectiveDensity());
        this.particles = new Particles(this.U, this.spec.particles);
        this.bursts = new Bursts(this.U, this.spec.bursts);
        this.core = new Core(this.U, this.spec.coreDetail);
        this.scene.add(this.sky.mesh, this.ground.floor, this.ground.ceiling, this.voxels.mesh, this.particles.points, this.bursts.points, this.core.group);
        this.applyParticleCount();

        this.rig = new CameraRig(this.camera, canvas);
        this.rig.mode = settings.cameraMode;
        this.rig.controls.enableZoom = settings.cameraMode === 'orbit';
        this.rig.autoRotate = settings.autoRotate;
        this.rig.speed = settings.cameraSpeed;
        this.rig.onUserOrbit = () => this.onCameraMode?.('orbit');
        setSensitivity(settings.beatSensitivity);
        configureMotion(motionConfigOf(settings));

        this.setupComposer();
        this.ro = new ResizeObserver(() => this.resize());
        this.ro.observe(canvas.parentElement ?? canvas);
        this.resize();

        canvas.addEventListener('webglcontextlost', this.onLost);
        window.addEventListener('pointermove', this.onPointer, { passive: true });
        window.addEventListener('pointerleave', this.onPointerLeave);

        // biên dịch shader trước khi hiện, tránh khựng khung đầu tiên
        this.ready = this.renderer
            .compileAsync(this.scene, this.camera)
            .catch(() => undefined)
            .then(() => {
                if (this.disposed) return;
                this.unsub = ticker.add((dt, t) => this.tick(dt, t), 0);
            });
    }

    /* ---------------- thiết lập ---------------- */

    private effectiveDensity() {
        return Math.max(0.12, Math.min(1.6, this.spec.density * this.s.voxelDensity));
    }

    private applyParticleCount() {
        this.particles.setCount(this.spec.particles * this.s.particleAmount * this.perfParticles);
    }

    private disposeComposer() {
        if (!this.composer) return;
        for (const pass of this.composer.passes) pass.dispose();
        this.composer.dispose();
        this.composer = null;
        this.bloom = null;
    }

    private setupComposer() {
        this.disposeComposer();
        if (!this.bloomAllowed || this.s.bloomIntensity <= 0.001) return;
        const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.spec.samples });
        const composer = new EffectComposer(this.renderer, rt);
        composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.7, 0.5, 0.72);
        composer.addPass(this.bloom);
        composer.addPass(new OutputPass());
        this.composer = composer;
        this.resize();
    }

    private resize() {
        const el = this.canvas.parentElement ?? this.canvas;
        let w = Math.max(1, el.clientWidth);
        let h = Math.max(1, el.clientHeight);
        let dpr = Math.min(window.devicePixelRatio || 1, this.spec.dpr) * this.dprScale;
        const rec = this.recordFormat;
        if (rec) {
            // khung quay nằm gọn giữa màn hình (CSS object-fit: contain), độ phân giải theo khung video chứ không theo màn hình
            if (w / h > rec.aspect) w = Math.max(1, Math.round(h * rec.aspect));
            else h = Math.max(1, Math.round(w / rec.aspect));
            dpr = Math.min(3, Math.max(0.5, rec.longSide / Math.max(w, h)));
        }
        this.height = h;
        this.dpr = dpr;
        this.renderer.setPixelRatio(dpr);
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        if (this.composer) {
            this.composer.setPixelRatio(dpr);
            this.composer.setSize(w, h);
        }
        this.U.uPixelRatio.value = dpr;
    }

    private setPaletteTarget(id: string) {
        const p = paletteById(id);
        this.colorTarget.a.set(p.colors[0]);
        this.colorTarget.b.set(p.colors[1]);
        this.colorTarget.c.set(p.colors[2]);
        this.colorTarget.fog.set(p.fog);
    }

    /** Áp dụng cài đặt mới — chỉ thay phần thay đổi */
    apply(next: EngineSettings) {
        const prev = this.s;
        this.s = { ...next };
        if (next.mode !== prev.mode) this.setMode(next.mode);
        if (next.paletteId !== prev.paletteId) this.setPaletteTarget(next.paletteId);
        if (next.particleAmount !== prev.particleAmount) this.applyParticleCount();
        if (next.voxelDensity !== prev.voxelDensity) {
            // dựng lại bộ đệm khi người dùng dừng kéo (tránh dựng liên tục)
            clearTimeout(this.densityTimer);
            this.densityTimer = window.setTimeout(() => !this.disposed && this.voxels.setDensity(this.effectiveDensity()), 180);
        }
        if (next.cameraMode !== prev.cameraMode) this.rig.setMode(next.cameraMode);
        this.rig.autoRotate = next.autoRotate;
        this.rig.speed = next.cameraSpeed;
        if (next.beatSensitivity !== prev.beatSensitivity) setSensitivity(next.beatSensitivity);
        configureMotion(motionConfigOf(next));
        if ((next.bloomIntensity <= 0.001) !== (prev.bloomIntensity <= 0.001)) this.setupComposer();
    }

    private setMode(id: ModeId) {
        const idx = modeIndex(id);
        if (this.morphing) {
            this.queued = idx === this.modeB ? null : idx;
            return;
        }
        if (idx === this.modeA) return;
        this.modeB = idx;
        this.morph = 0;
        this.morphing = true;
        this.U.uModeB.value = idx;
    }

    /* ---------------- tương tác chuột ---------------- */

    private onPointer = (e: PointerEvent) => {
        const r = this.canvas.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * 2 - 1;
        const y = -((e.clientY - r.top) / r.height) * 2 + 1;
        this.ndc.set(x, y);
        this.rig.setPointer(x, y);
        this.pointerActive = 1;
    };

    private onPointerLeave = () => {
        this.rig.setPointer(0, 0);
        this.pointerActive = 0;
    };

    private onLost = (e: Event) => {
        e.preventDefault();
        this.unsub?.();
        this.unsub = null;
        this.onContextLost?.();
    };

    /* ---------------- vòng vẽ ---------------- */

    private tick(dt: number, time: number) {
        const U = this.U;
        const m = motion; // chỉ đọc giá trị đã qua lớp chuyển động — không dùng âm thanh thô
        const s = this.s;
        const gr = s.glowResponse;

        // chuyển động âm thanh → uniform
        U.uTime.value = time;
        U.uBass.value = m.bass;
        U.uBassL.value = m.lift;
        U.uMid.value = m.mid;
        U.uTreble.value = m.treble;
        U.uLevel.value = m.energy;
        // đường bao beat giờ có SUSTAIN (không rơi về 0 giữa hai nhịp) → ×0,7 để độ sáng trung bình
        // của lõi, quầng sáng, cột sáng và bloom giữ như trước, chỉ có hình dạng là mượt hơn
        const beatGlow = m.pulse * 0.7;
        U.uBeat.value = beatGlow;
        U.uHeight.value = s.terrainHeight;
        U.uGlow.value = s.glowIntensity;
        U.uGlowResp.value = gr;
        U.uElastic.value = s.voxelElasticity;
        U.uFlow.value += dt * (0.22 + m.energy * 1.25 + m.bass * 0.3);
        U.uSpin.value += dt * (0.04 + m.energy * 0.32);
        U.uLineFlow.value += dt * (0.3 + m.treble * 5.0);
        U.uSparkT.value += dt * (0.5 + m.treble * 3.2);
        this.audioTex.update(m.spectrum, frame.waveform);

        // lịch sử chuyển động: "hiện tại" nằm giữa hai mẫu gần nhất → lan truyền liên tục theo thời gian
        this.histTex.update();
        U.uHistHead.value = (m.historyHead - 0.5 + m.historyFrac) / HISTORY;
        U.uPropSpeed.value = m.propSpeed;
        U.uWaveSpeed.value = m.propSpeed;
        U.uWaveRise.value = 0.14 + (1 - s.attackSpeed) * 0.14;
        U.uJitter.value = 0.03 + s.motionSmoothness * 0.09;

        // beat → hạt năng lượng; bass mạnh → sóng năng lượng lan từ tâm + vòng hạt toả theo sóng
        const corePos = U.uCorePos.value as THREE.Vector3;
        if (m.waveCount !== this.lastWave) {
            this.lastWave = m.waveCount;
            const st = m.lastWaveStrength;
            this.bursts.spawn((90 + 200 * st) * s.beatIntensity * this.perfParticles, corePos, 0.8 + st * 0.6, time);
            this.bursts.spawnRing((50 + 130 * st) * Math.min(1.6, s.bassIntensity) * this.perfParticles, m.propSpeed, time);
        } else if (m.beatCount !== this.lastBeat) {
            this.bursts.spawn((25 + 70 * m.lastBeatStrength) * s.beatIntensity * this.perfParticles, corePos, 0.55, time);
        }
        this.lastBeat = m.beatCount;

        // morph giữa các chế độ
        if (this.morphing) {
            this.morph = Math.min(1, this.morph + dt / 2.6);
            if (this.morph >= 1) {
                this.modeA = this.modeB;
                this.morph = 0;
                this.morphing = false;
                U.uModeA.value = this.modeA;
                if (this.queued !== null && this.queued !== this.modeA) {
                    const q = this.queued;
                    this.queued = null;
                    this.setMode(MODES[q].id);
                }
                this.queued = null;
            }
        }
        U.uMorph.value = this.morph;
        const e = this.morph * this.morph * (3 - 2 * this.morph);
        lerpParams(MODE_PARAMS[MODES[this.modeA].id], MODE_PARAMS[MODES[this.modeB].id], this.morphing ? e : 0, this.params);
        const p = this.params;

        // màu chuyển mượt
        const k = damp(dt, 0.45);
        (U.uColA.value as THREE.Color).lerp(this.colorTarget.a, k);
        (U.uColB.value as THREE.Color).lerp(this.colorTarget.b, k);
        (U.uColC.value as THREE.Color).lerp(this.colorTarget.c, k);
        (U.uFogColor.value as THREE.Color).lerp(this.colorTarget.fog, k);

        // lõi năng lượng: bass mạnh → ánh cyan bùng lên rồi dịu dần (đường bao + lò xo của lớp chuyển động)
        corePos.set(0, p.coreY, 0);
        U.uCoreLight.value = (0.5 + (m.energy * 0.7 + m.lift * 0.6) * gr + m.glow * 0.8) * p.coreLight * s.glowIntensity;
        this.core.update(p.coreY, p.coreSize, m.core, p.pillar);
        U.uFogDensity.value = BASE_FOG * s.fogDensity * p.fog;
        this.ground.set(p.floor, p.grid, p.pulses, p.ceil);
        this.sky.params.uStars.value = p.stars;
        this.sky.params.uNebula.value = p.nebula;

        // con trỏ chiếu xuống mặt đất → khối gần con trỏ nhô lên và sáng
        this.pointerStrength += (this.pointerActive - this.pointerStrength) * damp(dt, 0.4);
        this.pointerActive *= Math.exp(-dt / 1.6);
        if (this.pointerStrength > 0.01) {
            this.raycaster.setFromCamera(this.ndc, this.camera);
            if (this.raycaster.ray.intersectPlane(this.plane, this.pointerWorld)) {
                (U.uPointer.value as THREE.Vector3).set(this.pointerWorld.x, this.pointerWorld.z, this.pointerStrength * 0.9);
            }
        } else (U.uPointer.value as THREE.Vector3).z = 0;

        // camera: tốc độ theo năng lượng (làm mượt rất chậm), rung nhẹ khi bass mạnh, zoom nhẹ theo beat
        this.rig.update(dt, p, cameraEnergy(), frame.playing, m);
        this.sky.follow(this.camera);
        U.uPointScale.value = (this.height * this.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2));

        // vẽ
        if (this.composer && this.bloom) {
            this.bloom.strength = 0.6 * s.bloomIntensity * (1 + (beatGlow * 0.45 + m.bass * 0.15) * gr);
            this.composer.render(dt);
        } else this.renderer.render(this.scene, this.camera);
        this.renderCount++;

        this.adapt(dt);
    }

    /** Tự hạ / nâng chất lượng theo thời gian khung hình (chế độ Tự động) */
    private adapt(dt: number) {
        this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
        this.fps = 1000 / Math.max(1, this.frameMs);
        if (this.s.quality !== 'auto') return;
        this.perfTimer += dt;
        if (this.perfTimer < 1.5) return;
        this.perfTimer = 0;
        if (this.frameMs > 26) {
            this.goodTime = 0;
            if (this.dprScale > 0.6) {
                this.dprScale = Math.max(0.6, this.dprScale - 0.15);
                this.resize();
            } else if (this.perfParticles > 0.3) {
                this.perfParticles = Math.max(0.3, this.perfParticles * 0.7);
                this.applyParticleCount();
            } else if (this.bloomAllowed) {
                this.bloomAllowed = false;
                this.setupComposer();
            }
        } else if (this.frameMs < 14.5) {
            this.goodTime += 1.5;
            if (this.goodTime >= 6) {
                this.goodTime = 0;
                if (!this.bloomAllowed) {
                    this.bloomAllowed = true;
                    this.setupComposer();
                } else if (this.perfParticles < 1) {
                    this.perfParticles = Math.min(1, this.perfParticles / 0.7);
                    this.applyParticleCount();
                } else if (this.dprScale < 1) {
                    this.dprScale = Math.min(1, this.dprScale + 0.1);
                    this.resize();
                }
            }
        } else this.goodTime = 0;
    }

    get stats(): EngineStats {
        return {
            tier: this.tier,
            software: this.software,
            voxels: this.voxels.count,
            particles: this.particles.count,
            particleMax: this.spec.particles,
            dpr: this.dpr,
            fps: this.fps,
            bloom: !!this.composer
        };
    }

    get domElement(): HTMLCanvasElement {
        return this.canvas;
    }

    /** Bật / tắt khung hình cố định để quay video. Trả về kích thước khung video (số chẵn cho H.264). */
    setRecordFormat(format: { aspect: number; longSide: number } | null): { width: number; height: number } | null {
        this.recordFormat = format;
        this.canvas.style.objectFit = format ? 'contain' : '';
        this.resize();
        if (!format) return null;
        const even = (v: number) => Math.max(2, Math.round(v / 2) * 2);
        return format.aspect >= 1
            ? { width: even(format.longSide), height: even(format.longSide / format.aspect) }
            : { width: even(format.longSide * format.aspect), height: even(format.longSide) };
    }

    /** đạo diễn tự động đổi góc máy (xem CameraRig.cut) */
    cameraCut(jump: number, hard: boolean): boolean {
        return this.rig.cut(jump, hard);
    }

    get currentMode(): ModeId {
        return MODES[this.morphing ? this.modeB : this.modeA].id;
    }

    dispose() {
        this.disposed = true;
        clearTimeout(this.densityTimer);
        this.unsub?.();
        this.ro.disconnect();
        this.canvas.removeEventListener('webglcontextlost', this.onLost);
        window.removeEventListener('pointermove', this.onPointer);
        window.removeEventListener('pointerleave', this.onPointerLeave);
        this.rig.dispose();
        this.voxels.dispose();
        this.particles.dispose();
        this.bursts.dispose();
        this.core.dispose();
        this.ground.dispose();
        this.sky.dispose();
        this.noise.dispose();
        this.audioTex.dispose();
        this.histTex.dispose();
        this.disposeComposer();
        this.renderer.dispose();
    }
}
