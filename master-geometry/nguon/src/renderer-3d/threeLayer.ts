// Lớp WebGL: vẽ mặt khối đa diện, khối tròn xoay, mặt cầu, mặt phẳng, mặt quỹ tích, lưới Oxy
// với ánh sáng mềm. Nét, điểm, nhãn được vẽ ở lớp SVG phía trên với cùng ma trận camera.

import * as THREE from 'three';
import type { V3 } from '../geometry-core/vec3';
import { add, cross, norm, planeBasis, scale } from '../geometry-core/vec3';
import type { View } from '../renderer-2d/camera';
import type { DisplayMode, SceneModel, SFace } from '../renderer-2d/scene';
import { GlassFaces, glassMaterial, gridMaterial, type GlassKind } from './glass';

export type Quality = 'low' | 'medium' | 'high';

const v3 = (p: V3) => new THREE.Vector3(p[0], p[1], p[2]);

function basisMatrix(x: V3, y: V3, z: V3, o: V3): THREE.Matrix4 {
    const m = new THREE.Matrix4();
    m.makeBasis(v3(x), v3(y), v3(z));
    m.setPosition(o[0], o[1], o[2]);
    return m;
}

/** Ma trận đưa trục Y (hình học Three) về trục cho trước, gốc tại o */
function yToAxis(axis: V3, o: V3): THREE.Matrix4 {
    const y = norm(axis);
    const [e1, e2] = planeBasis(y);
    // x = e2? cần hệ thuận: x × y = z
    const z = e1;
    const x = cross(y, z);
    void e2;
    return basisMatrix(x, y, z, o);
}

