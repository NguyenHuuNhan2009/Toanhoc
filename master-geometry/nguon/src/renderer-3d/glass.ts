// Chất kính màu của khối trong khung 3D, cùng kiểu với hình ở thẻ thư viện (renderer-2d/draw.ts: glassGrad):
// mặt phẳng chuyển sắc theo hướng sáng và có gờ sáng ở mép, mặt tròn xoay đậm dần ra hai bên.
// Màu tính thẳng trong sRGB để trùng mã màu với bản SVG.

import * as THREE from 'three';
import { dot, type V3 } from '../geometry-core/vec3';
import type { View } from '../renderer-2d/camera';

/** độ đục mặc định của mặt khối (doc.ts): ở mức này kính có đúng độ trong của thẻ thư viện */
const BASE_OPACITY = 0.22;
/** hướng ánh sáng trên màn hình (y hướng xuống): từ trên, lệch trái */
const LIT: [number, number] = [-0.42, -0.9];
/** nét dư của mặt cầu dựng thêm và khối cầu: vị trí đốm sáng trên đĩa đơn vị */
const SPOT = 'vec2(-0.35, 0.4)';

const VERT = /* glsl */ `
#if KIND == 0
attribute float aT;
attribute float aLam;
attribute float aEdge;
varying float vT;
varying float vLam;
varying float vEdge;
#else
varying vec3 vN;
#endif
void main() {
#if KIND == 0
    vT = aT;
    vLam = aLam;
    vEdge = aEdge;
#else
    vN = normalize(normalMatrix * normal);
#endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uAccent;
uniform float uK;
uniform float uFlat;
uniform float uDark;
uniform float uSel;
uniform float uPx;
#if KIND == 0
varying float vT;
varying float vLam;
varying float vEdge;
#else
uniform vec3 uAxis;
uniform vec3 uSide;
varying vec3 vN;
#endif

vec3 tone(float k) {
    return k >= 0.0 ? mix(uColor, vec3(1.0), k) : uColor * (1.0 + k);
}
vec4 stop3(vec4 a, vec4 b, vec4 c, float m, float t) {
    return t < m ? mix(a, b, t / m) : mix(b, c, (t - m) / (1.0 - m));
}

void main() {
    vec4 o;
#if KIND == 0
    float t = clamp(vT, 0.0, 1.0);
    if (uFlat > 0.0) {
        o = vec4(mix(tone(0.34), uColor, t), uFlat);
    } else {
        float k = vLam * 0.3;
        vec4 light = gl_FrontFacing
            ? stop3(vec4(tone(0.62 + k), 0.62), vec4(tone(0.3 + k), 0.4), vec4(tone(0.02), 0.5), 0.55, t)
            : mix(vec4(tone(0.34), 0.42), vec4(tone(-0.05), 0.6), t);
        vec4 night = gl_FrontFacing
            ? stop3(vec4(tone(0.42 + k), 0.46), vec4(tone(0.12), 0.26), vec4(tone(-0.1), 0.34), 0.5, t)
            : mix(vec4(tone(0.1), 0.3), vec4(tone(-0.3), 0.4), t);
        o = mix(light, night, uDark);
        o.a = 1.0 - pow(1.0 - o.a, uK);
    }
    // gờ sáng: một nét mảnh chạy sát phía trong mép mặt
    if (gl_FrontFacing || uFlat > 0.0) {
        float px = vEdge / max(fwidth(vEdge), 1e-6) / uPx;
        float w = 0.55 + uSel * 0.9;
        float r = (1.0 - smoothstep(w, w + 0.6, abs(px - 1.7 - uSel))) * max(mix(0.75, 0.32, uDark) * min(1.0, uK) * (uFlat > 0.0 ? 0.6 : 1.0), uSel * 0.62);
        vec3 rc = mix(mix(vec3(1.0), tone(0.6), uDark), uAccent, uSel);
        float a = r + o.a * (1.0 - r);
        o = vec4((rc * r + o.rgb * o.a * (1.0 - r)) / max(a, 1e-4), a);
    }
#elif KIND == 1
    vec3 n = normalize(vN);
    float along = dot(n, uAxis);
    vec3 q = n - uAxis * along;
    float ql = length(q);
    if (ql < 0.02) {
        o = mix(vec4(tone(0.5), 0.26), vec4(tone(0.2), 0.2), uDark);
    } else {
        float t = clamp(dot(q / ql, uSide) * 0.5 + 0.5, 0.0, 1.0);
        vec4 light = t < 0.24 ? mix(vec4(tone(0.12), 0.62), vec4(tone(0.86), 0.66), t / 0.24) : stop3(vec4(tone(0.86), 0.66), vec4(tone(0.4), 0.4), vec4(tone(0.0), 0.66), 0.474, (t - 0.24) / 0.76);
        vec4 night = t < 0.24 ? mix(vec4(tone(0.05), 0.42), vec4(tone(0.62), 0.48), t / 0.24) : stop3(vec4(tone(0.62), 0.48), vec4(tone(0.1), 0.24), vec4(tone(-0.1), 0.46), 0.474, (t - 0.24) / 0.76);
        o = mix(light, night, uDark);
        // mặt trước và mặt sau cùng phủ lên một điểm ảnh
        o.a = 1.0 - sqrt(1.0 - o.a);
    }
    o.a = 1.0 - pow(1.0 - o.a, uK);
#else
    vec2 p = normalize(vN).xy;
    vec2 f = ${SPOT};
    vec2 d = p - f;
    float L = max(length(d), 1e-4);
    d /= L;
    float R = KIND == 3 ? 1.05 : 1.25;
    float b = dot(f, d);
    float t = clamp(L / (-b + sqrt(max(b * b - dot(f, f) + R * R, 0.0))), 0.0, 1.0);
#if KIND == 3
    vec4 light = stop3(vec4(vec3(1.0), 0.7), vec4(tone(0.55), 0.16), vec4(tone(0.1), 0.46), 0.5, t);
    vec4 night = stop3(vec4(tone(0.6), 0.36), vec4(tone(0.0), 0.1), vec4(tone(0.0), 0.36), 0.5, t);
#else
    vec4 light = stop3(vec4(vec3(1.0), 0.95), vec4(tone(0.45), 0.5), vec4(tone(-0.04), 0.62), 0.4, t);
    vec4 night = stop3(vec4(tone(0.75), 0.6), vec4(tone(0.2), 0.34), vec4(tone(-0.2), 0.42), 0.4, t);
#endif
    o = mix(light, night, uDark);
    o.a = 1.0 - pow(1.0 - (1.0 - sqrt(1.0 - o.a)), uK);
#endif
#if KIND == 0
    float tint = uFlat > 0.0 ? 0.3 : 0.07;
#else
    float tint = 0.16;
#endif
    o.rgb = mix(o.rgb, uAccent, uSel * tint);
    o.a = min(1.0, o.a + uSel * tint * 0.4);
    gl_FragColor = o;
}`;

