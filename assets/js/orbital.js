/* =====================================================================
   COSMIC ORBITAL SYSTEM — hệ vành đai vũ trụ 3D (Three.js)
   ---------------------------------------------------------------------
   Lõi kim loại titan + quầng sáng lạnh, các vành đai kim loại & dải sáng
   nghiêng theo nhiều hướng, điểm sáng chạy dọc quỹ đạo kéo theo vệt sáng,
   bụi vũ trụ, khối hình học trôi phía sau và một lớp tinh vân rất mờ.

   API (dùng trong main.js):
     const orbit = createOrbital(canvas, { theme, reducedMotion, lowPower, onFrame })
     orbit.ready            → Promise, xong khi khung hình đầu tiên đã vẽ
     orbit.setStage(s)      → s = 0 (Hero) … 5 (Liên hệ), số thực theo vị trí cuộn
     orbit.setPointer(x, y) → con trỏ chuẩn hoá −1…1
     orbit.setTheme('dark' | 'light')
     orbit.setFocus(y, endY, x) → tâm hệ ở đầu và cuối trang (toạ độ −1…1)
     orbit.setPaused(on)    → tạm dừng chuyển động, vẫn cho cuộn và đổi giao diện
     orbit.pick(x, y)       → điểm sáng / lõi dưới con trỏ (toạ độ màn hình), hoặc null
     orbit.setHover(id)     → làm nổi điểm sáng đang được trỏ, thời gian chậm lại để dễ bấm
     orbit.beaconScreen(id) → toạ độ màn hình của một điểm sáng
     orbit.pulse()          → lõi loé sáng (dùng cho bất ngờ π)
   ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

/* ---------- Bảng màu theo giao diện ---------- */
const THEMES = {
    dark: {
        clear: 0x080913,
        exposure: 1.0,
        bloom: true,
        envRoom: 0x040405,
        envFill: 0.55,
        core: 0x9a9ca3,
        streak: [1.0, 0.84, 0.58],
        streakGain: 2.6,
        light: { additive: true, gain: 1.0 },
        dustA: 0xcfdcec,
        dustB: 0xe9d6ab,
        dustOpacity: 0.9,
        band: [1.0, 0.72, 0.41],
        bandOpacity: 0.31,
        solids: 0xb9c0c9,
        solidsOpacity: 0.08,
        sat: 0xfff4de,
        beacon: 0xf6dca2,
        nebula: true,
        halo: true
    },
    light: {
        clear: 0xf3efe7,
        exposure: 1.05,
        bloom: false,
        envRoom: 0xbdb8ae,
        envFill: 1.4,
        core: 0xe2e3e6, // bạc sáng: chữ tối ở Hero vẫn đọc rõ khi nằm trên lõi
        streak: [0.55, 0.40, 0.16],
        streakGain: 1.4,
        light: { additive: false, gain: 0.9 },
        dustA: 0x5d5a54,
        dustB: 0x9a7a3e,
        dustOpacity: 0.55,
        band: [0.42, 0.34, 0.20],
        bandOpacity: 0.22,
        solids: 0x5a5852,
        solidsOpacity: 0.16,
        sat: 0x8a6a2e,
        beacon: 0x7d5f29,
        nebula: false,
        halo: false
    }
};

/* ---------- Cấu hình các vành đai ----------
   r: bán kính · tube: độ dày · kind: metal (kim loại) | light (dải sáng) | band (vành bụi phẳng)
   tilt: [nghiêng X, nghiêng Z] · precess: tốc độ xoay của mặt phẳng quỹ đạo quanh trục đứng
   streak: tốc độ điểm sáng chạy dọc vòng (vòng/giây) · sats: số điểm sáng · arc: tỉ lệ cung (1 = vòng kín) */
const RINGS = [
    { kind: 'metal', r: 1.62, tube: 0.017, color: 0xd9bf88, rough: 0.2, tilt: [0.06, 0.0], precess: 0.018, streak: 0.055, sats: 1, phase: 0.1 },
    { kind: 'metal', r: 2.06, tube: 0.006, color: 0xc9ced6, rough: 0.16, tilt: [0.66, 0.3], precess: -0.032, streak: 0.04, sats: 2, phase: 1.7 },
    { kind: 'metal', r: 2.56, tube: 0.024, color: 0xe9e6e0, rough: 0.12, tilt: [-0.34, -0.44], precess: 0.014, streak: 0.03, sats: 1, phase: 3.1 },
    { kind: 'light', r: 3.05, tube: 0.0036, color: 0xcfe0f5, tilt: [1.14, 0.12], precess: 0.024, streak: 0.048, sats: 1, phase: 0.6 },
    { kind: 'metal', r: 3.5, tube: 0.009, color: 0xbfc4cb, rough: 0.24, tilt: [0.24, 0.88], precess: -0.011, streak: 0.022, sats: 0, phase: 2.2, arc: 0.76, spin: 0.045 },
    { kind: 'band', inner: 3.86, outer: 4.46, tilt: [0.02, -0.06], precess: 0.006, phase: 0.0 },
    { kind: 'light', r: 4.92, tube: 0.003, color: 0xe6d3a8, tilt: [0.1, -0.22], precess: 0.007, streak: 0.016, sats: 2, phase: 4.0 }
];

/* ---------- Khung hình theo từng khu vực khi cuộn ----------
   x, y: vị trí · rx, rz: góc nghiêng cả hệ · s: tỉ lệ · dim: độ mờ của canvas (0 = rõ nhất) */
const STAGES = [
    { x: 0.0, y: 0.0, rx: 0.42, rz: 0.0, s: 0.8, dim: 0.0 }, // Hero
    { x: 3.5, y: 0.3, rx: 1.0, rz: -0.2, s: 0.72, dim: 0.5 }, // Giới thiệu
    { x: -4.3, y: 0.0, rx: 1.36, rz: 0.26, s: 0.9, dim: 0.68 }, // Sở thích
    { x: 4.3, y: 0.4, rx: 1.28, rz: -0.12, s: 0.8, dim: 0.66 }, // Kỹ năng
    { x: 0.0, y: -0.2, rx: 1.5, rz: 0.04, s: 1.5, dim: 0.74 }, // Dự án
    { x: 0.0, y: 0.0, rx: 0.5, rz: -0.06, s: 0.43, dim: 0.18 } // Liên hệ: lõi nằm sau nút "Kết nối"
];

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const dampTo = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const smooth = (t) => t * t * (3 - 2 * t);

/* =====================================================================
   Kết cấu (texture) vẽ bằng canvas — không cần tải file ảnh
   ===================================================================== */
function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.12, 'rgba(255,255,255,0.75)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.16)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* Bề mặt "hành tinh kim loại": các dải vĩ độ chải xước + vệt nhiễu nhẹ để thấy được chuyển động quay */
function coreTextures(rand, hi) {
    // 2048 × 1024 trên máy mạnh: bề mặt lõi vẫn sắc ở màn hình 4K
    const W = hi ? 2048 : 1024, H = W / 2;
    const col = document.createElement('canvas');
    const rough = document.createElement('canvas');
    col.width = rough.width = W;
    col.height = rough.height = H;
    const gc = col.getContext('2d');
    const gr = rough.getContext('2d');
    for (let y = 0; y < H; y++) {
        const lat = y / H;
        const band = Math.sin(lat * 46) * 0.5 + Math.sin(lat * 131 + 1.3) * 0.3 + (rand() - 0.5) * 0.35;
        const v = 176 + band * 16;
        gc.fillStyle = `rgb(${v | 0},${(v - 1) | 0},${(v - 3) | 0})`;
        gc.fillRect(0, y, W, 1);
        const rv = 128 + band * 22;
        gr.fillStyle = `rgb(${rv | 0},${rv | 0},${rv | 0})`;
        gr.fillRect(0, y, W, 1);
    }
    // vài đường khắc mảnh theo kinh độ — giúp nhận ra lõi đang tự quay
    for (let i = 0; i < 6; i++) {
        const x = (i / 6) * W + rand() * 20;
        gc.fillStyle = 'rgba(255,250,240,0.035)';
        gc.fillRect(x, 0, 1, H);
    }
    // đường xích đạo màu champagne rất mảnh
    gc.fillStyle = 'rgba(232,206,150,0.55)';
    gc.fillRect(0, H / 2 - H / 256, W, (1.5 * H) / 256);
    gr.fillStyle = 'rgb(40,40,40)';
    gr.fillRect(0, H / 2 - H / 256, W, (1.5 * H) / 256);

    const map = new THREE.CanvasTexture(col);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const roughMap = new THREE.CanvasTexture(rough);
    return { map, roughMap };
}

/* Bộ tạo số ngẫu nhiên có hạt giống — bố cục giống nhau mỗi lần mở trang */
function mulberry32(seed) {
    return function () {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* Môi trường phản chiếu: căn phòng tối với vài tấm đèn dải — kim loại có điểm sáng sắc nét, sang trọng */
function buildEnvScene(theme) {
    const p = THEMES[theme];
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: p.envRoom, side: THREE.BackSide })));
    const panel = (w, h, color, k, pos) => {
        const m = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })
        );
        m.position.set(pos[0], pos[1], pos[2]);
        m.lookAt(0, 0, 0);
        s.add(m);
    };
    panel(16, 1.1, 0xffffff, 7, [0, 10, 5]); // dải đèn lạnh trên cao
    panel(1.0, 12, 0xf1dcb0, 4.5, [-11, 1, 4]); // dải champagne bên trái
    panel(7, 7, 0xbcd2ea, 1.6, [9, -1, -7]); // ánh sáng lạnh phía sau
    panel(1.4, 9, 0xffffff, 2.2, [10, 2, 6]); // viền sáng bên phải
    panel(22, 4, 0xffffff, p.envFill * 0.5, [0, -11, 0]); // ánh sáng dội từ dưới
    if (theme === 'light') panel(26, 26, 0xf6f1e8, 1.1, [0, 0, 18]);
    return s;
}

/* Môi trường phản chiếu "studio tối" dùng chung cho các cảnh 3D khác (math3d.js) */
export function createStudioEnvironment(renderer, theme = 'dark') {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = buildEnvScene(theme);
    const rt = pmrem.fromScene(envScene, 0.035);
    envScene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
    });
    pmrem.dispose();
    return rt;
}

/* Chòm sao chữ ký "NHN": các sao đặt dọc nét chữ (toạ độ trong hộp cao 1),
   nối nhau theo nét. Trả về sao [x, y, làSaoLớn] và các cặp chỉ số để vẽ đường nối. */
