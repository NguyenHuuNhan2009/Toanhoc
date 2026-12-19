import * as THREE from 'three';
import { COMMON } from './glsl';

/* Vùng năng lượng trung tâm: khối cầu plasma biến dạng theo bass, quầng sáng và cột sáng thể tích. */

const SPHERE_VERT = /* glsl */ `
${COMMON}
varying vec3 vN;
varying vec3 vW;
varying float vD;
void main() {
    vec3 n = normalize(position);
    float lat = acos(clamp(n.y, -1.0, 1.0)) / PI;
    float lon = atan(n.z, n.x) / (2.0 * PI) + 0.5;
    float sp = spec(0.03 + abs(lat - 0.5) * 1.1);
    float nn = texture2D(uNoise, vec2(lon * 2.0 + uFlow * 0.02, lat * 1.5 - uFlow * 0.015)).g - 0.5;
    float d = nn * (0.2 + uBassL * 0.5) + sp * 0.32 + uBeat * 0.16;
    vD = d;
    vec4 w = modelMatrix * vec4(n * (1.0 + d), 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const SPHERE_FRAG = /* glsl */ `
${COMMON}
varying vec3 vN;
varying vec3 vW;
varying float vD;
void main() {
    vec3 V = normalize(cameraPosition - vW);
    float f = pow(1.0 - max(dot(normalize(vN), V), 0.0), 2.0);
    // vỏ plasma: lòng sâu bão hoà màu, viền sáng, vài điểm nóng magenta theo bass
    vec3 inner = mix(uColB, uColA, 0.45) * 0.32;
    vec3 rim = mix(uColA, vec3(1.0), 0.3);
    vec3 col = mix(inner, rim, f);
    col += uColC * smoothstep(0.12, 0.45, vD) * 0.55;
    col += vec3(0.85, 1.0, 1.0) * pow(1.0 - f, 10.0) * 0.3;
    col *= (0.6 + (uLevel * 0.5 + uBeat * 0.55) * uGlowResp) * uGlow;
    gl_FragColor = vec4(col, 1.0);
}
`;

const HALO_VERT = /* glsl */ `
varying vec2 vUv;
uniform float uHaloScale;
void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * uHaloScale;
    gl_Position = projectionMatrix * mv;
}
`;

const HALO_FRAG = /* glsl */ `
${COMMON}
varying vec2 vUv;
void main() {
    float r = length(vUv - 0.5) * 2.0;
    float g = exp(-r * r * 5.0) * 0.6 + exp(-r * 12.0) * 0.8;
    vec3 col = mix(uColA, uColC, 0.25 + 0.2 * sin(uTime * 0.4)) * g * (0.2 + (uLevel * 0.35 + uBassL * 0.3 + uBeat * 0.45) * uGlowResp) * uGlow;
    gl_FragColor = vec4(col, 1.0);
}
`;

const PILLAR_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vW;
varying float vY;
void main() {
    vY = uv.y;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const PILLAR_FRAG = /* glsl */ `
${COMMON}
uniform float uPillar;
varying vec3 vN;
varying vec3 vW;
varying float vY;
void main() {
    vec3 V = normalize(cameraPosition - vW);
    float facing = abs(dot(normalize(vN), V));
    float core = pow(facing, 3.0);
    float fade = (1.0 - vY) * smoothstep(0.0, 0.05, vY);
    float streak = 0.7 + 0.3 * sin(vY * 40.0 - uFlow * 6.0 + facing * 3.0);
    vec3 col = mix(uColA, uColB, vY) * core * fade * streak;
    col *= uPillar * (0.18 + (uLevel * 0.5 + uBassL * 0.6 + uBeat * 0.5) * uGlowResp) * uGlow;
    float dist = length(vW - cameraPosition);
    col *= exp(-pow(dist * uFogDensity * 0.6, 2.0));
    gl_FragColor = vec4(col, 1.0);
}
`;

export class Core {
    readonly group = new THREE.Group();
    private sphere: THREE.Mesh;
    private halo: THREE.Mesh;
    private pillar: THREE.Mesh;
    private mats: THREE.ShaderMaterial[] = [];
    private geos: THREE.BufferGeometry[] = [];
    private haloScale = { value: 10 };
    private pillarU = { value: 1 };

    constructor(uniforms: Record<string, THREE.IUniform>, detail: number) {
        const add = <T extends THREE.ShaderMaterial>(m: T) => (this.mats.push(m), m);
        const sg = new THREE.IcosahedronGeometry(1, detail);
        const hg = new THREE.PlaneGeometry(1, 1);
        const pg = new THREE.CylinderGeometry(1.1, 2.6, 70, 40, 1, true);
        pg.translate(0, 35, 0);
        this.geos.push(sg, hg, pg);

        this.sphere = new THREE.Mesh(
            sg,
            add(new THREE.ShaderMaterial({ uniforms, vertexShader: SPHERE_VERT, fragmentShader: SPHERE_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
        );
        this.halo = new THREE.Mesh(
            hg,
            add(
                new THREE.ShaderMaterial({
                    uniforms: { ...uniforms, uHaloScale: this.haloScale },
                    vertexShader: HALO_VERT,
                    fragmentShader: HALO_FRAG,
                    transparent: true,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                })
            )
        );
        this.pillar = new THREE.Mesh(
            pg,
            add(
                new THREE.ShaderMaterial({
                    uniforms: { ...uniforms, uPillar: this.pillarU },
                    vertexShader: PILLAR_VERT,
                    fragmentShader: PILLAR_FRAG,
                    transparent: true,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                    side: THREE.DoubleSide
                })
            )
        );
        [this.sphere, this.halo, this.pillar].forEach((m) => {
            m.frustumCulled = false;
            this.group.add(m);
        });
        this.sphere.renderOrder = 7;
        this.halo.renderOrder = 8;
        this.pillar.renderOrder = 4;
    }

    /** y: độ cao lõi; size: kích thước theo chế độ; energy: bass/beat đã tổng hợp */
    update(y: number, size: number, energy: number, pillar: number) {
        const s = size * (1.25 + energy * 0.55);
        this.sphere.position.set(0, y, 0);
        this.sphere.scale.setScalar(s);
        this.halo.position.set(0, y, 0);
        this.haloScale.value = s * 7.5;
        this.pillar.position.set(0, 0, 0);
        this.pillar.scale.set(size * (1 + energy * 0.4), 1, size * (1 + energy * 0.4));
        this.pillarU.value = pillar;
        this.pillar.visible = pillar > 0.01;
    }

    dispose() {
        this.mats.forEach((m) => m.dispose());
        this.geos.forEach((g) => g.dispose());
    }
}
