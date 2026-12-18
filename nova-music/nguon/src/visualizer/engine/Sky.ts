import * as THREE from 'three';
import { COMMON } from './glsl';

/* Vòm trời: chuyển từ đen sâu ở đỉnh tới teal ở chân trời (hoà vào sương mù),
   sao và tinh vân xuất hiện nhiều hơn ở GALAXY FIELD. */

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
    vDir = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * w;
    gl_Position.z = gl_Position.w * 0.99999;
}
`;

const FRAG = /* glsl */ `
${COMMON}
uniform float uStars;
uniform float uNebula;
varying vec3 vDir;
void main() {
    vec3 d = normalize(vDir);
    vec3 col = skyColor(d);
    // sao
    vec2 sph = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0)));
    vec2 uv = sph * 70.0;
    vec2 cell = floor(uv);
    vec2 f = fract(uv) - 0.5;
    float h = hash21(cell);
    vec2 off = vec2(hash21(cell + 3.7), hash21(cell + 9.1)) - 0.5;
    float star = step(0.93, h) * smoothstep(0.09, 0.0, length(f - off * 0.6));
    star *= 0.5 + 0.5 * sin(uTime * (1.0 + h * 3.0) + h * 40.0);
    float above = smoothstep(-0.05, 0.15, d.y);
    col += mix(vec3(0.7, 0.9, 1.0), uColA, h) * star * uStars * mix(0.25, 1.0, above) * (1.0 + uTreble * 1.5);
    // tinh vân
    vec2 nuv = vec2(sph.x / (2.0 * PI), sph.y / PI) * vec2(2.0, 1.0);
    float n1 = texture2D(uNoise, nuv + vec2(uTime * 0.002, 0.0)).r;
    float n2 = texture2D(uNoise, nuv * 2.3 - vec2(0.0, uTime * 0.003)).g;
    float band = exp(-pow((d.y - 0.18 + 0.25 * sin(sph.x * 1.3)) * 3.2, 2.0));
    float neb = smoothstep(0.45, 0.95, n1 * 0.7 + n2 * 0.5) * band;
    col += (uColB * 0.5 + uColC * 0.35 * n2) * neb * uNebula * (0.35 + uLevel * 0.5);
    gl_FragColor = vec4(col, 1.0);
}
`;

export class Sky {
    readonly mesh: THREE.Mesh;
    private geo: THREE.SphereGeometry;
    private mat: THREE.ShaderMaterial;
    readonly params = { uStars: { value: 0.2 }, uNebula: { value: 0 } };

    constructor(uniforms: Record<string, THREE.IUniform>) {
        this.geo = new THREE.SphereGeometry(800, 48, 24);
        this.mat = new THREE.ShaderMaterial({
            uniforms: { ...uniforms, ...this.params },
            vertexShader: VERT,
            fragmentShader: FRAG,
            side: THREE.BackSide,
            depthWrite: false
        });
        this.mesh = new THREE.Mesh(this.geo, this.mat);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = -10;
    }

    follow(cam: THREE.Camera) {
        this.mesh.position.copy(cam.position);
    }

    dispose() {
        this.geo.dispose();
        this.mat.dispose();
    }
}
