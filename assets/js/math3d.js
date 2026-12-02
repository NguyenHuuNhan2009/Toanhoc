/* =====================================================================
   TOÁN HỌC 3D — hai cảnh nhỏ, chỉ nạp khi người xem cuộn tới
   ---------------------------------------------------------------------
   1. createSurfaceView: mặt cong y = x³ − 3x + m theo (x, m).
      Mặt phẳng vàng m = hằng số cắt mặt cong → chính là đồ thị 2D.
      Đường xanh trên sàn (y = 0): x³ − 3x + m = 0 — đếm số điểm cắt = số nghiệm.
   2. createSolidsView: năm khối đa diện đều, chọn để đếm Đỉnh – Cạnh – Mặt.
   ===================================================================== */
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { createStudioEnvironment } from './orbital.js';
import { solids } from './data.js';

const PALETTE = {
    dark: {
        surface: 0x2b2d33,
        warm: 0xd6b97c,
        cold: 0x8fb4dc,
        line: 0xcfd6e0,
        gold: 0xe6cf9c,
        ice: 0xa9cdf2,
        floor: 0xcfd6e0,
        text: '#ece8e0',
        sub: '#c3bfb7',
        solid: 0x4a4d56,
        edge: 0xb9c0c9
    },
    light: {
        surface: 0xd9d5cc,
        warm: 0x94743a,
        cold: 0x4d6a86,
        line: 0x3a3832,
        gold: 0x8a6a2e,
        ice: 0x3f6f9e,
        floor: 0x3a3832,
        text: '#17171a',
        sub: '#47443f',
        solid: 0xc9c6bf,
        edge: 0x55524c
    }
};

const f = (x, m) => x * x * x - 3 * x + m;
const fmt = (v, d = 1) => {
    let r = Number(v.toFixed(d));
    if (Object.is(r, -0)) r = 0;
    return r.toFixed(d).replace('.', ',').replace('-', '−');
};

function makeRenderer(canvas, lowPower) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 1.75));
    return renderer;
}

/* Nhãn chữ nhỏ dạng sprite (vẽ bằng canvas) */
function textSprite(text, color, size = 0.34) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const draw = (t, col) => {
        const font = "600 52px 'Be Vietnam Pro', system-ui, sans-serif";
        g.font = font;
        const w = Math.ceil(g.measureText(t).width) + 24;
        c.width = w;
        c.height = 72;
        g.font = font;
        g.fillStyle = col;
        g.textBaseline = 'middle';
        g.fillText(t, 12, 38);
    };
    draw(text, color);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    const fit = () => sp.scale.set((size * c.width) / c.height, size, 1);
    fit();
    sp.renderOrder = 20;
    sp.userData.set = (t, col) => {
        draw(t, col);
        tex.needsUpdate = true;
        fit();
    };
    return sp;
}

/* Kéo để xoay (chỉ theo phương ngang trên cảm ứng để vẫn cuộn được trang) */
function dragOrbit(canvas, state, onChange) {
    let down = null;
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', (e) => {
        down = { x: e.clientX, y: e.clientY, az: state.az, el: state.el, id: e.pointerId, type: e.pointerType };
        state.dragging = true;
        canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
        if (!down || e.pointerId !== down.id) return;
        state.az = down.az - (e.clientX - down.x) * 0.008;
        if (down.type === 'mouse') state.el = Math.max(0.12, Math.min(1.25, down.el + (e.clientY - down.y) * 0.006));
        onChange();
    });
    const up = () => {
        down = null;
        state.dragging = false;
        state.idleSince = performance.now();
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
}

/* =====================================================================
   1. MẶT CONG y = x³ − 3x + m
   ===================================================================== */