/** 0 mặt phẳng · 1 mặt nón, trụ · 2 khối cầu · 3 mặt cầu dựng thêm quanh hình */
export type GlassKind = 0 | 1 | 2 | 3;

const rgb = (hex: string): THREE.Vector3 => {
    const n = parseInt(hex.slice(1), 16);
    return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** flat > 0: mặt màu đều (mặt phẳng, đa giác, thiết diện) với đúng độ đục đó thay cho chất kính */
export function glassMaterial(kind: GlassKind, o: { color: string; opacity: number; dark: boolean; selected?: boolean; flat?: boolean; px: number }): THREE.ShaderMaterial {
    const m = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        defines: { KIND: kind },
        uniforms: {
            uColor: { value: rgb(o.color) },
            uAccent: { value: rgb(o.dark ? '#b9adfb' : '#8d7df0') },
            uK: { value: Math.min(12, o.opacity / (kind === 3 ? 0.18 : BASE_OPACITY)) },
            uFlat: { value: o.flat ? o.opacity : 0 },
            uDark: { value: o.dark ? 1 : 0 },
            uSel: { value: o.selected ? 1 : 0 },
            uPx: { value: o.px },
            uAxis: { value: new THREE.Vector3(0, 0, 1) },
            uSide: { value: new THREE.Vector3(1, 0, 0) }
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    // mặt sau vẽ trước, mặt trước vẽ sau
    m.forceSinglePass = false;
    return m;
}

/** các mặt phẳng của một vật: chia hình quạt từ tâm mặt; dải chuyển sắc tính lại theo góc nhìn */
export class GlassFaces {
    readonly geo = new THREE.BufferGeometry();
    private readonly parts: { from: number; pts: V3[]; c: V3; n: V3 }[] = [];
    private readonly t: THREE.BufferAttribute;
    private readonly lam: THREE.BufferAttribute;

    constructor(faces: { pts: V3[]; n: V3 }[]) {
        const pos: number[] = [],
            edge: number[] = [],
            idx: number[] = [];
        for (const f of faces) {
            const from = pos.length / 3;
            const c: V3 = [0, 1, 2].map((i) => f.pts.reduce((s, p) => s + p[i], 0) / f.pts.length) as V3;
            for (const p of f.pts) {
                pos.push(...p);
                edge.push(0);
            }
            pos.push(...c);
            edge.push(1);
            const n = f.pts.length;
            for (let i = 0; i < n; i++) idx.push(from + n, from + i, from + ((i + 1) % n));
            this.parts.push({ from, pts: f.pts, c, n: f.n });
        }
        const N = edge.length;
        this.t = new THREE.BufferAttribute(new Float32Array(N), 1);
        this.lam = new THREE.BufferAttribute(new Float32Array(N), 1);
        this.geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        this.geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
        this.geo.setAttribute('aT', this.t);
        this.geo.setAttribute('aLam', this.lam);
        this.geo.setIndex(idx);
    }

    sync(view: View, light: V3) {
        const at = (p: V3) => {
            const [x, y] = view.project(p);
            return -(x * LIT[0] + y * LIT[1]);
        };
        for (const f of this.parts) {
            const ts = f.pts.map(at);
            const lo = Math.min(...ts),
                span = Math.max(1e-6, Math.max(...ts) - lo);
            const lam = Math.abs(dot(f.n, light));
            ts.forEach((t, i) => this.t.setX(f.from + i, (t - lo) / span));
            this.t.setX(f.from + ts.length, (at(f.c) - lo) / span);
            for (let i = 0; i <= ts.length; i++) this.lam.setX(f.from + i, lam);
        }
        this.t.needsUpdate = true;
        this.lam.needsUpdate = true;
    }
}

/** lưới sàn mờ dần ra xa tâm */
export function gridMaterial(color: string, opacity: number, radius: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uA; uniform float uR; varying vec2 vP; void main() { gl_FragColor = vec4(uColor, uA * (1.0 - smoothstep(uR * 0.3, uR, length(vP)))); }`,
        uniforms: { uColor: { value: rgb(color) }, uA: { value: opacity }, uR: { value: radius } },
        transparent: true,
        depthWrite: false
    });
}