export class ThreeLayer {
    renderer: THREE.WebGLRenderer;
    scene = new THREE.Scene();
    camO = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 1000);
    camP = new THREE.PerspectiveCamera(32, 1, 0.05, 1000);
    content = new THREE.Group();
    gridGroup = new THREE.Group();
    light = new THREE.DirectionalLight(0xffffff, 1.6);
    fill = new THREE.DirectionalLight(0xffffff, 0.45);
    hemi = new THREE.HemisphereLight(0xffffff, 0xb9c6dc, 1.15);
    quality: Quality;
    private disposables: { dispose(): void }[] = [];
    private gridDisposables: { dispose(): void }[] = [];
    private gridKey = '';
    /** chất kính: phần phải tính lại theo góc nhìn trước mỗi lần vẽ */
    private glassFaces: GlassFaces[] = [];
    private glassRounds: { mat: THREE.ShaderMaterial; axis: V3 }[] = [];
    private px = 1;

    constructor(canvas: HTMLCanvasElement, quality: Quality = 'high') {
        this.quality = quality;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.scene.add(this.hemi, this.light, this.fill, this.content, this.gridGroup);
        this.scene.add(this.light.target);
        this.camO.up.set(0, 0, 1);
        this.camP.up.set(0, 0, 1);
    }

    setSize(w: number, h: number, dpr: number) {
        const cap = this.quality === 'low' ? 1 : this.quality === 'medium' ? 1.5 : 2;
        this.px = Math.min(dpr, cap);
        this.renderer.setPixelRatio(this.px);
        for (const c of this.content.children) {
            const m = (c as THREE.Mesh).material as THREE.ShaderMaterial;
            if (m.uniforms?.uPx) m.uniforms.uPx.value = this.px;
        }
        this.renderer.setSize(w, h, false);
    }

    private segs() {
        return this.quality === 'low' ? 40 : this.quality === 'medium' ? 72 : 128;
    }

    private clear() {
        for (const d of this.disposables) d.dispose();
        this.disposables = [];
        this.glassFaces = [];
        this.glassRounds = [];
        this.content.clear();
    }

    private mat(color: string, opacity: number, opts: { selected?: boolean; flat?: boolean; plane?: boolean; mode: DisplayMode; side?: THREE.Side } ): THREE.Material {
        const transparent = opacity < 0.999;
        const c = new THREE.Color(color);
        if (opts.selected) c.lerp(new THREE.Color('#8d7df0'), 0.2);
        const m = new THREE.MeshStandardMaterial({
            color: c,
            roughness: opts.plane ? 0.9 : 0.55,
            metalness: 0.0,
            transparent,
            opacity: opts.selected ? Math.min(1, opacity + 0.06) : opacity,
            side: opts.side ?? THREE.DoubleSide,
            depthWrite: !transparent,
            flatShading: !!opts.flat,
            polygonOffset: true,
            polygonOffsetFactor: opts.plane ? 2 : 1,
            polygonOffsetUnits: opts.plane ? 2 : 1
        });
        if (opts.mode === 'sgk') {
            m.roughness = 1;
            m.emissive = new THREE.Color(color).multiplyScalar(0.25);
        }
        this.disposables.push(m);
        return m;
    }

    private addMesh(geo: THREE.BufferGeometry, mat: THREE.Material, id: string, matrix?: THREE.Matrix4, order = 0) {
        this.disposables.push(geo);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData.id = id;
        mesh.renderOrder = order;
        if (matrix) {
            mesh.matrixAutoUpdate = false;
            mesh.matrix.copy(matrix);
        }
        this.content.add(mesh);
        return mesh;
    }

    /** chế độ Kính: mặt khối và mặt phẳng dùng chất kính màu; các mặt cong khác vẫn đổ bóng thường */
    private glass(kind: GlassKind, o: { color: string; opacity: number; dark: boolean; selected?: boolean; flat?: boolean }) {
        const m = glassMaterial(kind, { ...o, px: this.px });
        this.disposables.push(m);
        return m;
    }

    private updateGlass(model: SceneModel, dark: boolean) {
        const groups = new Map<string, SFace[]>();
        for (const f of model.faces) {
            if (f.opacity <= 0.001 || f.pts.length < 3) continue;
            const key = `${f.id}|${f.role}|${f.color}|${f.opacity}`;
            const g = groups.get(key);
            if (g) g.push(f);
            else groups.set(key, [f]);
        }
        for (const g of groups.values()) {
            const { id, role, color, opacity, selected } = g[0];
            const body = role === 'solid' || role === 'net';
            const faces = new GlassFaces(g);
            this.glassFaces.push(faces);
            this.addMesh(faces.geo, this.glass(0, { color, opacity, dark, selected, flat: !body }), id, undefined, role === 'section' ? 3 : role === 'polygon' ? 2 : role === 'plane' ? 1 : 0);
        }
    }

    update(model: SceneModel, o: { mode: DisplayMode; dark: boolean; grid: boolean }) {
        this.clear();
        const segs = this.segs();
        const glass = o.mode === 'glass';
        this.hemi.groundColor = new THREE.Color(o.dark ? '#26324a' : '#b9c6dc');
        this.hemi.intensity = o.dark ? 0.95 : 1.15;
        // mặt phẳng / đa giác / khối đa diện: gộp theo đối tượng
        const byId = new Map<string, { role: string; color: string; opacity: number; selected?: boolean; tris: number[] }>();
        if (glass) this.updateGlass(model, o.dark);
        else for (const f of model.faces) {
            if (f.opacity <= 0.001 || f.pts.length < 3) continue;
            const key = `${f.id}|${f.role}|${f.color}|${f.opacity}`;
            let g = byId.get(key);
            if (!g) {
                g = { role: f.role, color: f.color, opacity: f.opacity, selected: f.selected, tris: [] };
                byId.set(key, g);
            }
            for (let i = 1; i + 1 < f.pts.length; i++) {
                const a = f.pts[0],
                    b = f.pts[i],
                    c = f.pts[i + 1];
                g.tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
            }
        }
        for (const [key, g] of byId) {
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(g.tris, 3));
            geo.computeVertexNormals();
            const plane = g.role === 'plane';
            const order = g.role === 'section' ? 3 : g.role === 'polygon' ? 2 : plane ? 1 : 0;
            this.addMesh(geo, this.mat(g.color, g.opacity, { selected: g.selected, flat: true, plane, mode: o.mode }), key.split('|')[0], undefined, order);
        }
        // khối tròn xoay
        for (const r of model.rounds) {
            if (r.opacity <= 0.001) continue;
            const R = r.data;
            let mat: THREE.Material;
            if (glass) {
                const g = this.glass(R.shape === 'sphere' || R.shape === 'hemisphere' ? 2 : 1, { color: r.color, opacity: r.opacity, dark: o.dark, selected: r.selected });
                this.glassRounds.push({ mat: g, axis: R.axis });
                mat = g;
            } else mat = this.mat(r.color, r.opacity, { selected: r.selected, mode: o.mode });
            const M = yToAxis(R.axis, R.c);
            const shift = (h: number) => new THREE.Matrix4().makeTranslation(0, h, 0);
            switch (R.shape) {
                case 'cylinder':
                    this.addMesh(new THREE.CylinderGeometry(R.r0, R.r0, R.h, segs, 1, false), mat, r.id, M.clone().multiply(shift(R.h / 2)));
                    break;
                case 'cone':
                    this.addMesh(new THREE.CylinderGeometry(0, R.r0, R.h, segs, 1, false), mat, r.id, M.clone().multiply(shift(R.h / 2)));
                    break;
                case 'frustum':
                    this.addMesh(new THREE.CylinderGeometry(R.r1, R.r0, R.h, segs, 1, false), mat, r.id, M.clone().multiply(shift(R.h / 2)));
                    break;
                case 'sphere':
                    this.addMesh(new THREE.SphereGeometry(R.r0, segs, Math.round(segs / 2)), mat, r.id, M);
                    break;
                case 'hemisphere': {
                    this.addMesh(new THREE.SphereGeometry(R.r0, segs, Math.round(segs / 4), 0, Math.PI * 2, 0, Math.PI / 2), mat, r.id, M);
                    const cap = new THREE.CircleGeometry(R.r0, segs);
                    this.addMesh(cap, mat, r.id, M.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
                    break;
                }
                case 'tube': {
                    this.addMesh(new THREE.CylinderGeometry(R.r0, R.r0, R.h, segs, 1, true), mat, r.id, M.clone().multiply(shift(R.h / 2)));
                    this.addMesh(new THREE.CylinderGeometry(R.r1, R.r1, R.h, segs, 1, true), mat, r.id, M.clone().multiply(shift(R.h / 2)));
                    const ring = new THREE.RingGeometry(R.r1, R.r0, segs);
                    this.addMesh(ring, mat, r.id, M.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
                    this.addMesh(ring.clone(), mat, r.id, M.clone().multiply(shift(R.h)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)));
                    break;
                }
            }
        }
        for (const s of model.spheres) {
            if (s.opacity <= 0.001) continue;
            const mat = glass ? this.glass(3, { color: s.color, opacity: s.opacity, dark: o.dark, selected: s.selected }) : this.mat(s.color, s.opacity, { selected: s.selected, mode: o.mode });
            this.addMesh(new THREE.SphereGeometry(s.r, segs, Math.round(segs / 2)), mat, s.id, new THREE.Matrix4().makeTranslation(s.c[0], s.c[1], s.c[2]), 4);
        }
        for (const sf of model.surfaces) {
            if (sf.opacity <= 0.001) continue;
            const mat = this.mat(sf.color, sf.opacity, { mode: o.mode, selected: 'selected' in sf ? sf.selected : false });
            if (sf.kind === 'cylinder') {
                const h = sf.h1 - sf.h0;
                const base: V3 = [sf.p[0] + sf.d[0] * sf.h0, sf.p[1] + sf.d[1] * sf.h0, sf.p[2] + sf.d[2] * sf.h0];
                this.addMesh(new THREE.CylinderGeometry(sf.r, sf.r, h, segs, 1, true), mat, sf.id, yToAxis(sf.d, base).multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0)), 4);
            } else if (sf.kind === 'spheroid') {
                const g = new THREE.SphereGeometry(1, segs, Math.round(segs / 2));
                g.scale(sf.b, sf.a, sf.b);
                this.addMesh(g, mat, sf.id, yToAxis(sf.axis, sf.c), 4);
            } else if (sf.kind === 'hyperboloid') {
                const pts: THREE.Vector2[] = [];
                const zMax = sf.a * 3;
                for (let i = 0; i <= 40; i++) {
                    const z = sf.a + ((zMax - sf.a) * i) / 40;
                    pts.push(new THREE.Vector2(sf.b * Math.sqrt(Math.max(0, (z * z) / (sf.a * sf.a) - 1)), z));
                }
                const g1 = new THREE.LatheGeometry(pts, segs);
                this.addMesh(g1, mat, sf.id, yToAxis(sf.axis, sf.c), 4);
                const g2 = g1.clone();
                g2.scale(1, -1, 1);
                this.addMesh(g2, mat, sf.id, yToAxis(sf.axis, sf.c), 4);
            } else if (sf.kind === 'revolve') {
                const Rv = sf.data;
                const e1raw = Rv.profile.map((p) => {
                    const w: V3 = [p[0] - Rv.axisP[0], p[1] - Rv.axisP[1], p[2] - Rv.axisP[2]];
                    const z = w[0] * Rv.axisD[0] + w[1] * Rv.axisD[1] + w[2] * Rv.axisD[2];
                    return [w[0] - z * Rv.axisD[0], w[1] - z * Rv.axisD[1], w[2] - z * Rv.axisD[2]] as V3;
                });
                const ref = e1raw.reduce((best, v) => (Math.hypot(...v) > Math.hypot(...best) ? v : best), [0, 0, 0] as V3);
                if (Math.hypot(...ref) < 1e-9) continue;
                const e1 = norm(ref);
                const pts = Rv.profile.map((p, i) => {
                    const w: V3 = [p[0] - Rv.axisP[0], p[1] - Rv.axisP[1], p[2] - Rv.axisP[2]];
                    const z = w[0] * Rv.axisD[0] + w[1] * Rv.axisD[1] + w[2] * Rv.axisD[2];
                    const rv = e1raw[i];
                    const rho = rv[0] * e1[0] + rv[1] * e1[1] + rv[2] * e1[2];
                    return new THREE.Vector2(Math.max(0, rho), z);
                });
                if (Rv.closed) pts.push(pts[0].clone());
                const g = new THREE.LatheGeometry(pts, Math.max(8, Math.round((segs * Rv.angle) / (Math.PI * 2))), 0, Rv.angle);
                const e2 = cross(Rv.axisD, e1);
                this.addMesh(g, mat, sf.id, basisMatrix(e2, Rv.axisD, e1, Rv.axisP));
            }
        }
        // lưới
        const key = o.grid && model.grid ? `${model.grid.half}|${model.grid.step}|${o.dark}` : '';
        if (key !== this.gridKey) {
            for (const d of this.gridDisposables) d.dispose();
            this.gridDisposables = [];
            this.gridGroup.clear();
            this.gridKey = key;
            if (key && model.grid) {
                const { half, step } = model.grid;
                const minor: number[] = [],
                    major: number[] = [];
                for (let k = -half; k <= half + 1e-9; k += step) {
                    const arr = Math.abs(k) < 1e-9 ? major : minor;
                    arr.push(k, -half, 0, k, half, 0, -half, k, 0, half, k, 0);
                }
                const mk = (arr: number[], color: string, opacity: number) => {
                    const g = new THREE.BufferGeometry();
                    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
                    const m = gridMaterial(color, opacity, half);
                    this.gridDisposables.push(g, m);
                    const l = new THREE.LineSegments(g, m);
                    l.renderOrder = -1;
                    this.gridGroup.add(l);
                };
                mk(minor, o.dark ? '#5a6c9c' : '#a9bdd8', o.dark ? 0.42 : 0.62);
                mk(major, o.dark ? '#7f93c4' : '#7d98bd', o.dark ? 0.6 : 0.75);
            }
        }
    }

    private syncCamera(view: View): THREE.Camera {
        const { cam, w, h, frame } = view;
        const aspect = frame.w / Math.max(1, frame.h);
        const far = cam.dist * 4 + 2000;
        let c: THREE.OrthographicCamera | THREE.PerspectiveCamera;
        if (cam.ortho) {
            const halfH = frame.h / 2 / view.s;
            const halfW = halfH * aspect;
            this.camO.left = -halfW;
            this.camO.right = halfW;
            this.camO.top = halfH;
            this.camO.bottom = -halfH;
            this.camO.near = -far;
            this.camO.far = far;
            c = this.camO;
        } else {
            this.camP.fov = cam.fov;
            this.camP.aspect = aspect;
            this.camP.near = view.near;
            this.camP.far = far;
            c = this.camP;
        }
        c.position.set(view.eye[0], view.eye[1], view.eye[2]);
        c.up.set(0, 0, 1);
        c.lookAt(cam.target[0], cam.target[1], cam.target[2]);
        // vùng nhìn nằm lọt trong khung vẽ: phần ngoài vùng vẫn được vẽ, chỉ lệch tâm
        c.setViewOffset(frame.w, frame.h, -frame.x, -frame.y, w, h);
        c.updateProjectionMatrix();
        c.updateMatrixWorld(true);
        // ánh sáng theo camera: từ trên-trái-trước
        const L = new THREE.Vector3().copy(c.position);
        const right = new THREE.Vector3(view.r[0], view.r[1], view.r[2]);
        const up = new THREE.Vector3(view.u[0], view.u[1], view.u[2]);
        this.light.position.copy(L).addScaledVector(up, cam.dist * 0.9).addScaledVector(right, -cam.dist * 0.5);
        this.light.target.position.set(cam.target[0], cam.target[1], cam.target[2]);
        this.fill.position.copy(L).addScaledVector(up, -cam.dist * 0.4).addScaledVector(right, cam.dist * 0.8);
        return c;
    }

    render(view: View) {
        const c = this.syncCamera(view);
        if (this.glassFaces.length) {
            const light = norm(add(scale(view.f, -0.6), add(scale(view.u, 0.7), scale(view.r, -0.35))));
            for (const f of this.glassFaces) f.sync(view, light);
        }
        for (const g of this.glassRounds) {
            const inv = c.matrixWorldInverse;
            const side = cross(g.axis, view.f);
            g.mat.uniforms.uAxis.value.set(...g.axis).transformDirection(inv);
            // nhìn dọc trục: hai bên là trái, phải của màn hình
            g.mat.uniforms.uSide.value.set(...(Math.hypot(...side) < 1e-3 ? view.r : norm(side))).transformDirection(inv);
        }
        this.renderer.render(this.scene, c);
    }

    pick(view: View, x: number, y: number): string | null {
        const c = this.syncCamera(view);
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((x / view.w) * 2 - 1, -(y / view.h) * 2 + 1), c);
        const hits = ray.intersectObjects(this.content.children, false);
        for (const h of hits) if (h.object.userData.id) return h.object.userData.id as string;
        return null;
    }

    snapshot(): string {
        return this.renderer.domElement.toDataURL('image/png');
    }

    dispose() {
        this.clear();
        for (const d of this.gridDisposables) d.dispose();
        this.renderer.dispose();
    }
}