function buildConstellation(rand) {
    const N = [[[0, 0], [0, 1], [0.62, 0], [0.62, 1]]];
    const H = [[[0, 0], [0, 1]], [[0, 0.5], [0.62, 0.5]], [[0.62, 0], [0.62, 1]]];
    const letters = [[N, 0], [H, 1.0], [N, 2.0]];
    const stars = [];
    const segs = [];
    const indexOf = (x, y, big) => {
        const found = stars.findIndex((s) => Math.hypot(s[0] - x, s[1] - y) < 0.04);
        if (found >= 0) {
            if (big) stars[found][2] = true;
            return found;
        }
        stars.push([x, y, big]);
        return stars.length - 1;
    };
    letters.forEach(([strokes, ox]) =>
        strokes.forEach((poly) => {
            let prev = null;
            for (let i = 0; i < poly.length - 1; i++) {
                const [x0, y0] = poly[i];
                const [x1, y1] = poly[i + 1];
                const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 0.22));
                for (let k = i === 0 ? 0 : 1; k <= n; k++) {
                    const t = k / n;
                    const corner = k === 0 || k === n;
                    const j = corner ? 0 : 0.03; // sao giữa nét lệch nhẹ cho tự nhiên
                    const idx = indexOf(ox + x0 + (x1 - x0) * t + (rand() - 0.5) * j, y0 + (y1 - y0) * t + (rand() - 0.5) * j, corner);
                    if (prev !== null && prev !== idx) segs.push([prev, idx]);
                    prev = idx;
                }
            }
        })
    );
    return { stars, segs, width: 2.62 };
}

/* =====================================================================
   Ánh sáng theo buổi trong ngày (giờ địa phương của người xem)
   key: đèn chính · rim: đèn viền · halo: quầng lõi · streak: vệt sáng trên vòng
   ===================================================================== */
const SKY = [
    { h: 0, key: 0x8fa9e6, ki: 1.0, rim: 0x6f8fe0, ri: 2.6, halo: 0x86b0ff, streak: [0.72, 0.84, 1.0], neb: 0x8fa6d8 }, // đêm sâu
    { h: 4.5, key: 0x9ea6e8, ki: 1.0, rim: 0x8f86e0, ri: 2.3, halo: 0x9fa2ff, streak: [0.82, 0.8, 1.0], neb: 0x9a96d6 }, // trước rạng đông
    { h: 6, key: 0xffb59a, ki: 1.5, rim: 0xc0a6ff, ri: 2.0, halo: 0xffb8a0, streak: [1.0, 0.76, 0.62], neb: 0xd9a2a8 }, // bình minh hồng đào
    { h: 8.5, key: 0xffe2bf, ki: 1.6, rim: 0xcfe0ff, ri: 2.0, halo: 0xf2dcc0, streak: [1.0, 0.86, 0.6], neb: 0xc8b49c }, // buổi sáng
    { h: 12.5, key: 0xfff6e8, ki: 1.8, rim: 0xdfeaff, ri: 1.8, halo: 0xe8ecf2, streak: [1.0, 0.92, 0.72], neb: 0xb8bcc8 }, // ban trưa
    { h: 16, key: 0xffd9a0, ki: 1.6, rim: 0xd8d0ff, ri: 1.9, halo: 0xf4d2a0, streak: [1.0, 0.82, 0.52], neb: 0xc8a888 }, // chiều
    { h: 18, key: 0xffa45c, ki: 1.6, rim: 0xff8a7a, ri: 2.2, halo: 0xffa070, streak: [1.0, 0.66, 0.4], neb: 0xd08a70 }, // hoàng hôn hổ phách
    { h: 20, key: 0xb7a0ff, ki: 1.2, rim: 0x7f9cff, ri: 2.5, halo: 0xa898ff, streak: [0.86, 0.78, 1.0], neb: 0x9a8ed8 }, // buổi tối tím than
    { h: 22.5, key: 0x93aae8, ki: 1.05, rim: 0x6f8fe0, ri: 2.6, halo: 0x8ab2ff, streak: [0.74, 0.85, 1.0], neb: 0x8fa6d8 }, // đêm
    { h: 24, key: 0x8fa9e6, ki: 1.0, rim: 0x6f8fe0, ri: 2.6, halo: 0x86b0ff, streak: [0.72, 0.84, 1.0], neb: 0x8fa6d8 }
];
const _ca = new THREE.Color(), _cb = new THREE.Color();
function skyAt(hour, out) {
    let i = 0;
    while (i < SKY.length - 2 && hour >= SKY[i + 1].h) i++;
    const a = SKY[i], b = SKY[i + 1];
    let t = (hour - a.h) / (b.h - a.h);
    t = t * t * (3 - 2 * t);
    const mix = (ka, kb, target) => target.copy(_ca.set(ka)).lerp(_cb.set(kb), t);
    mix(a.key, b.key, out.key);
    mix(a.rim, b.rim, out.rim);
    mix(a.halo, b.halo, out.halo);
    mix(a.neb, b.neb, out.neb);
    out.ki = a.ki + (b.ki - a.ki) * t;
    out.ri = a.ri + (b.ri - a.ri) * t;
    out.streak.setRGB(
        a.streak[0] + (b.streak[0] - a.streak[0]) * t,
        a.streak[1] + (b.streak[1] - a.streak[1]) * t,
        a.streak[2] + (b.streak[2] - a.streak[2]) * t
    );
    return out;
}

/* =====================================================================
   VŨ TRỤ SÂU: tinh vân shader, sao theo nhiệt độ, sao có tia nhiễu xạ,
   thiên hà xoắn ốc, sao băng, vành tiểu hành tinh
   ===================================================================== */

