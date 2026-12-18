import * as THREE from 'three';
import { COMMON, MORPH } from './glsl';

/* Vũ trụ hạt: tới hàng triệu điểm sáng, mỗi hạt chỉ mang 4 số ngẫu nhiên.
   Vị trí, độ sáng, màu và morph giữa 6 chế độ đều tính trên GPU.
   Số hạt hiển thị điều chỉnh bằng drawRange (không cần dựng lại bộ đệm). */

const VERT = /* glsl */ `
${COMMON}
${MORPH}
attribute float aW;
uniform float uPointScale;
uniform float uPixelRatio;
uniform float uPtGain;
varying vec3 vCol;
varying float vA;

struct Pt { vec3 pos; float size; float bright; float cmix; float vis; };

Pt ptInit() { Pt p; p.pos = vec3(0.0); p.size = 0.0; p.bright = 0.0; p.cmix = 0.0; p.vis = 0.0; return p; }

// bụi sáng trôi trên thành phố + dòng năng lượng bốc lên từ quảng trường trung tâm
Pt ptVoxel(vec4 s) {
    Pt p = ptInit();
    float a = s.y * 6.2832;
    if (s.w < 0.12) {
        float r = sqrt(s.x) * 75.0;
        a += uFlow * 0.015;
        p.pos = vec3(cos(a) * r, 0.8 + s.z * 18.0 + sin(uTime * 0.35 + s.w * 60.0) * 0.4, sin(a) * r);
        p.size = 0.07;
        p.bright = 0.12 + sparkle(s.x, 0.4 + uTreble * 3.0) * uTreble * 3.0;
        p.cmix = s.z;
        p.vis = 1.0;
    } else if (s.w < 0.2) {
        float t = fract(s.z + uFlow * 0.12);
        float rr = 0.6 + s.x * (3.0 + t * 7.0) * (1.0 + uBassL * 1.5);
        a += t * 3.0 + uFlow * 0.4;
        p.pos = vec3(cos(a) * rr, t * 38.0, sin(a) * rr);
        p.size = 0.09;
        p.bright = (0.35 + uBassL * 1.6 + uBeat * 0.8) * (1.0 - t);
        p.cmix = 0.1;
        p.vis = 1.0;
    }
    return p;
}

// bọt sóng phát sáng nằm trên mặt đại dương số
Pt ptOcean(vec4 s) {
    Pt p = ptInit();
    if (s.w > 0.4) return p;
    float r = sqrt(s.x) * 85.0;
    float a = s.y * 6.2832;
    vec2 g = vec2(cos(a), sin(a)) * r;
    float h = oceanHeight(g, r);
    p.pos = vec3(g.x, h + 0.15 + s.z * 0.8 + smoothstep(2.5, 4.5, h) * s.z * 2.0, g.y);
    p.size = 0.06;
    p.bright = 0.08 + smoothstep(1.8, 4.0, h) * 0.6 + sparkle(s.z, 0.5 + uTreble * 3.0) * uTreble * 2.5;
    p.cmix = 0.3 + s.z * 0.4;
    p.vis = 1.0;
    return p;
}

// cơn bão xoáy: phễu khổng lồ + đĩa mảnh vụn sát mặt đất
Pt ptStorm(vec4 s) {
    Pt p = ptInit();
    float sp = spec(s.x * 0.9);
    if (s.w < 0.82) {
        float h = pow(s.z, 1.25) * 48.0;
        float br = 1.6 + h * 0.5 + pow(s.x, 2.2) * 22.0;
        float ang = s.y * 6.2832 + uFlow * (2.6 / (0.6 + br * 0.12));
        vec3 q = vec3(cos(ang) * br, h, sin(ang) * br);
        float turb = 0.7 + uLevel * 2.2;
        q += vec3(sin(h * 0.31 + uFlow * 1.7 + s.w * 6.0), sin(ang * 3.0 + uFlow) * 0.5, cos(h * 0.27 + uFlow * 1.3 + s.x * 6.0)) * turb;
        q.xz *= 1.0 + uBassL * 0.4 + ripples(br) * 0.2;
        p.pos = q;
        p.size = 0.05 + s.w * 0.02;
        p.bright = 0.18 + sp * 0.9 + uBeat * 0.25 + sparkle(s.w, 0.5 + uTreble * 4.0) * uTreble * 3.0;
        p.cmix = s.z;
    } else {
        float r = 3.0 + pow(s.x, 0.7) * 70.0;
        float ang = s.y * 6.2832 + uFlow * 1.2 / sqrt(r);
        p.pos = vec3(cos(ang) * r, 0.15 + s.z * 0.6 + ripples(r) * 1.5, sin(ang) * r);
        p.size = 0.07;
        p.bright = 0.12 + spec(bandOf(r)) * 0.8 + ripples(r);
        p.cmix = 0.85;
    }
    p.vis = 1.0;
    return p;
}

// gói dữ liệu chạy dọc các đường lưới (nhanh hơn khi treble tăng)
Pt ptGrid(vec4 s) {
    Pt p = ptInit();
    if (s.w > 0.3) return p;
    float line = floor((s.x - 0.5) * 32.0) * 6.0;
    float along = fract(s.z + uLineFlow * (0.03 + 0.05 * s.w)) * 200.0 - 100.0;
    float lift = s.w < 0.06 ? fract(s.z * 3.0 + uLineFlow * 0.08) * 14.0 : 0.08;
    p.pos = s.y > 0.5 ? vec3(along, lift, line) : vec3(line, lift, along);
    if (s.w < 0.06) p.pos = vec3(line, lift, floor((s.z - 0.5) * 32.0) * 6.0);
    p.size = 0.11;
    p.bright = 0.45 + uTreble * 1.2 + spec(bandOf(abs(along))) * 0.6;
    p.cmix = step(0.86, s.x);
    p.vis = 1.0;
    return p;
}

// thiên hà xoắn ốc logarit + lõi phồng
Pt ptGalaxy(vec4 s) {
    Pt p = ptInit();
    float rr;
    vec3 q;
    if (s.w < 0.1) {
        rr = pow(s.x, 2.0) * 9.0;
        vec3 dir = normalize(vec3(s.y - 0.5, (s.z - 0.5) * 0.6, s.w * 10.0 - 0.5) + 0.0001);
        q = dir * rr;
    } else {
        rr = 1.5 + pow(s.x, 1.4) * 78.0;
        float arm = floor(s.y * 4.0);
        float spread = (s.z - 0.5) * (s.z - 0.5) * (s.z - 0.5) * 8.0 * (0.5 + rr * 0.01);
        float ang = arm * 1.5708 + log(rr) * 2.2 + spread + uSpin * 3.0 / sqrt(rr);
        float y = (fract(s.w * 17.3) - 0.5) * (3.0 * exp(-rr * 0.05) + 0.5);
        q = vec3(cos(ang) * rr, y + ripples(rr) * 1.6, sin(ang) * rr);
    }
    p.pos = q + vec3(0.0, uCorePos.y, 0.0);
    float sp = spec(bandOf(rr));
    p.size = 0.07;
    p.bright = (0.16 + sp * 0.9 + exp(-rr * 0.12) * 0.6) + sparkle(s.y, 0.4 + uTreble * 3.0) * uTreble * 2.0;
    p.cmix = clamp(rr / 70.0, 0.0, 1.0);
    p.vis = 1.0;
    return p;
}

// tuyết sáng lấp lánh rơi trên núi pha lê
Pt ptCrystal(vec4 s) {
    Pt p = ptInit();
    if (s.w > 0.3) return p;
    float r = sqrt(s.x) * 95.0;
    float a = s.y * 6.2832;
    float y = mod(s.z * 55.0 - uFlow * (1.2 + s.w * 3.0), 55.0);
    p.pos = vec3(cos(a) * r + sin(uTime * 0.3 + s.z * 30.0) * 0.8, y, sin(a) * r);
    p.size = 0.06;
    p.bright = 0.12 + sparkle(s.z, 0.5 + uTreble * 4.0) * (0.3 + uTreble * 3.0);
    p.cmix = s.w * 3.0;
    p.vis = 1.0;
    return p;
}

Pt ptFor(int m, vec4 s) {
    if (m == 0) return ptVoxel(s);
    if (m == 1) return ptOcean(s);
    if (m == 2) return ptStorm(s);
    if (m == 3) return ptGrid(s);
    if (m == 4) return ptGalaxy(s);
    return ptCrystal(s);
}

void main() {
    vec4 s = vec4(position, aW);
    Pt p = ptFor(uModeA, s);
    if (uMorph > 0.0) {
        Pt b = ptFor(uModeB, s);
        float t = morphAt(length(p.pos.xz) * 0.5 + length(b.pos.xz) * 0.5, s.w);
        // hạt chỉ có ở một phía: hiện ra / tan biến tại chỗ thay vì bay từ gốc toạ độ
        if (p.vis < 0.5) p.pos = b.pos;
        if (b.vis < 0.5) b.pos = p.pos;
        p.pos = mix(p.pos, b.pos, t) + vec3(0.0, sin(t * PI) * uMorphLift * (2.0 + s.x * 8.0), 0.0);
        p.size = mix(p.size, b.size, t);
        p.bright = mix(p.bright, b.bright, t) + sin(t * PI) * 0.3;
        p.cmix = mix(p.cmix, b.cmix, t);
        p.vis = mix(p.vis, b.vis, t);
    }
    if (p.vis < 0.01) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        vA = 0.0;
        return;
    }
    vec4 mv = viewMatrix * vec4(p.pos, 1.0);
    float px = p.size * uPointScale / max(0.1, -mv.z);
    float minPx = 1.1 * uPixelRatio;
    float energy = px < minPx ? (px / minPx) * (px / minPx) : 1.0;
    gl_PointSize = clamp(px, minPx, 7.0 * uPixelRatio);
    gl_Position = projectionMatrix * mv;
    float dist = length(p.pos - cameraPosition);
    float fog = exp(-pow(dist * uFogDensity * 0.85, 2.0));
    vec3 c = mix(uColA, uColB, clamp(p.cmix, 0.0, 1.0));
    c = mix(c, uColC, clamp(p.cmix - 1.0, 0.0, 1.0) + step(0.97, fract(s.x * 31.7)) * 0.8);
    vCol = c * uGlow;
    vA = p.bright * p.vis * energy * fog * uPtGain;
}
`;