export function createSurfaceView(canvas, options = {}) {
    const opts = Object.assign({ theme: 'dark', reducedMotion: false, lowPower: false }, options);
    const renderer = makeRenderer(canvas, opts.lowPower);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

    // Tỉ lệ hiển thị: x ∈ [−3; 3] → X, m ∈ [−4; 4] → Z, y ∈ [−6,5; 6,5] → Y
    const SZ = 0.75, SY = 0.32, YMAX = 6.5;
    const world = new THREE.Group();
    scene.add(world);

    /* ---- Mặt cong (dựng một lần: cả họ đồ thị) ---- */
    const seg = opts.lowPower ? 110 : 160;
    const geo = new THREE.PlaneGeometry(6, 6, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const aY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), m = pos.getZ(i) / SZ;
        const y = f(x, m);
        aY[i] = y;
        pos.setY(i, Math.max(-YMAX - 1, Math.min(YMAX + 1, y)) * SY);
    }
    geo.setAttribute('aY', new THREE.BufferAttribute(aY, 1));
    geo.computeVertexNormals();

    const surfMat = new THREE.ShaderMaterial({
        uniforms: {
            uM: { value: 0 },
            uBase: { value: new THREE.Color() },
            uWarm: { value: new THREE.Color() },
            uCold: { value: new THREE.Color() },
            uLine: { value: new THREE.Color() },
            uGold: { value: new THREE.Color() },
            uLight: { value: 0 }
        },
        vertexShader: /* glsl */ `
            attribute float aY;
            varying float vY; varying vec3 vP; varying vec3 vN; varying vec3 vV;
            void main() {
                vY = aY;
                vP = position;
                vec4 mv = modelViewMatrix * vec4(position, 1.0);
                vN = normalize(normalMatrix * normal);
                vV = normalize(-mv.xyz);
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: /* glsl */ `
            uniform float uM; uniform vec3 uBase; uniform vec3 uWarm; uniform vec3 uCold; uniform vec3 uLine; uniform vec3 uGold; uniform float uLight;
            varying float vY; varying vec3 vP; varying vec3 vN; varying vec3 vV;
            float gridLine(float v) { float w = fwidth(v); return 1.0 - min(abs(fract(v + 0.5) - 0.5) / max(w, 1e-4), 1.0); }
            void main() {
                if (abs(vY) > ${YMAX.toFixed(1)}) discard;
                vec3 n = normalize(vN);
                if (!gl_FrontFacing) n = -n;
                float diff = clamp(dot(n, normalize(vec3(0.35, 0.85, 0.45))), 0.0, 1.0);
                float rim = pow(1.0 - abs(dot(n, normalize(vV))), 2.5);
                vec3 col = uBase * (0.34 + 0.62 * diff);
                // phía trên trục hoành ấm, phía dưới lạnh — nhạt dần
                col = mix(col, vY > 0.0 ? uWarm : uCold, 0.24 * smoothstep(0.0, 6.0, abs(vY)));
                float m = vP.z / ${SZ.toFixed(2)};
                float gx = gridLine(vP.x * 2.0);
                float gm = gridLine(m * 2.0);
                float gy = gridLine(vY);
                col += uLine * ((gx + gm) * 0.07 + gy * 0.12);
                // dải sáng nơi mặt phẳng m hiện tại cắt qua
                float slice = 1.0 - smoothstep(0.0, 0.07, abs(m - uM));
                col = mix(col, uGold, slice * 0.55);
                col += uLine * rim * (0.22 - uLight * 0.12);
                gl_FragColor = vec4(col, 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }`,
        side: THREE.DoubleSide
    });
    const surface = new THREE.Mesh(geo, surfMat);
    world.add(surface);

    /* ---- Sàn y = 0 (trong suốt, có lưới) ---- */
    const floorMat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color() }, uOpacity: { value: 0.32 } },
        vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
            uniform vec3 uColor; uniform float uOpacity; varying vec2 vP;
            float gridLine(float v) { float w = fwidth(v); return 1.0 - min(abs(fract(v + 0.5) - 0.5) / max(w, 1e-4), 1.0); }
            void main() {
                float g = max(gridLine(vP.x), gridLine(vP.y / ${SZ.toFixed(2)}));
                float edge = smoothstep(3.0, 2.6, max(abs(vP.x), abs(vP.y)));
                gl_FragColor = vec4(uColor, (0.05 + g * 0.35) * uOpacity * edge);
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), floorMat);
    floor.renderOrder = 2;
    world.add(floor);

    /* ---- Đường nét dày (Line2) ---- */
    const lineMats = [];
    const fatLine = (points, color, width, opacity = 1, depthTest = false) => {
        const g = new LineGeometry();
        g.setPositions(points);
        const mat = new LineMaterial({ color, linewidth: width, transparent: true, opacity, depthTest, depthWrite: false });
        lineMats.push(mat);
        const l = new Line2(g, mat);
        l.computeLineDistances();
        l.renderOrder = 10;
        return l;
    };

    // Đường "nghiệm" trên sàn: x³ − 3x + m = 0 ⇔ m = 3x − x³
    const locus = [];
    for (let i = 0; i <= 200; i++) {
        const x = -2.2 + (4.4 * i) / 200;
        const m = 3 * x - x * x * x;
        if (Math.abs(m) <= 4) locus.push(x, 0.004, m * SZ);
    }
    const locusLine = fatLine(locus, 0xa9cdf2, 2.6, 0.95);
    world.add(locusLine);

    // Quỹ tích cực đại (−1; m + 2) và cực tiểu (1; m − 2): hai đường thẳng mảnh
    const extLine = (x, k) => {
        const pts = [];
        for (let m = -4; m <= 4.001; m += 0.25) {
            const y = m + k;
            if (Math.abs(y) <= YMAX) pts.push(x, y * SY, m * SZ);
        }
        return fatLine(pts, 0xe6cf9c, 1.2, 0.45);
    };
    const maxLine = extLine(-1, 2);
    const minLine = extLine(1, -2);
    world.add(maxLine, minLine);

    /* ---- Mặt phẳng cắt m = hằng số ---- */
    const sliceGroup = new THREE.Group();
    const slicePlaneMat = new THREE.MeshBasicMaterial({ color: 0xe6cf9c, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
    const slicePlane = new THREE.Mesh(new THREE.PlaneGeometry(6.3, YMAX * 2 * SY + 0.3), slicePlaneMat);
    slicePlane.renderOrder = 3;
    const frameMat = new THREE.LineBasicMaterial({ color: 0xe6cf9c, transparent: true, opacity: 0.55, depthWrite: false });
    const sliceFrame = new THREE.LineSegments(new THREE.EdgesGeometry(slicePlane.geometry), frameMat);
    sliceGroup.add(slicePlane, sliceFrame);
    world.add(sliceGroup);
    const sliceCurve = fatLine([0, 0, 0, 0.1, 0, 0], 0xf4e2b8, 3.4, 1);
    world.add(sliceCurve);
    const mLabel = textSprite('m = 0,0', '#e6cf9c', 0.3);
    world.add(mLabel);

    // Điểm: nghiệm (trên sàn) và cực trị (trên mặt cong)
    const dotGeo = new THREE.SphereGeometry(0.075, 20, 14);
    const rootMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false });
    const extMat = new THREE.MeshBasicMaterial({ color: 0xf4e2b8, depthTest: false });
    const roots = [0, 1, 2].map(() => {
        const d = new THREE.Mesh(dotGeo, rootMat);
        d.renderOrder = 12;
        world.add(d);
        return d;
    });
    const extMax = new THREE.Mesh(dotGeo, extMat);
    const extMin = new THREE.Mesh(dotGeo, extMat);
    extMax.renderOrder = extMin.renderOrder = 12;
    world.add(extMax, extMin);

    /* ---- Trục và nhãn ---- */
    const axisMat = new THREE.LineBasicMaterial({ color: 0xcfd6e0, transparent: true, opacity: 0.5 });
    const axes = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-3.25, 0, 0), new THREE.Vector3(3.25, 0, 0),
            new THREE.Vector3(0, 0, -3.25), new THREE.Vector3(0, 0, 3.25),
            new THREE.Vector3(0, -YMAX * SY, 0), new THREE.Vector3(0, YMAX * SY + 0.15, 0)
        ]),
        axisMat
    );
    world.add(axes);
    const lx = textSprite('x', '#ece8e0', 0.32);
    lx.position.set(3.5, 0, 0);
    const lm = textSprite('m', '#ece8e0', 0.32);
    lm.position.set(0, 0, 3.55);
    const ly = textSprite('y', '#ece8e0', 0.32);
    ly.position.set(0, YMAX * SY + 0.42, 0);
    world.add(lx, lm, ly);

    /* ---- Cập nhật theo m ---- */
    let m = 0;
    function solve(mm) {
        if (Math.abs(mm) <= 2) {
            const t = Math.acos(Math.max(-1, Math.min(1, -mm / 2))) / 3;
            const r = [0, 1, 2].map((k) => 2 * Math.cos(t - (2 * Math.PI * k) / 3)).sort((a, b) => a - b);
            return r.filter((v, i) => i === 0 || Math.abs(v - r[i - 1]) > 1e-6);
        }
        const s = Math.sqrt((mm * mm) / 4 - 1);
        return [Math.cbrt(-mm / 2 + s) + Math.cbrt(-mm / 2 - s)];
    }
    function setM(value) {
        m = value;
        const z = m * SZ;
        sliceGroup.position.z = z;
        surfMat.uniforms.uM.value = m;
        const pts = [];
        for (let i = 0; i <= 240; i++) {
            const x = -3 + (6 * i) / 240;
            const y = f(x, m);
            if (Math.abs(y) <= YMAX) pts.push(x, y * SY, z);
        }
        sliceCurve.geometry.dispose();
        sliceCurve.geometry = new LineGeometry();
        sliceCurve.geometry.setPositions(pts);
        sliceCurve.computeLineDistances();
        const rs = solve(m);
        roots.forEach((d, i) => {
            d.visible = i < rs.length;
            if (d.visible) d.position.set(rs[i], 0.01, z);
        });
        extMax.position.set(-1, (m + 2) * SY, z);
        extMin.position.set(1, (m - 2) * SY, z);
        mLabel.userData.set(`m = ${fmt(m)}`, theme === 'light' ? '#7d5f29' : '#e6cf9c');
        mLabel.position.set(3.15, YMAX * SY + 0.28, z);
        requestRender();
    }

    /* ---- Giao diện sáng / tối ---- */
    let theme = opts.theme;
    function setTheme(t) {
        theme = PALETTE[t] ? t : 'dark';
        const p = PALETTE[theme];
        surfMat.uniforms.uBase.value.set(p.surface);
        surfMat.uniforms.uWarm.value.set(p.warm);
        surfMat.uniforms.uCold.value.set(p.cold);
        surfMat.uniforms.uLine.value.set(p.line);
        surfMat.uniforms.uGold.value.set(p.gold);
        surfMat.uniforms.uLight.value = theme === 'light' ? 1 : 0;
        floorMat.uniforms.uColor.value.set(p.floor);
        locusLine.material.color.set(p.ice);
        sliceCurve.material.color.set(theme === 'light' ? 0x7d5f29 : 0xf4e2b8);
        [maxLine, minLine].forEach((l) => l.material.color.set(p.gold));
        slicePlaneMat.color.set(p.gold);
        frameMat.color.set(p.gold);
        rootMat.color.set(theme === 'light' ? 0x17171a : 0xffffff);
        extMat.color.set(p.gold);
        axisMat.color.set(p.line);
        [lx, lm, ly].forEach((s, i) => s.userData.set(['x', 'm', 'y'][i], p.text));
        setM(m);
    }

    /* ---- Camera: kéo để xoay, tự đung đưa nhẹ khi rảnh ---- */
    const view = { az: 0.62, el: 0.52, dragging: false, idleSince: 0 };
    dragOrbit(canvas, view, () => requestRender());
    const target = new THREE.Vector3(0, -0.15, 0);
    let radius = 12.5;

    function resize() {
        const w = canvas.clientWidth || 640, h = canvas.clientHeight || 440;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // màn hẹp (điện thoại): đưa camera lại gần để mặt cong đủ lớn
        radius = w < 520 ? 10.6 : camera.aspect < 1.2 ? 14.5 : 12.5;
        camera.updateProjectionMatrix();
        lineMats.forEach((mat) => mat.resolution.set(w, h));
        sliceCurve.material.resolution.set(w, h);
        requestRender();
    }

    let active = false, raf = 0, last = performance.now(), sway = 0, needs = true;
    function frame(now) {
        raf = 0;
        // đang tự đung đưa chậm (không kéo, không đổi m): 30 hình/giây là đủ
        if (!view.dragging && !needs && now - last < 30) {
            if (active) raf = requestAnimationFrame(frame);
            return;
        }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const idle = !view.dragging && now - view.idleSince > 2500;
        if (!opts.reducedMotion && idle) {
            sway += dt;
            view.az += Math.sin(sway * 0.35) * dt * 0.09;
        }
        camera.position.set(
            target.x + radius * Math.cos(view.el) * Math.sin(view.az),
            target.y + radius * Math.sin(view.el),
            target.z + radius * Math.cos(view.el) * Math.cos(view.az)
        );
        camera.lookAt(target);
        renderer.render(scene, camera);
        needs = false;
        if (active && (!opts.reducedMotion || needs)) raf = requestAnimationFrame(frame);
    }
    function requestRender() {
        needs = true;
        if (!raf) raf = requestAnimationFrame(frame);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    setTheme(theme);
    resize();

    return {
        setM,
        setTheme,
        setActive(on) {
            active = on;
            if (on) {
                last = performance.now();
                requestRender();
            }
        }
    };
}

/* =====================================================================
   2. NĂM KHỐI ĐA DIỆN ĐỀU
   ===================================================================== */
const SOLIDS = solids;

function solidGeometry(key) {
    switch (key) {
        case 'tetra':
            return new THREE.TetrahedronGeometry(1.18);
        case 'cube':
            return new THREE.BoxGeometry(1.25, 1.25, 1.25);
        case 'octa':
            return new THREE.OctahedronGeometry(1.12);
        case 'dodeca':
            return new THREE.DodecahedronGeometry(1.05);
        default:
            return new THREE.IcosahedronGeometry(1.08);
    }
}

function uniqueVertices(geo) {
    const p = geo.attributes.position;
    const out = [];
    for (let i = 0; i < p.count; i++) {
        const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
        if (!out.some((u) => u.distanceToSquared(v) < 1e-6)) out.push(v);
    }
    return out;
}

export function createSolidsView(canvas, options = {}) {
    const opts = Object.assign({ theme: 'dark', reducedMotion: false, lowPower: false, onSelect: null }, options);
    const renderer = makeRenderer(canvas, opts.lowPower);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 2.4, 0.1, 100);
    camera.position.set(0, 0.35, 13);

    let envRT = createStudioEnvironment(renderer, opts.theme);
    scene.environment = envRT.texture;
    const key = new THREE.DirectionalLight(0xfff1dc, 1.8);
    key.position.set(-4, 6, 8);
    const rim = new THREE.DirectionalLight(0xbcd4ff, 1.6);
    rim.position.set(5, 2, -6);
    scene.add(key, rim);

    const row = new THREE.Group();
    scene.add(row);
    const SPACING = 2.75;
    const lineMats = [];
    const items = SOLIDS.map((info, i) => {
        const geo = solidGeometry(info.key);
        const mat = new THREE.MeshPhysicalMaterial({
            color: 0x4a4d56,
            metalness: 0.7,
            roughness: 0.24,
            clearcoat: 1,
            clearcoatRoughness: 0.1,
            flatShading: true,
            envMapIntensity: 1.25,
            transparent: true,
            opacity: 0.95
        });
        const mesh = new THREE.Mesh(geo, mat);
        const edgesGeo = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo));
        const edgeMat = new LineMaterial({ color: 0xb9c0c9, linewidth: 1.4, transparent: true, opacity: 0.75 });
        lineMats.push(edgeMat);
        const edges = new LineSegments2(edgesGeo, edgeMat);
        // đỉnh: chấm sáng (hiện rõ ở khối đang chọn để dễ đếm)
        const verts = uniqueVertices(geo);
        const vGeo = new THREE.BufferGeometry().setFromPoints(verts);
        const vMat = new THREE.PointsMaterial({ color: 0xf4e2b8, size: 0.2, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
        const points = new THREE.Points(vGeo, vMat);
        points.renderOrder = 5;
        const holder = new THREE.Group();
        holder.add(mesh, edges, points);
        holder.position.x = (i - 2) * SPACING;
        holder.rotation.set(0.4 + i * 0.3, i * 0.9, 0.1);
        row.add(holder);
        mesh.userData.index = i;
        return { info, holder, mesh, mat, edges, edgeMat, points, vMat, grow: 1, spin: 0.25 + i * 0.03, vel: 0 };
    });

    let selected = 2;
    let theme = opts.theme;

    function setTheme(t) {
        theme = PALETTE[t] ? t : 'dark';
        envRT.dispose();
        envRT = createStudioEnvironment(renderer, theme);
        scene.environment = envRT.texture;
        paint();
        requestRender();
    }
    function paint() {
        const p = PALETTE[theme];
        items.forEach((it, i) => {
            const on = i === selected;
            it.mat.color.set(p.solid);
            it.edgeMat.color.set(on ? p.gold : p.edge);
            it.edgeMat.linewidth = on ? 2.6 : 1.3;
            it.vMat.color.set(p.gold);
        });
    }
    function select(i, notify = true) {
        selected = Math.max(0, Math.min(items.length - 1, i));
        paint();
        if (notify && opts.onSelect) opts.onSelect(selected);
        requestRender();
    }

    /* ---- Chọn bằng chạm / bấm, kéo để xoay khối đang chọn ---- */
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pickAt = (e) => {
        const r = canvas.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hit = ray.intersectObjects(items.map((it) => it.mesh), false)[0];
        return hit ? hit.object.userData.index : -1;
    };
    let drag = null;
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', (e) => {
        drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, id: e.pointerId };
        canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
        if (drag && e.pointerId === drag.id) {
            const dx = e.clientX - drag.x;
            drag.moved += Math.abs(dx) + Math.abs(e.clientY - drag.y);
            drag.x = e.clientX;
            drag.y = e.clientY;
            const it = items[selected];
            it.holder.rotation.y += dx * 0.012;
            it.vel = dx * 0.012 * 60;
            requestRender();
            return;
        }
        if (e.pointerType === 'mouse') {
            const i = pickAt(e);
            canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
        }
    });
    const end = (e) => {
        if (drag && drag.moved < 8) {
            const i = pickAt(e);
            if (i >= 0) select(i);
        }
        drag = null;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', () => (drag = null));

    /* ---- Bố cục: máy tính thấy đủ 5 khối; màn hẹp thì trượt để khối đang chọn ở giữa ---- */
    let narrow = false;
    function resize() {
        const w = canvas.clientWidth || 900, h = canvas.clientHeight || 380;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        narrow = camera.aspect < 1.9;
        camera.position.z = narrow ? 9.5 : 13;
        camera.updateProjectionMatrix();
        lineMats.forEach((mat) => mat.resolution.set(w, h));
        requestRender();
    }

    let active = false, raf = 0, last = performance.now(), needs = true;
    const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
    function frame(now) {
        raf = 0;
        // khối chỉ xoay chậm: 30 hình/giây là đủ (kéo tay thì vẽ đủ 60)
        if (!drag && !needs && now - last < 30) {
            if (active) raf = requestAnimationFrame(frame);
            return;
        }
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const snap = opts.reducedMotion;
        const rowX = narrow ? -(selected - 2) * SPACING : 0;
        row.position.x = snap ? rowX : damp(row.position.x, rowX, 5, dt);
        items.forEach((it, i) => {
            const on = i === selected;
            const g = on ? 1.32 : narrow ? 0.72 : 0.86;
            it.grow = snap ? g : damp(it.grow, g, 6, dt);
            it.holder.scale.setScalar(it.grow);
            it.holder.position.z = snap ? (on ? 1.2 : 0) : damp(it.holder.position.z, on ? 1.2 : 0, 6, dt);
            it.holder.position.y = Math.sin(now / 1000 * 0.8 + i) * (snap ? 0 : 0.06);
            it.mat.opacity = damp(it.mat.opacity, on ? 0.96 : 0.82, 6, dt);
            it.vMat.opacity = snap ? (on ? 1 : 0) : damp(it.vMat.opacity, on ? 1 : 0, 6, dt);
            if (!snap) {
                it.vel = damp(it.vel, 0, 2.5, dt);
                it.holder.rotation.y += (it.spin * (on ? 1.6 : 1) + it.vel) * dt;
                it.holder.rotation.x += it.spin * 0.35 * dt;
            }
        });
        renderer.render(scene, camera);
        needs = false;
        if (active && (!opts.reducedMotion || needs)) raf = requestAnimationFrame(frame);
    }
    function requestRender() {
        needs = true;
        if (!raf) raf = requestAnimationFrame(frame);
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    paint();
    resize();

    return {
        select: (i) => select(i, false),
        setTheme,
        setActive(on) {
            active = on;
            if (on) {
                last = performance.now();
                requestRender();
            }
        }
    };
}