/* Tinh vân + dải Ngân Hà: vẽ bằng shader (fbm + uốn miền) MỘT LẦN vào texture độ phân giải cao */
function bakeNebula(renderer, w, h, seed, octaves = 7) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    const mat = new THREE.ShaderMaterial({
        uniforms: { uSeed: { value: seed }, uAspect: { value: w / h } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: /* glsl */ `
            precision highp float;
            uniform float uSeed; uniform float uAspect;
            varying vec2 vUv;
            float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21) + uSeed); p += dot(p, p + 45.32); return fract(p.x * p.y); }
            float noise(vec2 p) {
                vec2 i = floor(p), f = fract(p);
                vec2 u = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
            }
            float fbm(vec2 p) {
                float v = 0.0, a = 0.5;
                mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
                for (int i = 0; i < ${octaves}; i++) { v += a * noise(p); p = r * p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
                return v;
            }
            void main() {
                vec2 p = vec2(vUv.x * uAspect, vUv.y) * 2.4;
                vec2 q = vec2(fbm(p + 0.3), fbm(p + vec2(5.2, 1.3)));
                vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2)), fbm(p + 3.0 * q + vec2(8.3, 2.8)));
                float n = fbm(p + 2.4 * r);
                // dải Ngân Hà chạy chéo + các vệt bụi tối cắt ngang
                float along = (vUv.y - 0.5) - (vUv.x - 0.5) * 0.62;
                float d = along * 4.6 + (n - 0.5) * 0.9;
                float band = exp(-d * d);
                float lanes = smoothstep(0.52, 0.78, fbm(p * 3.1 + r * 1.6));
                vec3 deep = vec3(0.04, 0.16, 0.56);
                vec3 violet = vec3(0.30, 0.12, 0.58);
                vec3 warm = vec3(0.42, 0.30, 0.18);
                vec3 col = mix(deep, violet, smoothstep(0.35, 0.75, r.x));
                col = mix(col, warm, smoothstep(0.55, 0.95, q.y) * 0.6);
                float cloud = pow(smoothstep(0.28, 0.95, n), 2.2);
                vec3 neb = col * cloud * 0.55;
                vec3 milky = mix(vec3(0.55, 0.6, 0.72), vec3(0.85, 0.75, 0.6), smoothstep(0.3, 0.8, n));
                neb += milky * band * (0.12 + 0.3 * n) * (1.0 - lanes * 0.8);
                // hạt mịn của muôn vàn sao xa không phân giải được
                float grain = pow(hash(gl_FragCoord.xy * 0.731), 70.0) * band * band * 0.9;
                neb += vec3(grain);
                neb *= vec3(0.20, 0.27, 0.48);
                // tối dần ra rìa
                vec2 c = vUv - 0.5;
                neb *= 1.0 - smoothstep(0.35, 0.78, length(c * vec2(1.0, 1.25)));
                gl_FragColor = vec4(neb + vec3(0.003, 0.004, 0.014), 1.0);
            }`,
        depthTest: false,
        depthWrite: false
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    const sc = new THREE.Scene();
    sc.add(quad);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(sc, cam);
    renderer.setRenderTarget(prev);
    quad.geometry.dispose();
    mat.dispose();
    rt.texture.generateMipmaps = false;
    return rt;
}

/* Màu sao theo nhiệt độ (xanh trắng → trắng → vàng → cam → đỏ), kèm tỉ lệ xuất hiện */
const STAR_TEMPS = [
    [0.12, [0.66, 0.78, 1.0]],
    [0.3, [0.86, 0.9, 1.0]],
    [0.58, [1.0, 0.98, 0.94]],
    [0.8, [1.0, 0.9, 0.72]],
    [0.94, [1.0, 0.76, 0.52]],
    [1.0, [1.0, 0.6, 0.45]]
];
function starColor(rand) {
    const x = rand();
    return STAR_TEMPS.find(([p]) => x <= p)[1];
}

/* Sao sáng có 4 tia nhiễu xạ (như ảnh chụp qua kính thiên văn) */
function spikeTexture() {
    const S = 256, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const m = S / 2;
    const core = g.createRadialGradient(m, m, 0, m, m, m);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(0.05, 'rgba(255,255,255,0.9)');
    core.addColorStop(0.16, 'rgba(255,255,255,0.22)');
    core.addColorStop(0.45, 'rgba(255,255,255,0.04)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = core;
    g.fillRect(0, 0, S, S);
    const spike = (angle, len, width, alpha) => {
        g.save();
        g.translate(m, m);
        g.rotate(angle);
        const lg = g.createLinearGradient(-len, 0, len, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = lg;
        g.beginPath();
        g.moveTo(-len, 0);
        g.lineTo(0, -width);
        g.lineTo(len, 0);
        g.lineTo(0, width);
        g.closePath();
        g.fill();
        g.restore();
    };
    spike(0, m, 2.2, 0.95);
    spike(Math.PI / 2, m, 2.2, 0.95);
    spike(Math.PI / 4, m * 0.45, 1.2, 0.35);
    spike(-Math.PI / 4, m * 0.45, 1.2, 0.35);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* Điểm sao xa: kích thước theo điểm ảnh (không co theo khoảng cách), lõi gauss + quầng */
function starPointsMaterial(pixelRatio) {
    return new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPR: { value: pixelRatio }, uOpacity: { value: 1 } },
        vertexShader: /* glsl */ `
            uniform float uTime; uniform float uPR;
            attribute float aSize; attribute float aPhase; attribute vec3 aColor;
            varying vec3 vColor; varying float vA;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * mv;
                float tw = 1.0 - 0.35 * step(1.6, aSize) * (0.5 + 0.5 * sin(uTime * (1.3 + aPhase * 2.0) + aPhase * 50.0));
                gl_PointSize = max(1.0, aSize * uPR * 1.5);
                vColor = aColor;
                // phần lớn sao chỉ là bụi sáng rất mờ, chỉ vài ngôi đủ sáng để nổi bật
                vA = tw * clamp((aSize - 0.35) / 1.5, 0.08, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            uniform float uOpacity;
            varying vec3 vColor; varying float vA;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float a = exp(-d * d * 26.0) + exp(-d * d * 6.0) * 0.18;
                gl_FragColor = vec4(vColor * 1.25, a * vA * uOpacity);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
}

/* Cung sáng trên vòng tròn mặt đồng hồ (toạ độ "đồng hồ": 0 = 12 giờ, tăng theo chiều kim).
   mode 0: cung tiến trình từ 12 giờ tới uArc · mode 1: vệt đuôi phía sau uHead */
function clockArcMaterial(color, mode) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uArc: { value: 0 },
            uHead: { value: 0 },
            uBase: { value: mode === 0 ? 0.1 : 0.0 },
            uGain: { value: 1 }
        },
        vertexShader: /* glsl */ `
            varying float vU;
            void main() { vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor; uniform float uArc; uniform float uHead; uniform float uBase; uniform float uGain;
            varying float vU;
            void main() {
                float t = fract(0.25 - vU); // vị trí theo chiều kim đồng hồ, bắt đầu từ 12 giờ
                float a;
                ${mode === 0
                    ? 'float on = step(t, uArc); a = uBase + on * (0.25 + 0.75 * smoothstep(0.0, max(uArc, 0.001), t));'
                    : 'float d = fract(uHead - t); a = pow(1.0 - d, 26.0) * step(0.0005, d) * 1.6;'}
                gl_FragColor = vec4(uColor * a * uGain, clamp(a, 0.0, 1.0));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
}

/* =====================================================================
   Vật liệu
   ===================================================================== */

/* Kim loại có vệt sáng chạy dọc vòng (vRingU = vị trí theo chu vi 0…1) */
/* Kim loại: máy mạnh có thêm lớp phủ bóng (clearcoat); điện thoại bỏ lớp này —
   vẫn PBR + phản chiếu môi trường nhưng mỗi điểm ảnh chỉ tính ánh sáng một lần */
function metalMat(low, params) {
    if (!low) return new THREE.MeshPhysicalMaterial(params);
    const { clearcoat, clearcoatRoughness, ...rest } = params;
    return new THREE.MeshStandardMaterial(rest);
}

function metalRingMaterial(color, roughness, uniforms, low = false) {
    const m = metalMat(low, {
        color,
        metalness: 1,
        roughness,
        clearcoat: 0.6,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.25
    });
    m.onBeforeCompile = (shader) => {
        shader.uniforms.uHead = uniforms.uHead;
        shader.uniforms.uStreakColor = uniforms.uStreakColor;
        shader.uniforms.uLen = uniforms.uLen;
        shader.vertexShader = 'varying float vRingU;\n' + shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n\tvRingU = uv.x;'
        );
        shader.fragmentShader =
            'varying float vRingU;\nuniform float uHead;\nuniform float uLen;\nuniform vec3 uStreakColor;\n' +
            shader.fragmentShader.replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
                float ringD = fract(uHead - vRingU);
                float ringS = pow(1.0 - ringD, uLen) * step(0.0005, ringD);
                totalEmissiveRadiance += uStreakColor * ringS;`
            );
    };
    m.customProgramCacheKey = () => 'nhn-metal-ring';
    return m;
}

/* Dải sáng mảnh: màu nền mờ + vệt sáng chạy */
function lightRingMaterial(color, uniforms) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uColor: { value: new THREE.Color(color) },
            uHead: uniforms.uHead,
            uLen: uniforms.uLen,
            uBase: { value: 0.22 },
            uGain: { value: 1.0 }
        },
        vertexShader: /* glsl */ `
            varying float vU;
            void main() {
                vU = uv.x;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor; uniform float uHead; uniform float uLen; uniform float uBase; uniform float uGain;
            varying float vU;
            void main() {
                float d = fract(uHead - vU);
                float s = pow(1.0 - d, uLen) * step(0.0005, d);
                float a = clamp(uBase + s * 1.4, 0.0, 1.0);
                gl_FragColor = vec4(uColor * (uBase + s * 2.4) * uGain, a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
}

/* Vành bụi phẳng kiểu Thổ tinh: vân đồng tâm + gợn sáng quay chậm */
function bandMaterial(inner, outer) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uInner: { value: inner },
            uOuter: { value: outer },
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(0.86, 0.8, 0.68) },
            uOpacity: { value: 0.16 }
        },
        vertexShader: /* glsl */ `
            varying vec2 vP;
            void main() {
                vP = position.xy;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            uniform float uInner; uniform float uOuter; uniform float uTime; uniform vec3 uColor; uniform float uOpacity;
            varying vec2 vP;
            void main() {
                float r = length(vP);
                float t = (r - uInner) / (uOuter - uInner);
                float edge = smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.7, 1.0, t));
                float stripes = 0.56 + 0.38 * sin(t * 56.0 + sin(t * 20.0) * 2.4);
                float fine = 0.75 + 0.25 * sin(t * 126.0);
                float gap = 0.15 + 0.85 * smoothstep(0.0, 0.035, abs(t - 0.62));
                float ang = atan(vP.y, vP.x);
                float wave = 0.78 + 0.22 * sin(ang * 3.0 - uTime * 0.25);
                float sweep = pow(max(0.0, cos(ang - uTime * 0.17 + t * 0.4)), 12.0);
                float a = edge * (0.18 + stripes * fine) * gap * (wave + sweep) * uOpacity;
                gl_FragColor = vec4(uColor, a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
    });
}

/* Quầng sáng khí quyển quanh lõi */
function haloMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0.62, 0.76, 0.95) }, uStrength: { value: 0.55 } },
        vertexShader: /* glsl */ `
            varying vec3 vN; varying vec3 vV;
            void main() {
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vN = normalize(normalMatrix * normal);
                vV = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor; uniform float uStrength;
            varying vec3 vN; varying vec3 vV;
            void main() {
                float k = abs(dot(normalize(vN), normalize(vV)));
                float x = sqrt(max(0.0, 1.0 - k * k));          // khoảng cách tới tâm / bán kính vỏ
                // Viền ánh sáng ấm ở góc trên trái, tản dần vào quầng sáng lạnh.
                float dist = max(0.0, x * 1.55 - 1.0);
                float rim = exp(-dist * 22.0);
                float haze = exp(-dist * 6.0) * (1.0 - smoothstep(0.82, 1.0, x));
                vec2 dir = normalize(vN.xy + 0.0001);
                float arc = pow(max(0.0, dot(dir, vec2(-0.6, 0.8))), 5.0);
                vec3 light = mix(uColor, vec3(1.0, 0.55, 0.21), arc);
                float g = (rim + haze * 0.38) * (0.6 + 1.7 * arc);
                gl_FragColor = vec4(light * g * uStrength, min(1.0, g * 2.0));
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
}

/* Bụi vũ trụ: hạt mềm, nhấp nháy rất chậm */
function dustMaterial(pixelRatio) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uPR: { value: pixelRatio },
            uScale: { value: 46 },
            uOpacity: { value: 0.9 },
            uA: { value: new THREE.Color(0xcfdcec) },
            uB: { value: new THREE.Color(0xe9d6ab) }
        },
        vertexShader: /* glsl */ `
            uniform float uTime; uniform float uPR; uniform float uScale;
            uniform vec3 uA; uniform vec3 uB;
            attribute float aSize; attribute float aPhase; attribute float aTint;
            varying float vAlpha; varying vec3 vColor;
            void main() {
                vec3 p = position;
                p.y += sin(uTime * 0.12 + aPhase * 6.2831) * 0.18;
                p.x += cos(uTime * 0.09 + aPhase * 4.0) * 0.12;
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = aSize * uPR * uScale / -mv.z;
                vAlpha = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * (0.5 + aPhase) + aPhase * 40.0));
                vColor = mix(uA, uB, aTint);
            }`,
        fragmentShader: /* glsl */ `
            uniform float uOpacity;
            varying float vAlpha; varying vec3 vColor;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float a = smoothstep(0.5, 0.0, d);
                a *= a;
                gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
}

/* =====================================================================
   Khởi tạo
   ===================================================================== */
export function createOrbital(canvas, options = {}) {
    const opts = Object.assign({ theme: 'dark', reducedMotion: false, lowPower: false, onFrame: null, beacons: {}, clockOffsetMs: 0 }, options);
    let pausedAt = null;
    const clockNow = () => new Date((pausedAt ?? Date.now()) + opts.clockOffsetMs);
    const rand = mulberry32(20090);
    const low = opts.lowPower;

    /* ---- Renderer ---- */
    // Để trình duyệt chọn GPU theo chế độ nguồn của máy.
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Độ phân giải động: máy mạnh vẽ tới ~4K (8,3 triệu điểm ảnh), máy yếu tự hạ để luôn mượt
    const DPR = window.devicePixelRatio || 1;
    // Điện thoại tới 2,25× mật độ điểm ảnh, sau đó tự hạ theo nhịp vẽ.
    const PR_MAX = Math.min(DPR, low ? 2.25 : 2.5);
    // ngân sách điểm ảnh đủ cho "chế độ máy tính" trên điện thoại (trang rộng 980px) vẫn nét đúng màn hình thật
    const PX_BUDGET = low ? 2.6e6 : 8.4e6;
    // Dùng quầng sáng sẵn có trên máy yếu, tránh cấp phát thêm bộ đệm cho bloom.
    let prScale = low ? 1 : 0.8;
    let noBloom = low;
    let pixelRatio = Math.min(DPR, PR_MAX);
    let width = 0, height = 0;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 120);
    camera.position.set(0, 0, 12);
    scene.add(camera);

    /* ---- Môi trường phản chiếu ---- */
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envRT = null;
    function setEnvironment(theme) {
        const envScene = buildEnvScene(theme);
        const rt = pmrem.fromScene(envScene, 0.035);
        envScene.traverse((o) => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) o.material.dispose();
        });
        if (envRT) envRT.dispose();
        envRT = rt;
        scene.environment = rt.texture;
    }

    /* ---- Ánh sáng: phím ấm, viền lạnh, và một nguồn sáng nhỏ ở lõi ---- */
    const key = new THREE.DirectionalLight(0xfff1dc, 1.4);
    key.position.set(-5, 6, 7);
    const rim = new THREE.DirectionalLight(0xbcd4ff, 2.2);
    rim.position.set(4, 3, -8);
    const coreLight = new THREE.PointLight(0xa9c4e0, 6, 0, 2);
    scene.add(key, rim);

    /* ---- Hệ quỹ đạo ---- */
    const system = new THREE.Group();
    scene.add(system);
    system.add(coreLight);

    // Lõi
    const { map, roughMap } = coreTextures(rand, !low);
    map.anisotropy = roughMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const coreMat = metalMat(low, {
        color: 0x9a9ca3,
        map,
        metalness: 1,
        roughness: 0.78,
        roughnessMap: roughMap,
        clearcoat: 0.7,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.15
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, low ? 64 : 112, low ? 40 : 72), coreMat);
    core.rotation.z = 0.32;
    system.add(core);

    const halo = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), haloMaterial());
    halo.scale.setScalar(1.55);
    system.add(halo);

    // Vành đai
    const glowTex = glowTexture();
    const spikeTex = spikeTexture();
    // Tia sáng sát mép lõi. Đặt theo hướng nhìn để bám vào đường chân trời khi nghiêng.
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({
        map: spikeTex, color: 0xffdfab, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    const view = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
    scene.add(flare);
    const rings = [];
    const tubular = low ? 220 : 720; // vòng mịn, không lộ cạnh gãy ở 4K (điện thoại: màn nhỏ, ít đoạn hơn)
    RINGS.forEach((cfg, index) => {
        if (low && index === 4) return; // điện thoại: bớt một vòng cho nhẹ
        const precess = new THREE.Group();
        const tilt = new THREE.Group();
        const spin = new THREE.Group();
        precess.rotation.y = cfg.phase;
        tilt.rotation.set(cfg.tilt[0], 0, cfg.tilt[1]);
        precess.add(tilt);
        tilt.add(spin);
        system.add(precess);

        const ring = { cfg, index, precess, tilt, spin, mesh: null, mat: null, sats: [], uniforms: null };

        if (cfg.kind === 'band') {
            const mat = bandMaterial(cfg.inner, cfg.outer);
            const mesh = new THREE.Mesh(new THREE.RingGeometry(cfg.inner, cfg.outer, low ? 160 : 256, 1), mat);
            mesh.rotation.x = Math.PI / 2;
            spin.add(mesh);
            ring.mesh = mesh;
            ring.mat = mat;
        } else {
            const uniforms = {
                uHead: { value: 0 },
                uLen: { value: cfg.kind === 'light' ? 14 : 20 },
                uStreakColor: { value: new THREE.Color() }
            };
            const arc = (cfg.arc || 1) * TAU;
            const geo = new THREE.TorusGeometry(cfg.r, cfg.tube, cfg.kind === 'light' ? 6 : low ? 14 : 22, Math.round(tubular * (cfg.arc || 1)), arc);
            const mat = cfg.kind === 'metal' ? metalRingMaterial(cfg.color, cfg.rough, uniforms, low) : lightRingMaterial(cfg.color, uniforms);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.rotation.x = Math.PI / 2; // nằm trong mặt phẳng XZ, pháp tuyến là trục Y
            spin.add(mesh);
            ring.mesh = mesh;
            ring.mat = mat;
            ring.uniforms = uniforms;

            for (let k = 0; k < cfg.sats; k++) {
                const sm = new THREE.SpriteMaterial({
                    map: glowTex,
                    color: new THREE.Color(0xfff4de),
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    transparent: true
                });
                const sprite = new THREE.Sprite(sm);
                const size = cfg.kind === 'light' ? 0.2 : 0.26;
                sprite.scale.setScalar(size);
                spin.add(sprite);
                ring.sats.push({ sprite, offset: k / cfg.sats, beacon: null, grow: 1 });
            }
            // Điểm sáng đầu tiên của vòng = lối tắt tới một khu vực của trang
            if (opts.beacons[index] && ring.sats[0]) ring.sats[0].beacon = opts.beacons[index];
        }
        rings.push(ring);
    });

    // Bụi vũ trụ
    const dustCount = low ? 520 : 1500;
    const dustGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(dustCount * 3);
    const aSize = new Float32Array(dustCount);
    const aPhase = new Float32Array(dustCount);
    const aTint = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
        const near = rand() < 0.35;
        const radius = near ? 2.2 + rand() * 4.5 : 6 + Math.pow(rand(), 0.7) * 22;
        const th = rand() * TAU;
        const ph = Math.acos(2 * rand() - 1);
        pos[i * 3] = radius * Math.sin(ph) * Math.cos(th);
        pos[i * 3 + 1] = radius * Math.cos(ph) * (near ? 0.35 : 0.7);
        pos[i * 3 + 2] = radius * Math.sin(ph) * Math.sin(th) - (near ? 0 : 6);
        aSize[i] = near ? 0.35 + rand() * 0.6 : 0.6 + rand() * 1.6;
        aPhase[i] = rand();
        aTint[i] = rand() < 0.18 ? 1 : rand() * 0.25;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dustGeo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
    dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    dustGeo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));
    const dustMat = dustMaterial(pixelRatio);
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Chòm sao "NHN": trôi như bụi, tụ lại thành chữ ký khi tới phần Liên hệ (gắn với camera)
    const cons = buildConstellation(rand);
    const consN = cons.stars.length;
    const cStart = new Float32Array(consN * 3);
    const cTarget = new Float32Array(consN * 3);
    const cSize = new Float32Array(consN);
    const cPhase = new Float32Array(consN);
    cons.stars.forEach(([x, y, big], i) => {
        cTarget.set([x - cons.width / 2, y - 0.5, 0], i * 3);
        cStart.set([(rand() - 0.5) * 5.4, (rand() - 0.5) * 3.6, (rand() - 0.5) * 1.5], i * 3);
        cSize[i] = big ? 2.1 : 1.2 + rand() * 0.5;
        cPhase[i] = rand();
    });
    const consGeo = new THREE.BufferGeometry();
    consGeo.setAttribute('position', new THREE.BufferAttribute(cTarget, 3));
    consGeo.setAttribute('aStart', new THREE.BufferAttribute(cStart, 3));
    consGeo.setAttribute('aTarget', new THREE.BufferAttribute(cTarget.slice(), 3));
    consGeo.setAttribute('aSize', new THREE.BufferAttribute(cSize, 1));
    consGeo.setAttribute('aPhase', new THREE.BufferAttribute(cPhase, 1));
    const consMat = new THREE.ShaderMaterial({
        uniforms: {
            uForm: { value: 0 },
            uTime: { value: 0 },
            uPR: { value: pixelRatio },
            uColor: { value: new THREE.Color(0xf3dcaa) },
            uOpacity: { value: 1 }
        },
        vertexShader: /* glsl */ `
            uniform float uForm; uniform float uTime; uniform float uPR;
            attribute vec3 aStart; attribute vec3 aTarget; attribute float aSize; attribute float aPhase;
            varying float vA;
            void main() {
                float f = clamp(uForm * 1.35 - aPhase * 0.35, 0.0, 1.0);
                f = f * f * (3.0 - 2.0 * f);
                vec3 p = mix(aStart, aTarget, f);
                p.y += sin(uTime * 0.35 + aPhase * 6.2831) * 0.03 * (1.0 - f);
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                gl_Position = projectionMatrix * mv;
                gl_PointSize = aSize * uPR * (2.2 + 2.6 * f);
                vA = (0.3 + 0.7 * f) * (0.72 + 0.28 * sin(uTime * (1.1 + aPhase) + aPhase * 30.0));
            }`,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor; uniform float uOpacity;
            varying float vA;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                float a = smoothstep(0.5, 0.0, d);
                a = a * a * 0.9 + smoothstep(0.16, 0.0, d) * 1.2;
                gl_FragColor = vec4(uColor, a * vA * uOpacity);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending
    });
    const consPoints = new THREE.Points(consGeo, consMat);
    consPoints.frustumCulled = false;
    const linePos = new Float32Array(cons.segs.length * 6);
    cons.segs.forEach(([a, b], k) => {
        linePos.set(cTarget.subarray(a * 3, a * 3 + 3), k * 6);
        linePos.set(cTarget.subarray(b * 3, b * 3 + 3), k * 6 + 3);
    });
    const consLineGeo = new LineSegmentsGeometry();
    consLineGeo.setPositions(linePos);
    // nét nối dày ~1,6px (đường WebGL thường chỉ 1px, quá mờ)
    const consLines = new LineSegments2(
        consLineGeo,
        new LineMaterial({ color: 0xd6b97c, linewidth: 1.6, transparent: true, opacity: 0, depthWrite: false, depthTest: false })
    );
    consLines.frustumCulled = false;
    const consGroup = new THREE.Group();
    consGroup.add(consLines, consPoints);
    consGroup.renderOrder = 6;
    consLines.renderOrder = 6;
    consPoints.renderOrder = 7;
    /* ---- ĐỒNG HỒ QUỸ ĐẠO ----
       Mặt đồng hồ nghiêng nhẹ ra sau, bao quanh lõi; ba thiên thể chạy theo giờ thật:
       hành tinh vàng = kim giờ, mặt trăng bạch kim = kim phút, tia sáng = kim giây (quét đều) */
    const clock = new THREE.Group();
    scene.add(clock);
    const R_DIAL = 2.32, R_MIN = 2.02, R_HOUR = 1.7;
    const clockMetal = metalMat(low, { color: 0xffffff, metalness: 1, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 1.3 });
    // vành mặt đồng hồ
    const dialRing = new THREE.Mesh(new THREE.TorusGeometry(R_DIAL, 0.007, 10, low ? 240 : 360), metalMat(low, { color: 0xd9dce2, metalness: 1, roughness: 0.2, envMapIntensity: 1.2 }));
    clock.add(dialRing);
    // 60 vạch khắc nổi: vạch giờ dài màu champagne, vạch phút ngắn màu bạc, 12 giờ là vạch đôi
    const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), clockMetal, 61);
    const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), tp = new THREE.Vector3(), ts = new THREE.Vector3(), tz = new THREE.Vector3(0, 0, 1);
    const gold = new THREE.Color(0xe6cf9c), silver = new THREE.Color(0xb9c0c9);
    let ti = 0;
    const tick = (theta, len, w, d, col, offset = 0) => {
        const r = R_DIAL - 0.05 - len / 2;
        tp.set(r * Math.sin(theta) + offset * Math.cos(theta), r * Math.cos(theta) - offset * Math.sin(theta), 0);
        tq.setFromAxisAngle(tz, -theta);
        ts.set(w, len, d);
        tm.compose(tp, tq, ts);
        ticks.setMatrixAt(ti, tm);
        ticks.setColorAt(ti, col);
        ti++;
    };
    for (let i = 0; i < 60; i++) {
        const th = (i / 60) * TAU;
        if (i === 0) {
            tick(th, 0.2, 0.02, 0.03, gold, -0.028);
            tick(th, 0.2, 0.02, 0.03, gold, 0.028);
        } else if (i % 5 === 0) tick(th, 0.16, 0.024, 0.03, gold);
        else tick(th, 0.065, 0.011, 0.016, silver);
    }
    ticks.instanceMatrix.needsUpdate = true;
    clock.add(ticks);
    // quỹ đạo mảnh của kim giờ / kim phút + cung tiến trình từ 12 giờ
    const trackMat = new THREE.MeshBasicMaterial({ color: 0xcfd6e0, transparent: true, opacity: 0.16, depthWrite: false });
    clock.add(new THREE.Mesh(new THREE.TorusGeometry(R_HOUR, 0.0035, 6, low ? 160 : 300), trackMat));
    clock.add(new THREE.Mesh(new THREE.TorusGeometry(R_MIN, 0.0035, 6, low ? 160 : 300), trackMat));
    const hourArcMat = clockArcMaterial(0xe6cf9c, 0);
    const minArcMat = clockArcMaterial(0xdfe6f0, 0);
    const secTrailMat = clockArcMaterial(0xcfe4ff, 1);
    clock.add(new THREE.Mesh(new THREE.TorusGeometry(R_HOUR, 0.012, low ? 6 : 8, low ? 200 : 360), hourArcMat));
    clock.add(new THREE.Mesh(new THREE.TorusGeometry(R_MIN, 0.01, low ? 6 : 8, low ? 200 : 360), minArcMat));
    clock.add(new THREE.Mesh(new THREE.TorusGeometry(R_DIAL, 0.016, low ? 6 : 8, low ? 260 : 480), secTrailMat));
    // kim giờ: hành tinh vàng có vành riêng
    const hourBody = new THREE.Group();
    const hourPlanet = new THREE.Mesh(new THREE.SphereGeometry(0.12, 40, 28), metalMat(low, { color: 0xd9bf88, metalness: 1, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.4 }));
    const hourRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.007, 8, 96), metalMat(low, { color: 0xe9e6e0, metalness: 1, roughness: 0.18 }));
    hourRing.rotation.set(1.15, 0.3, 0);
    const hourGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf6dca2, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
    hourGlow.scale.setScalar(0.62);
    hourBody.add(hourGlow, hourPlanet, hourRing);
    clock.add(hourBody);
    // kim phút: mặt trăng bạch kim
    const minBody = new THREE.Group();
    const minMoon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 32, 22), metalMat(low, { color: 0xeceae6, metalness: 1, roughness: 0.16, clearcoat: 1, envMapIntensity: 1.5 }));
    const minGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xdfe8f5, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
    minGlow.scale.setScalar(0.42);
    minBody.add(minGlow, minMoon);
    clock.add(minBody);
    // kim giây: tia sáng
    const secBody = new THREE.Group();
    const secGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe4f0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    secGlow.scale.setScalar(0.34);
    const secCore = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.6) }));
    secBody.add(secGlow, secCore);
    clock.add(secBody);
    const onDial = (obj, r, t) => obj.position.set(r * Math.sin(t * TAU), r * Math.cos(t * TAU), 0.02);
    const skyLight = { key: new THREE.Color(), rim: new THREE.Color(), halo: new THREE.Color(), neb: new THREE.Color(), streak: new THREE.Color(), ki: 1, ri: 2 };
    const streakTmp = new THREE.Color();

    const CONS_D = 12;
    consGroup.position.z = -CONS_D;
    camera.add(consGroup);

    // Khối hình học toán học trôi phía sau (chỉ vẽ cạnh)
    const solidDefs = [
        [new THREE.IcosahedronGeometry(0.95), [-8.2, 3.6, -9], 0.9],
        [new THREE.OctahedronGeometry(0.85), [8.6, -3.2, -11], 0.7],
        [new THREE.TetrahedronGeometry(0.9), [-6.4, -4.4, -5], 1.25],
        [new THREE.DodecahedronGeometry(0.8), [7.2, 4.4, -7], 1.0],
        [new THREE.IcosahedronGeometry(1.4, 1), [1.5, -6.5, -16], 0.5]
    ].slice(0, low ? 3 : 5);
    const solidMat = new THREE.LineBasicMaterial({ color: 0xb9c0c9, transparent: true, opacity: 0.13, depthWrite: false });
    const solids = solidDefs.map(([geo, p, depth]) => {
        const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo), solidMat);
        geo.dispose();
        line.position.set(p[0], p[1], p[2]);
        line.rotation.set(rand() * TAU, rand() * TAU, 0);
        scene.add(line);
        return { line, base: new THREE.Vector3(p[0], p[1], p[2]), depth, spin: (rand() - 0.5) * 0.12 };
    });

    // Tinh vân + dải Ngân Hà (shader, vẽ một lần vào texture lớn) — tấm nền gắn với camera
    // điện thoại: 960×540, 5 tầng (tinh vân vốn mờ, nhìn như nhau, dựng nhanh hơn ~3 lần lúc mở trang)
    // Tinh vân mềm, không cần tạo texture 2880 px cho màn hình laptop HD.
    const nebWidth = low ? 960 : Math.min(2560, Math.max(1280, Math.round(window.innerWidth * DPR)));
    const nebulaRT = bakeNebula(renderer, nebWidth, Math.round(nebWidth * 9 / 16), (Date.now() % 997) / 997, low ? 5 : 7);
    const nebula = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: nebulaRT.texture, depthWrite: false, toneMapped: false })
    );
    nebula.position.z = -60;
    nebula.renderOrder = -10;
    camera.add(nebula);

    // Bầu trời sao: màu theo nhiệt độ, dày đặc dọc mặt phẳng Ngân Hà (nghiêng chéo khung nhìn)
    const starCount = low ? 1600 : 4200;
    const galN = new THREE.Vector3(-0.52, 0.85, 0.08).normalize();
    const galU = new THREE.Vector3(0.85, 0.52, 0).normalize();
    const galV = new THREE.Vector3().crossVectors(galN, galU).normalize();
    const sPos = new Float32Array(starCount * 3), sCol = new Float32Array(starCount * 3);
    const sSize = new Float32Array(starCount), sPhase = new Float32Array(starCount);
    const gauss = () => (rand() + rand() + rand() + rand() - 2) / 2;
    const tmpV3 = new THREE.Vector3();
    for (let i = 0; i < starCount; i++) {
        const R = 55 + rand() * 25;
        if (rand() < 0.5) {
            const a = rand() * TAU;
            tmpV3.copy(galU).multiplyScalar(Math.cos(a)).addScaledVector(galV, Math.sin(a)).addScaledVector(galN, gauss() * 0.16).normalize();
        } else {
            const th = rand() * TAU, ph = Math.acos(2 * rand() - 1);
            tmpV3.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
        }
        sPos.set([tmpV3.x * R, tmpV3.y * R, tmpV3.z * R], i * 3);
        sCol.set(starColor(rand), i * 3);
        sSize[i] = 0.45 + 2.3 * Math.pow(rand(), 10);
        sPhase[i] = rand();
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
    const starMat = starPointsMaterial(pixelRatio);
    const starField = new THREE.Points(starGeo, starMat);
    starField.renderOrder = -5;
    starField.frustumCulled = false;
    scene.add(starField);

    // Sao sáng có tia nhiễu xạ
    const spikeStars = [];
    for (let i = 0; i < (low ? 7 : 16); i++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: spikeTex, color: new THREE.Color().setRGB(...starColor(rand)), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        const th = (rand() - 0.5) * 2.4, ph = (rand() - 0.5) * 1.3;
        const R = 58;
        sp.position.set(Math.sin(th) * R, Math.sin(ph) * R * 0.6, -Math.cos(th) * R);
        const base = 1.0 + Math.pow(rand(), 3) * 2.2;
        sp.scale.setScalar(base);
        sp.renderOrder = -4;
        scene.add(sp);
        spikeStars.push({ sp, base, phase: rand() * TAU, speed: 0.6 + rand() * 1.2 });
    }

    // Thiên hà xoắn ốc xa (gắn với camera, góc trên bên phải), xoay rất chậm
    const galaxy = new THREE.Group();
    const galCount = low ? 1100 : 3200;
    const gPos = new Float32Array(galCount * 3), gCol = new Float32Array(galCount * 3), gSize = new Float32Array(galCount), gPh = new Float32Array(galCount);
    for (let i = 0; i < galCount; i++) {
        const t = Math.pow(rand(), 0.65);
        const r = 0.04 + t;
        const arm = i % 2;
        const ang = arm * Math.PI + r * 4.6 + gauss() * (0.42 * (1 - t) + 0.16);
        const y = gauss() * 0.04 * (1 - t * 0.6);
        gPos.set([Math.cos(ang) * r, y, Math.sin(ang) * r], i * 3);
        const core = Math.exp(-r * 4.5);
        const hii = rand() < 0.04 && t > 0.3;
        const c = hii ? [1.0, 0.55, 0.7] : [0.72 + 0.28 * core, 0.8 + 0.12 * core, 1.0 - 0.3 * core];
        gCol.set(c, i * 3);
        gSize[i] = (0.5 + rand() * 0.6) * (1 + core * 1.1);
        gPh[i] = rand();
    }
    const galGeo = new THREE.BufferGeometry();
    galGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    galGeo.setAttribute('aColor', new THREE.BufferAttribute(gCol, 3));
    galGeo.setAttribute('aSize', new THREE.BufferAttribute(gSize, 1));
    galGeo.setAttribute('aPhase', new THREE.BufferAttribute(gPh, 1));
    const galMat = starPointsMaterial(pixelRatio);
    galMat.uniforms.uOpacity.value = 0.34;
    const galPts = new THREE.Points(galGeo, galMat);
    galPts.frustumCulled = false;
    const galCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe9c4, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.32 }));
    galCore.scale.setScalar(0.55);
    const galDisk = new THREE.Group();
    galDisk.add(galPts, galCore);
    galDisk.rotation.set(1.08, 0, 0.42);
    galaxy.add(galDisk);
    galaxy.position.z = -50;
    galaxy.renderOrder = -4;
    camera.add(galaxy);

    // Sao băng: vụt qua thỉnh thoảng (6–14 giây một lần)
    const meteorMat = new THREE.ShaderMaterial({
        uniforms: { uA: { value: 0 }, uColor: { value: new THREE.Color(1.6, 1.7, 2.0) } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
            uniform float uA; uniform vec3 uColor; varying vec2 vUv;
            void main() {
                float head = pow(vUv.x, 6.0);
                float w = 1.0 - abs(vUv.y - 0.5) * 2.0;
                float a = (pow(vUv.x, 2.2) * 0.8 + head) * w * w * uA;
                gl_FragColor = vec4(uColor * a, a);
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending
    });
    const meteor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), meteorMat);
    meteor.visible = false;
    camera.add(meteor);
    const met = { next: 4 + rand() * 6, t: 0, life: 0, from: new THREE.Vector3(), dir: new THREE.Vector3() };

    // Vành tiểu hành tinh 3D trong vành bụi phẳng: đá thật, quay quanh theo định luật Kepler
    const bandRing = rings.find((r) => r.cfg.kind === 'band');
    const rockGeo = new THREE.IcosahedronGeometry(1, 1);
    {
        const pa = rockGeo.attributes.position;
        for (let i = 0; i < pa.count; i++) {
            const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
            const k = 0.72 + 0.5 * Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453 % 1);
            pa.setXYZ(i, x * k, y * k * 0.8, z * k);
        }
        rockGeo.computeVertexNormals();
    }
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xa49e94, roughness: 0.6, metalness: 0.45, flatShading: true, envMapIntensity: 1.2 });
    const rockN = low ? 90 : 260;
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockN);
    const rockData = [];
    for (let i = 0; i < rockN; i++) {
        const r = 3.9 + rand() * 0.52;
        rockData.push({
            r,
            a: rand() * TAU,
            y: gauss() * 0.05,
            w: 0.11 * Math.pow(3.9 / r, 1.5),
            s: 0.007 + Math.pow(rand(), 3) * 0.03,
            rx: rand() * TAU,
            ry: rand() * TAU,
            spin: (rand() - 0.5) * 1.6
        });
    }
    const rockM = new THREE.Matrix4(), rockQ = new THREE.Quaternion(), rockE = new THREE.Euler(), rockP = new THREE.Vector3(), rockS = new THREE.Vector3();
    const placeRocks = (t) => {
        rockData.forEach((d, i) => {
            const a = d.a + t * d.w;
            rockP.set(Math.cos(a) * d.r, d.y, Math.sin(a) * d.r);
            rockE.set(d.rx + t * d.spin, d.ry + t * d.spin * 0.7, 0);
            rockQ.setFromEuler(rockE);
            rockS.setScalar(d.s);
            rockM.compose(rockP, rockQ, rockS);
            rocks.setMatrixAt(i, rockM);
        });
        rocks.instanceMatrix.needsUpdate = true;
    };
    placeRocks(0);
    if (bandRing) bandRing.spin.add(rocks);

    /* ---- Hậu kỳ: bloom nhẹ cho điểm sáng (chỉ máy mạnh, giao diện tối) ---- */
    let composer = null, bloomPass = null;
    function ensureComposer() {
        if (composer) return;
        const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: low || DPR >= 1.5 ? 2 : 4 });
        composer = new EffectComposer(renderer, rt);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.62, 0.55, 0.8);
        composer.addPass(bloomPass);
        composer.addPass(new OutputPass());
        width = 0; // bộ đệm mới: luôn đặt lại kích thước
        resize(true);
    }

    /* ---- Giao diện sáng / tối ---- */
    let themeName = opts.theme;
    let bloomEnabled = false;
    function applyTheme(name) {
        themeName = THEMES[name] ? name : 'dark';
        const p = THEMES[themeName];
        renderer.setClearColor(p.clear, 1);
        renderer.toneMappingExposure = p.exposure;
        setEnvironment(themeName);
        coreMat.color.set(p.core);

        const streak = new THREE.Color(p.streak[0], p.streak[1], p.streak[2]).multiplyScalar(p.streakGain);
        rings.forEach((ring) => {
            if (ring.uniforms) ring.uniforms.uStreakColor.value.copy(streak);
            if (ring.cfg.kind === 'light') {
                ring.mat.blending = p.light.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
                ring.mat.uniforms.uColor.value.set(themeName === 'light' ? 0x6f6a61 : ring.cfg.color);
                ring.mat.uniforms.uGain.value = p.light.gain;
                ring.mat.needsUpdate = true;
            }
            if (ring.cfg.kind === 'band') {
                ring.mat.uniforms.uColor.value.setRGB(p.band[0], p.band[1], p.band[2]);
                ring.mat.uniforms.uOpacity.value = p.bandOpacity;
                ring.mat.blending = themeName === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
                ring.mat.needsUpdate = true;
            }
            ring.sats.forEach(({ sprite, beacon }) => {
                sprite.material.color.set(beacon ? p.beacon : p.sat);
                sprite.material.blending = themeName === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
                sprite.material.needsUpdate = true;
            });
        });

        dustMat.uniforms.uA.value.set(p.dustA);
        dustMat.uniforms.uB.value.set(p.dustB);
        dustMat.uniforms.uOpacity.value = p.dustOpacity;
        dustMat.blending = themeName === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
        consMat.uniforms.uColor.value.set(themeName === 'light' ? 0x7d5f29 : 0xf3dcaa);
        consMat.blending = themeName === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending;
        consMat.needsUpdate = true;
        consLines.material.color.set(themeName === 'light' ? 0x8a6a2e : 0xd6b97c);
        dustMat.needsUpdate = true;

        solidMat.color.set(p.solids);
        solidMat.opacity = p.solidsOpacity;
        nebula.visible = p.nebula;
        const lightTheme = themeName === 'light';
        starField.visible = galaxy.visible = !lightTheme;
        spikeStars.forEach(({ sp }) => (sp.visible = !lightTheme));
        rockMat.color.set(lightTheme ? 0x6f6a62 : 0xa49e94);
        trackMat.color.set(lightTheme ? 0x3a3832 : 0xcfd6e0);
        trackMat.opacity = lightTheme ? 0.22 : 0.16;
        [hourArcMat, minArcMat, secTrailMat].forEach((m) => {
            m.blending = lightTheme ? THREE.NormalBlending : THREE.AdditiveBlending;
            m.needsUpdate = true;
        });
        hourArcMat.uniforms.uColor.value.set(lightTheme ? 0x8a6a2e : 0xe6cf9c);
        minArcMat.uniforms.uColor.value.set(lightTheme ? 0x4a4741 : 0xdfe6f0);
        secTrailMat.uniforms.uColor.value.set(lightTheme ? 0x3f6f9e : 0xcfe4ff);
        dialRing.material.color.set(lightTheme ? 0x8c8f96 : 0xd9dce2);
        [hourGlow, minGlow, secGlow].forEach((g) => (g.visible = !lightTheme));
        secCore.material.color.set(lightTheme ? 0x3f6f9e : new THREE.Color(2.2, 2.3, 2.6));
        halo.visible = p.halo;
        flare.visible = p.halo;
        coreLight.intensity = themeName === 'light' ? 2 : 6;

        bloomEnabled = p.bloom && !noBloom;
        if (bloomEnabled) ensureComposer();
        requestRender();
    }

    /* ---- Kích thước ---- */
    let viewDist = 12;
    // vùng "bầu trời" ở cuối trang (toạ độ −1…1 theo chiều dọc màn hình), do main.js đo từ bố cục
    const sky = { y: -0.35, h: 0.55 };
    function placeConstellation() {
        const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const viewH = 2 * CONS_D * tanHalf;
        const viewW = viewH * camera.aspect;
        const narrowView = camera.aspect < 0.9;
        const byWidth = (viewW * (narrowView ? 0.8 : 0.42)) / cons.width;
        const byHeight = ((sky.h * viewH) / 2) * 0.78; // chữ cao 1 đơn vị
        consGroup.scale.setScalar(Math.min(byWidth, byHeight));
        consGroup.position.y = ((sky.y - target.endOffset) * viewH) / 2;
    }
    // số điểm ảnh thật trên mỗi điểm CSS (tính cả thu phóng của "chế độ máy tính" trên điện thoại)
    function physRatio() {
        return DPR * ((window.visualViewport && window.visualViewport.scale) || 1);
    }
    function prFloor() {
        return Math.max(Math.min(1, physRatio()), 0.7);
    }
    function resize(force) {
        const w = Math.max(1, canvas.clientWidth || window.innerWidth);
        const h = Math.max(1, canvas.clientHeight || window.innerHeight);
        const sameSize = w === width && Math.abs(h - height) < 2;
        if (!force && sameSize) return;
        width = w;
        height = h;
        // độ phân giải = mật độ điểm ảnh của màn hình × hệ số động, trong giới hạn ~4K
        let pr = Math.min(PR_MAX * prScale, Math.sqrt(PX_BUDGET / (w * h)));
        // không vẽ vượt số điểm ảnh thật đang hiển thị (chế độ máy tính trên điện thoại: trang bị thu nhỏ)
        const phys = physRatio();
        pr = Math.min(pr, Math.max(1, phys * 1.02));
        // sàn độ nét: không vẽ thưa hơn 1 điểm ảnh / điểm ảnh hiển thị (máy chậm thì giữ nhịp 30 hình/giây thay vì làm mờ)
        pr = Math.max(prFloor(), pr);
        // cùng kích thước, cùng độ nét: khỏi cấp phát lại bộ đệm (tránh một cú khựng vô ích)
        if (sameSize && Math.abs(pr - pixelRatio) < 0.01) return;
        pixelRatio = pr;
        renderer.setPixelRatio(pr);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // khoảng cách camera: vừa khung trên máy tính, tràn nhẹ trên điện thoại cho lõi đủ lớn
        const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const fitWidth = 4.9 / (tanHalf * camera.aspect * 0.98);
        viewDist = camera.aspect >= 1 ? Math.max(9.6, fitWidth) : Math.min(fitWidth * 0.44, 16);
        camera.updateProjectionMatrix();
        const nh = 2 * 60 * tanHalf * 1.25;
        nebula.scale.set(nh * Math.max(camera.aspect, 1), nh, 1);
        placeConstellation();
        consMat.uniforms.uPR.value = pr;
        consLines.material.resolution.set(w, h);
        dustMat.uniforms.uPR.value = pr;
        starMat.uniforms.uPR.value = pr;
        galMat.uniforms.uPR.value = pr;
        // thiên hà: góc trên bên phải (điện thoại: cao hơn, nhỏ hơn)
        const vh50 = 2 * 50 * tanHalf;
        const vw50 = vh50 * camera.aspect;
        const narrowG = camera.aspect < 0.9;
        galaxy.position.set(vw50 * (narrowG ? 0.3 : 0.4), vh50 * (narrowG ? 0.38 : 0.3), -50);
        galaxy.scale.setScalar(vh50 * (narrowG ? 0.075 : 0.1));
        if (composer) {
            composer.setPixelRatio(pr);
            composer.setSize(w, h);
            bloomPass.setSize(Math.round((w * pr) / 2), Math.round((h * pr) / 2));
        }
        requestRender();
    }

    /* ---- Trạng thái tương tác ---- */
    const target = { stage: 0, px: 0, py: 0, focusX: 0, focusY: 0, focusEndY: 0, endOffset: 2 };
    const cur = { x: 0, y: 0, rx: STAGES[0].rx, rz: 0, s: 1, dim: 0, px: 0, py: 0, form: 0 };
    let lastDim = -1;
    let snapNext = true; // khung đầu tiên: đặt thẳng vào vị trí, không trượt

    function sampleStage(s) {
        const n = STAGES.length - 1;
        const c = Math.min(Math.max(s, 0), n);
        const i = Math.min(Math.floor(c), n - 1);
        const t = smooth(c - i);
        const a = STAGES[i], b = STAGES[i + 1];
        const out = {};
        for (const k in a) out[k] = lerp(a[k], b[k], t);
        return out;
    }

    /* ---- Vòng lặp ---- */
    // Mỗi lần ghé một khác: các vòng khởi đầu ở vị trí ứng với thời điểm ghé thăm
    let time = (Date.now() / 1000) % 3600;
    let last = performance.now();
    let running = false, rafId = 0, needsRender = true;
    const drs = { acc: 0, n: 0, skip: 20, checks: 0, lockUntil: 0 };
    const frameMs = 1000 / 60;
    let nextDraw = 0, stride = 1, activeUntil = 0;

    let hovered = null; // id điểm sáng đang được trỏ
    let timeScale = 1;
    let boost = 0; // độ loé của lõi khi bấm

    function update(dt) {
        // Đang trỏ vào một điểm sáng: thời gian chậm lại để dễ bấm trúng
        timeScale = dampTo(timeScale, hovered ? 0.1 : 1, 5, dt);
        const frozen = opts.reducedMotion || pausedAt !== null;
        if (!frozen) time += dt * timeScale;
        boost = Math.max(0, boost - dt * 0.9);

        // Khung hình theo vị trí cuộn (giảm chuyển động: hệ đứng yên ở khung Hero, chỉ đổi độ mờ)
        const stDim = sampleStage(target.stage).dim;
        const st = opts.reducedMotion ? sampleStage(0) : sampleStage(target.stage);
        const snap = snapNext || frozen;
        snapNext = false;
        const damp = (a, b, lambda, d) => (snap ? b : dampTo(a, b, lambda, d));
        const narrow = camera.aspect < 0.9;
        const xScale = narrow ? 0.3 : 1;
        const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        // Hero: tâm hệ ngang hàng với tên; Liên hệ: tâm hệ nằm sau nút "Kết nối"
        const stageNow = opts.reducedMotion ? 0 : target.stage;
        const heroWeight = Math.max(0, 1 - Math.min(stageNow, 1));
        const endWeight = Math.max(0, stageNow - (STAGES.length - 2));
        const focusWorldY = (target.focusY * heroWeight + (target.focusEndY - target.endOffset) * endWeight) * tanHalf * viewDist;
        const halfWidth = tanHalf * viewDist * camera.aspect;
        const splitWeight = target.focusX ? heroWeight : 0;
        const focusWorldX = target.focusX * halfWidth * splitWeight;
        // Vòng ngoài chiếm khoảng nửa chiều rộng màn hình.
        const heroScale = Math.min(0.78, halfWidth * 0.505 / RINGS[RINGS.length - 1].r);
        const lam = 3.2;
        cur.x = damp(cur.x, st.x * xScale + focusWorldX, lam, dt);
        cur.y = damp(cur.y, st.y + focusWorldY, lam + endWeight * 5, dt);
        cur.rx = damp(cur.rx, st.rx, lam, dt);
        cur.rz = damp(cur.rz, st.rz + splitWeight * 0.34, lam, dt);
        cur.s = damp(cur.s, lerp(st.s * (narrow ? 0.92 : 1), heroScale, splitWeight), lam, dt);
        const fade = opts.reducedMotion ? Math.min(0.68, target.stage * 0.5) : 0;
        cur.dim = damp(cur.dim, Math.min(0.85, Math.max(fade, stDim) + (narrow && target.stage > 0.5 ? 0.12 : 0)), lam, dt);
        const pl = 2.4;
        cur.px = damp(cur.px, opts.reducedMotion ? 0 : target.px, pl, dt);
        cur.py = damp(cur.py, opts.reducedMotion ? 0 : target.py, pl, dt);

        system.position.set(cur.x, cur.y, 0);
        system.scale.setScalar(cur.s);
        // Cả hệ nghiêng nhẹ theo con trỏ
        system.rotation.set(cur.rx + cur.py * 0.16, cur.px * 0.28, cur.rz + cur.px * -0.05);

        camera.position.set(cur.px * 0.45, cur.py * 0.3, viewDist);
        camera.lookAt(0, 0, 0);

        core.rotation.y = time * 0.07;
        const b = boost * boost;
        core.scale.setScalar(1 + splitWeight * 0.16 + b * 0.05);
        halo.scale.setScalar(core.scale.x * 1.55);
        halo.material.uniforms.uStrength.value = 0.88 + b * 2.2;
        if (flare.visible) {
            view.subVectors(camera.position, system.position).normalize();
            side.crossVectors(camera.up, view).normalize();
            up.crossVectors(view, side);
            const angle = 2.22 + 0.24 * cur.px + 0.08 * Math.sin(time * 0.45);
            const radius = cur.s * core.scale.x;
            flare.position.copy(system.position).addScaledVector(side, radius * Math.cos(angle))
                .addScaledVector(up, radius * Math.sin(angle)).addScaledVector(view, radius * 0.14);
            flare.scale.setScalar(radius * (1.34 + 0.17 * Math.sin(time * 1.6) + 1.8 * b));
            flare.material.opacity = 0.84 + 0.14 * Math.cos(time * 1.6);
        }

        rings.forEach((ring) => {
            const c = ring.cfg;
            ring.precess.rotation.y = c.phase + time * c.precess;
            if (c.spin) ring.spin.rotation.y = time * c.spin;
            if (c.kind === 'band') {
                ring.mat.uniforms.uTime.value = time;
                return;
            }
            const head = (time * c.streak + c.phase * 0.13) % 1;
            ring.uniforms.uHead.value = head;
            ring.sats.forEach((sat) => {
                const u = ((head + sat.offset) % 1) * TAU * (c.arc || 1);
                sat.sprite.position.set(c.r * Math.cos(u), 0, c.r * Math.sin(u));
                const pulse = 0.85 + 0.15 * Math.sin(time * 2.1 + c.phase * 3);
                const base = sat.beacon ? 0.44 : c.kind === 'light' ? 0.2 : 0.26;
                sat.grow = snap ? (sat.beacon && sat.beacon === hovered ? 2 : 1) : dampTo(sat.grow, sat.beacon && sat.beacon === hovered ? 2 : 1, 8, dt);
                // điểm sáng là lối tắt: nhịp đập rõ hơn một chút để mời bấm
                const beat = sat.beacon ? 0.9 + 0.22 * Math.max(0, Math.sin(time * 1.9 + c.phase)) : pulse;
                sat.sprite.scale.setScalar(base * beat * sat.grow);
            });
        });

        dustMat.uniforms.uTime.value = time;
        dust.rotation.y = time * 0.006 + target.stage * 0.08;
        // bầu trời sao và thị sai rất nhẹ khi cuộn
        starMat.uniforms.uTime.value = time;
        starField.rotation.y = time * 0.0012 + target.stage * 0.02;
        starField.rotation.x = target.stage * 0.012;
        spikeStars.forEach((st) => {
            const k = 0.88 + 0.12 * Math.sin(time * st.speed + st.phase);
            st.sp.scale.setScalar(st.base * k);
            st.sp.material.opacity = 0.75 + 0.25 * k;
        });
        galMat.uniforms.uTime.value = time;
        galDisk.rotation.y = time * 0.012;
        placeRocks(time);
        // sao băng
        if (!frozen && themeName === 'dark') {
            met.next -= dt;
            if (met.next <= 0 && !met.life) {
                const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
                const hh = 40 * tanH, ww = hh * camera.aspect;
                const goRight = rand() < 0.5;
                met.from.set((rand() * 0.9 - 0.45) * ww * 2 * 0.7, hh * (0.35 + rand() * 0.5), -40);
                met.dir.set(goRight ? 1 : -1, -0.42 - rand() * 0.3, 0).normalize();
                met.t = 0;
                met.life = 0.9 + rand() * 0.5;
                meteor.visible = true;
            }
            if (met.life) {
                met.t += dt;
                const k = met.t / met.life;
                const len = 6.5;
                const head = met.from.clone().addScaledVector(met.dir, k * 26);
                meteor.position.copy(head).addScaledVector(met.dir, -len / 2);
                meteor.rotation.z = Math.atan2(met.dir.y, met.dir.x);
                meteor.scale.set(len * Math.min(1, k * 4), 0.055, 1);
                meteorMat.uniforms.uA.value = Math.sin(Math.min(1, k) * Math.PI);
                if (k >= 1) {
                    met.life = 0;
                    meteor.visible = false;
                    met.next = 6 + rand() * 8;
                }
            }
        } else meteor.visible = false;
        dust.rotation.x = target.stage * 0.025;

        // Đồng hồ quỹ đạo: đi cùng vị trí / tỉ lệ của hệ, mặt luôn hướng về người xem và hơi ngả ra sau
        clock.position.copy(system.position);
        clock.scale.copy(system.scale);
        clock.rotation.set(-0.34 + cur.py * 0.14, cur.px * 0.22, 0);
        const now = clockNow();
        const sec = now.getSeconds() + now.getMilliseconds() / 1000;
        const min = now.getMinutes() + sec / 60;
        const hr = (now.getHours() % 12) + min / 60;
        onDial(hourBody, R_HOUR, hr / 12);
        onDial(minBody, R_MIN, min / 60);
        onDial(secBody, R_DIAL, sec / 60);
        hourBody.rotation.y = time * 0.4;
        hourArcMat.uniforms.uArc.value = hr / 12;
        minArcMat.uniforms.uArc.value = min / 60;
        secTrailMat.uniforms.uHead.value = sec / 60;
        secBody.visible = !frozen;

        // Ánh sáng theo buổi trong ngày
        skyAt(now.getHours() + min / 60, skyLight);
        key.color.copy(skyLight.key);
        key.intensity = skyLight.ki;
        rim.color.copy(skyLight.rim);
        rim.intensity = skyLight.ri;
        coreLight.color.copy(skyLight.halo);
        if (themeName === 'dark') {
            halo.material.uniforms.uColor.value.copy(skyLight.halo).multiplyScalar(0.8);
            nebula.material.color.copy(skyLight.neb);
            streakTmp.copy(skyLight.streak).multiplyScalar(THEMES.dark.streakGain);
            rings.forEach((ring) => ring.uniforms && ring.uniforms.uStreakColor.value.copy(streakTmp));
        }

        // Chòm sao "NHN" tụ lại ở phần Liên hệ
        const fe = 1 - Math.min(1, target.endOffset);
        const formTarget = fe * fe * (3 - 2 * fe);
        cur.form = snap ? formTarget : dampTo(cur.form, formTarget, 1.7, dt);
        consMat.uniforms.uForm.value = cur.form;
        consMat.uniforms.uTime.value = time;
        const lf = Math.min(1, Math.max(0, (cur.form - 0.72) / 0.28));
        consLines.material.opacity = lf * (themeName === 'light' ? 0.7 : 0.62);

        // Khối hình học: thị sai theo chiều sâu khi cuộn
        solids.forEach((s) => {
            s.line.rotation.x += s.spin * dt;
            s.line.rotation.y += s.spin * 0.7 * dt;
            s.line.position.set(
                s.base.x - cur.px * 0.4 * s.depth,
                s.base.y + target.stage * 1.6 * s.depth - cur.py * 0.25 * s.depth,
                s.base.z
            );
        });

        // Độ mờ của canvas theo khu vực (đọc nội dung dễ hơn)
        const opacity = 1 - cur.dim;
        if (Math.abs(opacity - lastDim) > 0.004) {
            canvas.style.opacity = opacity.toFixed(3);
            lastDim = opacity;
        }
    }

    function render() {
        if (bloomEnabled && composer) composer.render();
        else renderer.render(scene, camera);
    }

    // Hạ tải một bậc theo mức chậm đo được (avg = giây/khung ở nhịp 60):
    // Máy yếu đã tắt bloom từ đầu. Giảm dần độ phân giải trước khi hạ nhịp vẽ.
    let prCeil = Infinity;
    function lighten(avg) {
        const floor = prFloor();
        if (pixelRatio > floor + 0.05) {
            // nhớ mức đã thấy chậm: về sau không tự nâng lại tới đó (tránh nâng-hạ lặp lại, mỗi lần là một cú khựng)
            prCeil = Math.min(prCeil, pixelRatio);
            // số điểm ảnh tỉ lệ thuận với thời gian vẽ → hạ đúng mức cần, không bậc thang mò mẫm
            const f = Math.min(0.88, Math.max(0.6, Math.sqrt(0.0167 / avg) * 0.95));
            prScale = Math.max(floor, pixelRatio * f) / PR_MAX;
            resize(true);
            return true;
        }
        if (low && !steady30) {
            steady30 = true;
            return true;
        }
        if (bloomEnabled) {
            noBloom = true;
            bloomEnabled = false;
            return true;
        }
        return false;
    }

    // Điện thoại đã hạ tới độ nét tối thiểu mà vẫn không đủ ~50 hình/giây: giữ nhịp đều 30 hình/giây
    // (nhịp đều 30 trông mượt hơn hẳn 40–55 lúc lên lúc xuống)
    let steady30 = false;
    function frame(now) {
        rafId = 0;
        if (!running) return;
        // 60 hình/giây khi mở trang, cuộn, rê chuột hoặc bấm lõi. Khi đọc, chỉ vẽ 30.
        // Cộng dồn mốc vẽ để giữ đúng nhịp cả trên màn hình 120/144/165 Hz.
        const paused = pausedAt !== null;
        const nextStride = steady30 || (now >= activeUntil && boost <= 0) ? 2 : 1;
        if (!opts.reducedMotion && !paused && nextStride >= stride && now + 0.5 < nextDraw) {
            rafId = requestAnimationFrame(frame);
            return;
        }
        const dt = paused ? 0 : Math.max(0, Math.min(0.05, (now - last) / 1000));
        // Khoảng vừa qua thuộc nhịp cũ. Chuẩn hoá từng mẫu trước khi lấy trung bình
        // để đổi nhịp giữa chừng không bị hiểu nhầm là máy chậm.
        const frameCost = dt / stride;
        const interval = frameMs * nextStride;
        if (nextStride !== stride || now - nextDraw >= interval) nextDraw = now;
        nextDraw += interval;
        stride = nextStride;
        last = now;
        update(dt);
        render();
        needsRender = false;

        // Độ phân giải động: chậm thì hạ, dư sức thì nâng lại (tới 4K)
        if (!opts.reducedMotion && !paused) {
            if (drs.skip > 0) drs.skip--;
            else {
                drs.acc += frameCost;
                drs.n++;
                // Đo bằng các khung hình thực, không chặn luồng chính để đọc lại GPU.
                if (drs.n >= (drs.checks === 0 ? 8 : drs.checks < 3 ? 36 : 60)) {
                    const norm = drs.acc / drs.n;
                    drs.acc = drs.n = 0;
                    drs.checks++;
                    if (norm > (low ? 0.0195 : 0.024)) {
                        drs.lockUntil = now + 25000;
                        lighten(norm);
                    } else if (stride === 1 && norm < 0.0175 && prScale < 1 && drs.checks > 1 && now > drs.lockUntil && pixelRatio < Math.min(PR_MAX, prCeil) - 0.1) {
                        const next = Math.min(1, prScale + 0.1, (prCeil - 0.06) / PR_MAX);
                        if (next > prScale + 0.02) {
                            prScale = next;
                            resize(true);
                        }
                    }
                }
            }
        }

        if (opts.onFrame) opts.onFrame(rings[0] ? ((rings[0].uniforms.uHead.value * 360) % 360) : 0);
        // resize() trong lúc điều chỉnh độ nét có thể đã hẹn khung tiếp theo.
        if (running && !rafId && ((!opts.reducedMotion && !paused) || needsRender)) rafId = requestAnimationFrame(frame);
    }

    function requestRender() {
        needsRender = true;
        activeUntil = Math.max(activeUntil, performance.now() + 1000);
        if (running && !rafId) rafId = requestAnimationFrame(frame);
    }

    function start() {
        if (running || document.hidden) return;
        running = true;
        drs.acc = drs.n = 0;
        drs.skip = 10; // bỏ qua vài khung đầu sau khi quay lại tab
        nextDraw = last = performance.now();
        activeUntil = last + 3000;
        rafId = requestAnimationFrame(frame);
    }
    function stop() {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
        rafId = 0;
    }

    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    // giảm chuyển động: hệ đứng yên nhưng đồng hồ vẫn đúng giờ (vẽ lại mỗi 30 giây)
    if (opts.reducedMotion) window.setInterval(() => requestRender(), 30000);
    window.addEventListener('resize', () => resize(false), { passive: true });
    if (window.visualViewport) {
        let vvT = 0, lastScale = window.visualViewport.scale;
        window.visualViewport.addEventListener('resize', () => {
            if (Math.abs(window.visualViewport.scale - lastScale) < 0.05) return;
            lastScale = window.visualViewport.scale;
            clearTimeout(vvT);
            vvT = setTimeout(() => resize(true), 250);
        });
    }

    /* ---- Khởi động ---- */
    applyTheme(themeName);
    resize(true);
    const ready = (async () => {
        // sao băng đang ẩn cũng được biên dịch luôn, để lần đầu nó xuất hiện không bị khựng
        meteor.visible = true;
        try {
            // biên dịch song song nếu trình duyệt hỗ trợ (không chặn trang), nếu không thì biên dịch thường
            if (renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
            else renderer.compile(scene, camera);
        } catch (err) {
            /* trình duyệt cũ: biên dịch khi vẽ khung đầu */
        }
        meteor.visible = false;
        start();
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    })();

    /* ---- Chọn bằng con trỏ: tính trong không gian màn hình (dễ trúng hơn raycast với điểm nhỏ) ---- */
    const tmpV = new THREE.Vector3();
    const coreV = new THREE.Vector3();
    function toScreen(worldPos) {
        tmpV.copy(worldPos).project(camera);
        const r = canvas.getBoundingClientRect();
        return { x: r.left + ((tmpV.x + 1) / 2) * r.width, y: r.top + ((1 - tmpV.y) / 2) * r.height, behind: tmpV.z > 1 };
    }
    function coreInfo() {
        core.getWorldPosition(coreV);
        const c = toScreen(coreV);
        const dist = camera.position.distanceTo(coreV);
        const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const radius = (cur.s * core.scale.x / (dist * tanHalf)) * (canvas.getBoundingClientRect().height / 2);
        return { x: c.x, y: c.y, radius, dist };
    }
    function beaconList() {
        const out = [];
        rings.forEach((ring) =>
            ring.sats.forEach((sat) => {
                if (sat.beacon) out.push(sat);
            })
        );
        return out;
    }
    function pick(x, y, tolerance = 26) {
        const ci = coreInfo();
        let best = null;
        let bestD = tolerance;
        beaconList().forEach((sat) => {
            const wp = sat.sprite.getWorldPosition(new THREE.Vector3());
            const sp = toScreen(wp);
            if (sp.behind) return;
            // bị lõi che: ở phía sau lõi và nằm trong đĩa của lõi
            const hidden = camera.position.distanceTo(wp) > ci.dist && Math.hypot(sp.x - ci.x, sp.y - ci.y) < ci.radius * 0.95;
            if (hidden) return;
            const d = Math.hypot(sp.x - x, sp.y - y);
            if (d < bestD) {
                bestD = d;
                best = { type: 'beacon', id: sat.beacon, x: sp.x, y: sp.y };
            }
        });
        if (best) return best;
        if (Math.hypot(x - ci.x, y - ci.y) < ci.radius) return { type: 'core', x: ci.x, y: ci.y };
        return null;
    }

    return {
        ready,
        pick,
        setHover(id) {
            if (hovered === id) return;
            hovered = id;
            requestRender();
        },
        beaconScreen(id) {
            const sat = beaconList().find((s) => s.beacon === id);
            return sat ? toScreen(sat.sprite.getWorldPosition(new THREE.Vector3())) : null;
        },
        coreScreen() {
            return coreInfo();
        },
        pulse() {
            if (opts.reducedMotion || pausedAt !== null) return;
            boost = 1;
            requestRender();
        },
        setPaused(on) {
            pausedAt = on ? Date.now() : null;
            boost = 0;
            last = nextDraw = performance.now();
            requestRender();
        },
        setStage(s, endOffset = 0) {
            target.stage = s;
            if (target.endOffset !== endOffset) {
                target.endOffset = endOffset;
                placeConstellation();
            }
            requestRender();
        },
        setPointer(x, y) {
            if (opts.reducedMotion || pausedAt !== null || (x === target.px && y === target.py)) return;
            target.px = x;
            target.py = y;
            requestRender();
        },
        setSky(ndcY, ndcH) {
            sky.y = ndcY;
            sky.h = ndcH;
            placeConstellation();
            requestRender();
        },
        setFocus(ndcY, endNdcY = 0, ndcX = 0) {
            target.focusX = ndcX;
            target.focusY = ndcY;
            target.focusEndY = endNdcY;
            requestRender();
        },
        setTheme(name) {
            applyTheme(name);
        },
        start,
        stop
    };
}
