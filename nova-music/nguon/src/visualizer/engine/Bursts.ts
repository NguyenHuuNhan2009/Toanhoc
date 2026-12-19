import * as THREE from 'three';

/* Hạt năng lượng phát tán từ lõi khi có bass mạnh.
   Bộ đệm vòng cố định: nhịp dồn dập chỉ ghi đè hạt cũ nhất, không cấp phát gì thêm. */

const VERT = /* glsl */ `
uniform float uTime;
uniform float uPointScale;
uniform float uPixelRatio;
uniform float uFogDensity;
uniform vec3 uColA;
uniform vec3 uColC;
uniform float uGlow;
attribute vec3 aVel;
attribute vec3 aInfo; // thời điểm sinh, tuổi thọ, hạt giống
varying vec3 vCol;
varying float vA;
void main() {
    float age = uTime - aInfo.x;
    float t = age / aInfo.y;
    if (age < 0.0 || t > 1.0) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        vA = 0.0;
        return;
    }
    float drag = 1.4;
    vec3 p = position + aVel * (1.0 - exp(-drag * age)) / drag;
    p.y -= 0.35 * age * age;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float px = (0.16 + aInfo.z * 0.12) * uPointScale / max(0.1, -mv.z) * (1.0 - t * 0.6);
    gl_PointSize = clamp(px, 1.0 * uPixelRatio, 9.0 * uPixelRatio);
    gl_Position = projectionMatrix * mv;
    float dist = length(p - cameraPosition);
    vCol = mix(uColA, uColC, step(0.82, aInfo.z)) * uGlow;
    vA = (1.0 - t) * (1.0 - t) * smoothstep(0.0, 0.04, t) * 1.6 * exp(-pow(dist * uFogDensity * 0.8, 2.0));
}
`;

const FRAG = /* glsl */ `
varying vec3 vCol;
varying float vA;
void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = dot(q, q) * 4.0;
    gl_FragColor = vec4(vCol, exp(-d * 3.5) * (1.0 - smoothstep(0.7, 1.0, d)) * vA);
}
`;

export class Bursts {
    readonly points: THREE.Points;
    private geo: THREE.BufferGeometry;
    private material: THREE.ShaderMaterial;
    private pos: THREE.BufferAttribute;
    private vel: THREE.BufferAttribute;
    private info: THREE.BufferAttribute;
    private cursor = 0;
    readonly max: number;

    constructor(uniforms: Record<string, THREE.IUniform>, max: number) {
        this.max = max;
        this.geo = new THREE.BufferGeometry();
        this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
        this.vel = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
        const info = new Float32Array(max * 3);
        for (let i = 0; i < max; i++) info[i * 3] = -1000;
        this.info = new THREE.BufferAttribute(info, 3);
        [this.pos, this.vel, this.info].forEach((a) => a.setUsage(THREE.DynamicDrawUsage));
        this.geo.setAttribute('position', this.pos);
        this.geo.setAttribute('aVel', this.vel);
        this.geo.setAttribute('aInfo', this.info);
        this.material = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: VERT,
            fragmentShader: FRAG,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        this.points = new THREE.Points(this.geo, this.material);
        this.points.frustumCulled = false;
        this.points.renderOrder = 6;
    }

    /** Phát tán `count` hạt từ tâm `center`, tốc độ theo `power` */
    spawn(count: number, center: THREE.Vector3, power: number, time: number) {
        count = Math.min(this.max, Math.max(0, Math.round(count)));
        if (!count) return;
        const p = this.pos.array as Float32Array;
        const v = this.vel.array as Float32Array;
        const inf = this.info.array as Float32Array;
        const start = this.cursor;
        for (let k = 0; k < count; k++) {
            const i = this.cursor;
            this.cursor = (this.cursor + 1) % this.max;
            // hướng ngẫu nhiên, thiên về mặt phẳng ngang (vành năng lượng toả ra)
            const th = Math.random() * Math.PI * 2;
            const y = (Math.random() * 2 - 1) * 0.55 + 0.15;
            const rr = Math.sqrt(Math.max(0, 1 - y * y));
            const sp = (4 + Math.random() * 10) * power;
            const r0 = 0.8 + Math.random() * 0.6;
            p[i * 3] = center.x + Math.cos(th) * rr * r0;
            p[i * 3 + 1] = center.y + y * r0;
            p[i * 3 + 2] = center.z + Math.sin(th) * rr * r0;
            v[i * 3] = Math.cos(th) * rr * sp;
            v[i * 3 + 1] = y * sp;
            v[i * 3 + 2] = Math.sin(th) * rr * sp;
            inf[i * 3] = time;
            inf[i * 3 + 1] = 1.2 + Math.random() * 1.4;
            inf[i * 3 + 2] = Math.random();
        }
        this.flush(start, count);
    }

    /** Vòng hạt sát mặt đất, toả ra cùng sóng năng lượng (tốc độ ban đầu = tốc độ mặt sóng, chậm dần do lực cản) */
    spawnRing(count: number, speed: number, time: number) {
        count = Math.min(this.max, Math.max(0, Math.round(count)));
        if (!count) return;
        const p = this.pos.array as Float32Array;
        const v = this.vel.array as Float32Array;
        const inf = this.info.array as Float32Array;
        const start = this.cursor;
        for (let k = 0; k < count; k++) {
            const i = this.cursor;
            this.cursor = (this.cursor + 1) % this.max;
            const th = Math.random() * Math.PI * 2;
            const r0 = 2 + Math.random() * 2.5;
            const sp = speed * (0.75 + Math.random() * 0.4);
            p[i * 3] = Math.cos(th) * r0;
            p[i * 3 + 1] = 0.3 + Math.random() * 0.9;
            p[i * 3 + 2] = Math.sin(th) * r0;
            v[i * 3] = Math.cos(th) * sp;
            v[i * 3 + 1] = 0.6 + Math.random() * 2.2;
            v[i * 3 + 2] = Math.sin(th) * sp;
            inf[i * 3] = time;
            inf[i * 3 + 1] = 1.4 + Math.random() * 1.2;
            inf[i * 3 + 2] = Math.random() * 0.8;
        }
        this.flush(start, count);
    }

    /** chỉ đẩy phần vừa ghi lên GPU (three.js tự xoá danh sách vùng sau khi tải lên,
     *  nên nhiều lần phát tán trong cùng một khung được gộp lại, không mất lần nào) */
    private flush(start: number, count: number) {
        const end = start + count;
        for (const a of [this.pos, this.vel, this.info]) {
            if (end <= this.max) a.addUpdateRange(start * 3, count * 3);
            else {
                a.addUpdateRange(start * 3, (this.max - start) * 3);
                a.addUpdateRange(0, (end % this.max) * 3);
            }
            a.needsUpdate = true;
        }
    }

    dispose() {
        this.geo.dispose();
        this.material.dispose();
    }
}
