import * as THREE from 'three';
import { COMMON, MORPH } from './glsl';

/* Địa hình voxel: hàng chục nghìn khối lập phương 3D thật (InstancedBufferGeometry, 1 lần vẽ).
   Level of Detail theo vành: vùng trung tâm khối nhỏ dày đặc, càng ra xa ô càng lớn gấp đôi
   → địa hình trải tới tận chân trời mà số khối vẫn có giới hạn. Toàn bộ chiều cao, vị trí,
   kích thước và morph giữa 6 chế độ được tính trên GPU từ dữ liệu âm thanh. */

const VERT = /* glsl */ `
${COMMON}
${MORPH}
attribute vec3 aCell;   // x, z, kích thước ô
attribute vec4 aRnd;

varying vec3 vWorld;
varying vec3 vN;
varying vec3 vNL;
varying vec3 vLocal;
varying vec3 vSize;
varying float vGlow;
varying float vTint;
varying float vWin;
varying float vCrys;
varying float vHF;
varying float vSeed;
varying float vSpark;

struct Vox { vec3 pos; vec3 size; vec4 rot; float glow; float tint; float win; float crys; };

Vox voxInit() {
    Vox v;
    v.pos = vec3(0.0); v.size = vec3(0.0); v.rot = vec4(0.0, 1.0, 0.0, 0.0);
    v.glow = 0.0; v.tint = 0.0; v.win = 0.0; v.crys = 0.0;
    return v;
}

// 0 · VOXEL WORLD — thành phố khối lập phương, đường phố có dòng năng lượng chạy
Vox modeVoxel(vec3 c, vec4 r) {
    Vox v = voxInit();
    vec2 g = c.xy; float cs = c.z; float d = length(g);
    vec2 m = abs(g - 12.0 * floor(g / 12.0 + 0.5));
    float road = (min(m.x, m.y) < 0.75 && cs < 2.0) ? 1.0 : 0.0;
    float n1 = nz(g * 0.0055 + 0.13);
    float n2 = nz(g * 0.029 + vec2(0.37, 0.71));
    float tall = pow(n1, 2.2) * 1.7 + pow(n2, 3.0) * 1.1;
    float downtown = smoothstep(75.0, 18.0, d) * 0.6;
    float plaza = smoothstep(13.0, 9.5, d);
    float h = 0.2 + (tall + downtown) * 3.4 * (0.3 + r.x);
    h = floor(h * 2.0 + 0.5) * 0.5;               // chia tầng
    h *= (1.0 - plaza) * (1.0 - road * 0.97);
    float b = bandOf(d + r.y * 8.0);
    float sp = spec(b);
    float rip = ripples(d);
    // bass lan từ quảng trường ra các toà nhà xung quanh (có quán tính, lệch pha từng khối)
    vec4 fl = flowAt(g, d, r.y);
    float lift = fl.r * exp(-d * d / 380.0);
    float audio = sp * (2.4 + 4.0 * r.x) * (1.0 - road * 0.8)
                + lift * 7.0
                + rip * 3.4 + pointerFx(g) * 3.0;
    h = (h + audio) * uHeight + plaza * (0.1 + sp * 1.2 + fl.r * 1.1 + rip);
    float foot = cs * mix(0.52, 0.9, r.y) * (road > 0.5 ? 0.35 : 1.0);
    v.pos = vec3(g.x, 0.0, g.y);
    v.size = vec3(foot, max(h, 0.04), foot * mix(0.8, 1.0, r.z));
    v.glow = plaza * 0.45 + (sp * 1.1 + plaza * (sp + fl.g * 1.5) + rip * 0.9 + lift * 0.2) * uGlowResp;
    v.tint = r.z;
    v.win = (1.0 - plaza) * step(1.4, h) * step(cs, 2.5);
    return v;
}

// 1 · DIGITAL OCEAN — các cột voxel dập dềnh thành đại dương năng lượng
Vox modeOcean(vec3 c, vec4 r) {
    Vox v = voxInit();
    vec2 g = c.xy; float cs = c.z; float d = length(g);
    float h = oceanHeight(g, d);
    v.pos = vec3(g.x, -0.6, g.y);
    v.size = vec3(cs * 0.93, max(h + 0.6, 0.05), cs * 0.93);
    float crest = smoothstep(1.8, 4.2, h);
    v.glow = crest * (0.32 + uTreble * 0.8 * uGlowResp) + (spec(bandOf(d)) * 0.32 + ripples(d) * 0.6) * uGlowResp;
    v.tint = 0.55 + r.z * 0.2;
    return v;
}

// 2 · PARTICLE STORM — voxel nằm sát đất thành sàn equalizer, nhường sân khấu cho cơn bão hạt
Vox modeStorm(vec3 c, vec4 r) {
    Vox v = voxInit();
    vec2 g = c.xy; float cs = c.z; float d = length(g);
    float sp = spec(bandOf(d));
    float rip = ripples(d);
    float h = (0.06 + sp * 0.9 + rip * 1.2 + liftAt(g, d, r.y, 16.0) * 0.8) * uHeight + pointerFx(g) * 0.6;
    v.pos = vec3(g.x, 0.0, g.y);
    v.size = vec3(cs * 0.86, h, cs * 0.86);
    v.glow = (sp * 0.7 + rip * 1.2) * uGlowResp;
    v.tint = r.z * 0.4;
    return v;
}

// 3 · CYBER GRID — cột điện tử mọc tại các nút lưới, phần còn lại thu nhỏ biến mất
Vox modeGrid(vec3 c, vec4 r) {
    Vox v = voxInit();
    vec2 g = c.xy; float cs = c.z; float d = length(g);
    vec2 m = abs(g - 6.0 * floor(g / 6.0 + 0.5));
    bool node = max(m.x, m.y) < cs * 0.5 + 0.001 && cs < 2.5 && d > 7.0;
    v.pos = vec3(g.x, 0.0, g.y);
    if (node) {
        float sp = spec(bandOf(d));
        float rip = ripples(d);
        float h = (0.4 + sp * 9.0 + liftAt(g, d, r.y, 22.0) * 3.5 + rip * 4.0) * uHeight + pointerFx(g) * 3.0;
        v.size = vec3(0.42, h, 0.42);
        v.glow = 0.45 + (sp * 1.4 + rip) * uGlowResp;
        v.tint = r.z;
    }
    return v;
}

// 4 · GALAXY FIELD — các khối bay lên thành tiểu hành tinh quay trong cánh tay xoắn ốc
Vox modeGalaxy(vec3 c, vec4 r) {
    Vox v = voxInit();
    if (r.w > 0.5 || c.z > 2.5) { v.pos = vec3(c.x, 0.0, c.y); return v; }
    float rr = 4.5 + pow(r.x, 0.8) * 58.0;
    float arm = floor(r.y * 3.0);
    float ang = arm * 2.0944 + log(rr) * 2.1 + (r.z - 0.5) * (1.0 - rr * 0.008) + uSpin * 2.6 / sqrt(rr);
    float rip = ripples(rr);
    float y = (hash11(r.w * 913.0) - 0.5) * (2.4 * exp(-rr * 0.04) + 0.5) + rip * 1.6;
    float sp = spec(bandOf(rr));
    float lift = histAt(rr / uPropSpeed + r.x * uJitter).r * exp(-rr * 0.02);
    float s = (0.1 + pow(hash11(r.x * 77.0), 3.0) * 0.55) * (0.75 + sp * 0.9 + lift * 0.35);
    v.pos = vec3(cos(ang) * rr, uCorePos.y + y - s * 0.5, sin(ang) * rr);
    v.size = vec3(s);
    v.rot = vec4(normalize(vec3(r.x - 0.5, r.y - 0.5, r.z - 0.5) + 0.001), uTime * (0.25 + r.w) + r.x * 6.28);
    v.glow = 0.25 + (sp * 1.6 + rip) * uGlowResp;
    v.tint = r.z;
    return v;
}

// 5 · CRYSTAL MOUNTAIN — lăng trụ pha lê mảnh, nghiêng nhẹ, xếp thành dãy núi phát sáng
Vox modeCrystal(vec3 c, vec4 r) {
    Vox v = voxInit();
    vec2 g = c.xy; float cs = c.z; float d = length(g);
    // thung lũng pha lê: cụm tinh thể quanh lõi, đồng cỏ mảnh thấp ở giữa, dãy núi pha lê bao quanh chân trời
    float ridge = 1.0 - abs(texture2D(uNoise, g * 0.0085 + 0.5).b * 2.0 - 1.0);
    ridge = pow(ridge, 2.2);
    float m2 = nz(g * 0.045 + 0.21);
    float cluster = exp(-d * d / 60.0);
    float range = smoothstep(58.0, 120.0, d);
    float sp = spec(bandOf(d + r.y * 6.0));
    float rip = ripples(d);
    float h = cluster * (2.5 + r.x * 5.0)
            + (1.0 - range) * (m2 * 2.6 + ridge * 2.2) * (0.35 + r.x * 0.8)
            + range * (ridge * 46.0 + m2 * 8.0) * (0.55 + r.x * 0.6);
    h = (h + sp * 3.2 * (0.4 + r.x) + flowAt(g, d, r.y).r * 3.5 * cluster + rip * 1.6) * uHeight + pointerFx(g) * 2.0;
    float foot = cs * mix(0.2, 0.5, r.y);
    v.pos = vec3(g.x, 0.0, g.y);
    v.size = vec3(foot, max(h, 0.05), foot);
    v.rot = vec4(normalize(vec3(r.z - 0.5, 0.0001, r.w - 0.5)), (r.x - 0.5) * 0.32);
    v.glow = (sp * 0.4 * (0.4 + cluster) + rip * 0.7) * uGlowResp + sparkle(r.w, 1.0) * uTreble * 1.4;
    v.tint = r.z;
    v.crys = 1.0;
    return v;
}

Vox voxFor(int m, vec3 c, vec4 r) {
    if (m == 0) return modeVoxel(c, r);
    if (m == 1) return modeOcean(c, r);
    if (m == 2) return modeStorm(c, r);
    if (m == 3) return modeGrid(c, r);
    if (m == 4) return modeGalaxy(c, r);
    return modeCrystal(c, r);
}

void main() {
    Vox v = voxFor(uModeA, aCell, aRnd);
    if (uMorph > 0.0) {
        Vox b = voxFor(uModeB, aCell, aRnd);
        float t = morphAt(length(aCell.xy), aRnd.z);
        v.pos = mix(v.pos, b.pos, t);
        v.size = mix(v.size, b.size, t);
        vec3 ax = mix(v.rot.xyz, b.rot.xyz, t);
        v.rot = vec4(normalize(ax + vec3(0.0, 0.0001, 0.0)), mix(v.rot.w, b.rot.w, t));
        v.glow = mix(v.glow, b.glow, t) + sin(t * PI) * 0.6;
        v.tint = mix(v.tint, b.tint, t);
        v.win = mix(v.win, b.win, t);
        v.crys = mix(v.crys, b.crys, t);
        v.pos.y += sin(t * PI) * uMorphLift * (1.5 + aRnd.x * 6.0);
    }
    vec3 lp = (position - vec3(0.0, 0.5, 0.0)) * v.size;
    vec3 wp = v.pos + vec3(0.0, v.size.y * 0.5, 0.0) + rotateAxis(lp, v.rot.xyz, v.rot.w);
    vWorld = wp;
    vN = rotateAxis(normal, v.rot.xyz, v.rot.w);
    vNL = normal;
    vLocal = lp;
    vSize = v.size;
    vGlow = v.glow;
    vTint = v.tint;
    vWin = v.win;
    vCrys = v.crys;
    vHF = position.y;
    vSeed = aRnd.w;
    // khối nhỏ lấp lánh khi treble tăng
    vSpark = sparkle(aRnd.y, 1.0) * uTreble * (1.0 - smoothstep(0.4, 1.0, aRnd.y));
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const FRAG = /* glsl */ `
${COMMON}
varying vec3 vWorld;
varying vec3 vN;
varying vec3 vNL;
varying vec3 vLocal;
varying vec3 vSize;
varying float vGlow;
varying float vTint;
varying float vWin;
varying float vCrys;
varying float vHF;
varying float vSeed;
varying float vSpark;

