import * as THREE from 'three';
import { COMMON } from './glsl';

/* Mặt sàn tối bóng: lưới điện tử, các đường năng lượng chạy dọc lưới (nhanh dần theo treble),
   vòng sóng xung kích bass và phản chiếu lõi năng lượng. Thêm một trần lưới cho CYBER GRID. */

const VERT = /* glsl */ `
uniform float uLevelY;
varying vec3 vW;
void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    w.y = uLevelY;
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FRAG = /* glsl */ `
${COMMON}
uniform float uFloor;
uniform float uGrid;
uniform float uPulses;
uniform float uCeil;
varying vec3 vW;

float gridLine(vec2 p, float spacing, float width) {
    vec2 q = p / spacing;
    vec2 g = abs(fract(q - 0.5) - 0.5) / max(fwidth(q), vec2(1e-4));
    return 1.0 - clamp(min(g.x, g.y) / width, 0.0, 1.0);
}

float lanePulses(float across, float along, float spacing) {
    float k = floor(across / spacing + 0.5);
    float dl = abs(across - k * spacing);
    float lane = 1.0 - smoothstep(0.03, 0.14, dl);
    float speed = 0.6 + hash11(k * 7.13) * 0.9;
    float dir = hash11(k * 3.31) > 0.5 ? 1.0 : -1.0;
    float x = along * dir + uLineFlow * speed * 16.0 + hash11(k * 1.7) * 300.0;
    float t = fract(x / 46.0);
    return lane * pow(t, 9.0) * step(0.35, hash11(k * 9.7 + floor(x / 46.0)));
}

void main() {
    vec2 p = vW.xz;
    float d = length(p);
    vec3 toCam = cameraPosition - vW;
    float dist = length(toCam);
    vec3 V = toCam / dist;
    vec3 N = vec3(0.0, uCeil > 0.5 ? -1.0 : 1.0, 0.0);

    vec3 col = vec3(0.006, 0.014, 0.018);
    // phản chiếu lõi năng lượng trên sàn bóng
    vec3 Lc = normalize(uCorePos - vW);
    float spc = pow(max(dot(N, normalize(Lc + V)), 0.0), 60.0);
    col += uColA * spc * uCoreLight * 0.35;
    col += uColA * exp(-d * d / 90.0) * uCoreLight * 0.06;

    // lưới
    float fine = gridLine(p, 1.0, 1.0) * 0.25;
    float major = gridLine(p, 6.0, 1.3);
    float fadeGrid = 1.0 - smoothstep(40.0, 160.0, dist);
    col += mix(uFogColor * 3.0, uColB * 0.6, 0.5) * (fine + major * 0.9) * uGrid * fadeGrid;

    // đường năng lượng chạy dọc lưới
    float pl = lanePulses(p.y, p.x, 6.0) + lanePulses(p.x, p.y, 6.0);
    col += mix(uColA, uColC, step(0.9, hash11(floor(p.x * 0.17) + floor(p.y * 0.17) * 7.0))) * pl * uPulses * (0.8 + uTreble * 1.6) * uGlow;

    // vòng sóng xung kích bass
    col += uColA * (ripples(d) * 0.9 + waveFront(d) * 1.3) * uGlow * uGlowResp * exp(-d * 0.012);
    // con trỏ
    col += uColB * pointerFx(p) * 0.25;

    col *= uFloor;
    col = applyFog(col, vW);
    gl_FragColor = vec4(col, 1.0);
}
`;

export class Ground {
    readonly floor: THREE.Mesh;
    readonly ceiling: THREE.Mesh;
    private geo: THREE.PlaneGeometry;
    private floorMat: THREE.ShaderMaterial;
    private ceilMat: THREE.ShaderMaterial;
    readonly params = { uFloor: { value: 1 }, uGrid: { value: 0.3 }, uPulses: { value: 1 }, uCeilVis: { value: 0 } };

    constructor(uniforms: Record<string, THREE.IUniform>) {
        this.geo = new THREE.PlaneGeometry(900, 900, 1, 1);
        this.geo.rotateX(-Math.PI / 2);
        const mk = (ceil: boolean) =>
            new THREE.ShaderMaterial({
                uniforms: {
                    ...uniforms,
                    uFloor: ceil ? this.params.uCeilVis : this.params.uFloor,
                    uGrid: this.params.uGrid,
                    uPulses: this.params.uPulses,
                    uCeil: { value: ceil ? 1 : 0 },
                    uLevelY: { value: ceil ? 30 : 0 }
                },
                vertexShader: VERT,
                fragmentShader: FRAG,
                side: THREE.DoubleSide,
                depthWrite: !ceil,
                transparent: ceil,
                blending: ceil ? THREE.AdditiveBlending : THREE.NormalBlending
            });
        this.floorMat = mk(false);
        this.ceilMat = mk(true);
        this.floor = new THREE.Mesh(this.geo, this.floorMat);
        this.ceiling = new THREE.Mesh(this.geo, this.ceilMat);
        this.floor.frustumCulled = false;
        this.ceiling.frustumCulled = false;
        this.floor.renderOrder = -1;
        this.ceiling.renderOrder = 3;
    }

    set(floor: number, grid: number, pulses: number, ceil: number) {
        this.params.uFloor.value = floor;
        this.params.uGrid.value = grid;
        this.params.uPulses.value = pulses;
        this.params.uCeilVis.value = ceil;
        this.floor.visible = floor > 0.01;
        this.ceiling.visible = ceil > 0.01;
    }

    dispose() {
        this.geo.dispose();
        this.floorMat.dispose();
        this.ceilMat.dispose();
    }
}