const FRAG = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = dot(q, q) * 4.0;
    float a = exp(-d * 4.0) * (1.0 - smoothstep(0.7, 1.0, d));
    gl_FragColor = vec4(vCol, a * vA);
}
`;

export class Particles {
    readonly points: THREE.Points;
    private geo: THREE.BufferGeometry;
    private material: THREE.ShaderMaterial;
    /** bù độ sáng theo số hạt: nhiều hạt cộng dồn không bị cháy trắng, ít hạt vẫn đủ sáng */
    private gain = { value: 1 };
    readonly max: number;

    constructor(uniforms: Record<string, THREE.IUniform>, max: number) {
        this.max = max;
        const pos = new Float32Array(max * 3);
        const w = new Float32Array(max);
        for (let i = 0; i < max; i++) {
            pos[i * 3] = Math.random();
            pos[i * 3 + 1] = Math.random();
            pos[i * 3 + 2] = Math.random();
            w[i] = Math.random();
        }
        this.geo = new THREE.BufferGeometry();
        this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        this.geo.setAttribute('aW', new THREE.BufferAttribute(w, 1));
        this.material = new THREE.ShaderMaterial({
            uniforms: { ...uniforms, uPtGain: this.gain },
            vertexShader: VERT,
            fragmentShader: FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.points = new THREE.Points(this.geo, this.material);
        this.points.frustumCulled = false;
        this.points.renderOrder = 5;
    }

    setCount(n: number) {
        const count = Math.max(0, Math.min(this.max, Math.round(n)));
        this.geo.setDrawRange(0, count);
        this.gain.value = Math.min(1.5, Math.max(0.42, Math.sqrt(260_000 / Math.max(1, count))));
    }

    get count() {
        return this.geo.drawRange.count === Infinity ? this.max : this.geo.drawRange.count;
    }

    dispose() {
        this.geo.dispose();
        this.material.dispose();
    }
}