void main() {
    vec3 N = normalize(vN);
    vec3 toCam = cameraPosition - vWorld;
    float dist = length(toCam);
    vec3 V = toCam / dist;
    vec3 an = abs(vNL);

    // viền neon mảnh, giữ độ dày gần như không đổi trên màn hình
    vec3 e = vSize * 0.5 - abs(vLocal);
    float edgeD = an.y > 0.5 ? min(e.x, e.z) : (an.x > 0.5 ? min(e.y, e.z) : min(e.x, e.y));
    float lw = 0.02 + dist * 0.0018;
    float edge = 1.0 - smoothstep(lw * 0.4, lw, edgeD);
    float top = step(0.5, vNL.y);

    // vật liệu tối, bóng
    vec3 albedo = mix(vec3(0.014, 0.026, 0.034), vec3(0.03, 0.062, 0.078), vTint);
    albedo = mix(albedo, uColB * 0.035 + uColA * 0.012, vCrys * 0.7);

    // ánh trăng lạnh từ trên cao
    vec3 L1 = normalize(vec3(-0.35, 0.8, 0.45));
    vec3 col = albedo * (0.3 + 1.2 * max(dot(N, L1), 0.0));

    // ánh sáng lõi năng lượng: khuếch tán + phản chiếu Blinn-Phong
    vec3 toC = uCorePos - vWorld;
    float dc = length(toC);
    vec3 Lc = toC / dc;
    float att = uCoreLight / (1.0 + dc * dc * 0.005);
    float dif = max(dot(N, Lc), 0.0);
    float spc = pow(max(dot(N, normalize(Lc + V)), 0.0), mix(42.0, 110.0, vCrys));
    col += uColA * att * (dif * 0.5 * (0.4 + albedo.g * 6.0) + spc * (0.75 + vCrys * 1.6));

    // ánh viền magenta (điểm nhấn) và phản chiếu bầu trời
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 L2 = normalize(vec3(0.65, 0.2, -0.73));
    col += uColC * max(dot(N, L2), 0.0) * fres * 0.25;
    col += skyColor(reflect(-V, N)) * fres * (0.5 + vCrys * 0.35);

    // tối dần sát mặt đất (giả che khuất môi trường)
    col *= mix(0.4, 1.0, smoothstep(-0.2, 3.0, vWorld.y));

    // phát sáng
    float glow = vGlow * uGlow;
    vec3 neon = mix(uColA, uColB, vTint * 0.7);
    // pha lê mảnh: viền chiếm gần hết bề mặt nên giảm bớt để không cháy trắng
    vec3 em = neon * edge * (0.22 + glow * 1.3) * mix(0.45, 1.0, top) * (1.0 - vCrys * 0.55);
    em += uColA * top * glow * 0.28;
    em += uColC * vSpark * 1.8 * uGlow;

    // cửa sổ sáng trên mặt bên các toà nhà
    if (vWin > 0.01 && top < 0.5 && an.y < 0.5) {
        float hc = an.x > 0.5 ? vLocal.z : vLocal.x;
        vec2 w = vec2(hc, vLocal.y) / vec2(0.15, 0.21);
        vec2 cell = floor(w);
        vec2 f = fract(w);
        float thr = 0.86 - uMid * 0.3;
        float lit = smoothstep(thr, thr + 0.035, hash21(cell + vSeed * 197.0)); // cửa sổ sáng dần, không bật tắt
        float shape = step(0.3, f.x) * step(f.x, 0.7) * step(0.32, f.y) * step(f.y, 0.68);
        vec3 wc = mix(uColA, uColC, step(0.9, hash21(cell * 1.7 + 3.1)));
        em += wc * lit * shape * vWin * (0.22 + uMid * 0.9) * uGlow * (1.0 - smoothstep(25.0, 90.0, dist));
    }

    // pha lê: sáng dần lên đỉnh, ánh viền trong suốt
    em += mix(uColA, uColC, vTint) * vCrys * (pow(vHF, 3.0) * (0.14 + glow * 0.7) + fres * 0.12) * uGlow;

    col += em;
    col = applyFog(col, vWorld);
    gl_FragColor = vec4(col, 1.0);
}
`;

export interface VoxelLayout {
    count: number;
    cells: Float32Array;
    rnd: Float32Array;
}

/** Bố trí ô theo vành LOD (vuông khít nhau): kích thước ô gấp đôi sau mỗi vành */
export function buildLayout(density: number): VoxelLayout {
    const R0 = 36;
    const N0 = Math.max(16, Math.round((R0 / 0.6) * Math.sqrt(density))); // ô trên nửa cạnh vành trong
    const c0 = R0 / N0;
    const rings = [
        { c: c0, rIn: 0, rOut: R0 },
        { c: c0 * 2, rIn: R0, rOut: R0 * 2 },
        { c: c0 * 4, rIn: R0 * 2, rOut: R0 * 4 },
        { c: c0 * 8, rIn: R0 * 4, rOut: R0 * 8 }
    ];
    const cells: number[] = [];
    for (const ring of rings) {
        const n = Math.round(ring.rOut / ring.c);
        for (let ix = -n; ix < n; ix++) {
            for (let iz = -n; iz < n; iz++) {
                const x = (ix + 0.5) * ring.c;
                const z = (iz + 0.5) * ring.c;
                const cheb = Math.max(Math.abs(x), Math.abs(z));
                if (cheb < ring.rIn || cheb >= ring.rOut) continue;
                cells.push(x, z, ring.c);
            }
        }
    }
    const count = cells.length / 3;
    const rnd = new Float32Array(count * 4);
    let s = 7;
    for (let i = 0; i < rnd.length; i++) {
        s = (s * 16807) % 2147483647;
        rnd[i] = (s - 1) / 2147483646;
    }
    return { count, cells: new Float32Array(cells), rnd };
}

export class Voxels {
    readonly mesh: THREE.Mesh;
    private geo: THREE.InstancedBufferGeometry;
    private material: THREE.ShaderMaterial;
    count = 0;

    constructor(uniforms: Record<string, THREE.IUniform>, density: number) {
        this.material = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: VERT,
            fragmentShader: FRAG
        });
        this.geo = this.makeGeometry(density);
        this.mesh = new THREE.Mesh(this.geo, this.material);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 0;
    }

    private makeGeometry(density: number) {
        const layout = buildLayout(density);
        const box = new THREE.BoxGeometry(1, 1, 1);
        box.translate(0, 0.5, 0);
        const geo = new THREE.InstancedBufferGeometry();
        geo.index = box.index;
        geo.setAttribute('position', box.getAttribute('position'));
        geo.setAttribute('normal', box.getAttribute('normal'));
        geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(layout.cells, 3));
        geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(layout.rnd, 4));
        geo.instanceCount = layout.count;
        this.count = layout.count;
        box.dispose();
        return geo;
    }

    /** Đổi mật độ voxel: dựng lại bộ đệm khối, giải phóng bộ đệm cũ trên GPU */
    setDensity(density: number) {
        const old = this.geo;
        this.geo = this.makeGeometry(density);
        this.mesh.geometry = this.geo;
        old.dispose();
    }

    dispose() {
        this.geo.dispose();
        this.material.dispose();
    }
}
