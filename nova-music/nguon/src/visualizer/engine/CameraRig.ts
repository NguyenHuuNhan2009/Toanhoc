import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { damp } from '../../lib/format';
import type { CameraMode } from '../../types';
import type { ModeParams } from './modes';

/* Camera điện ảnh:
   - cinematic: bay vòng chậm, nhấp nhô nhẹ, tốc độ theo độ lớn của nhạc (nhạc nhẹ → chậm)
   - fly:       bay xuyên qua thế giới ở tầm thấp, nhìn theo hướng bay, nghiêng nhẹ khi rẽ
   - overview:  quan sát toàn cảnh từ trên cao
   - orbit:     OrbitControls — kéo để xoay, cuộn / chụm hai ngón để thu phóng, tuỳ chọn tự xoay
   Mọi chuyển động đều được làm mượt bằng hệ số tắt dần theo thời gian thực, không giật.

   Phản ứng theo nhạc (từ lớp chuyển động, đã qua đường bao + lò xo):
   - bass mạnh: rung rất nhẹ (vài phần mười đơn vị, tần số thấp), có "mỏi" nên không rung liên tục
   - beat mạnh: tiến nhẹ vào tâm + thu hẹp góc nhìn một chút
   Rung và zoom là độ lệch cộng thêm SAU khi tính đường bay và được gỡ ra ở đầu khung kế tiếp,
   nên không bao giờ tích luỹ vào quỹ đạo camera hay OrbitControls. */

/** độ lệch camera do nhạc (đơn vị thế giới; zoom 0..~1) */
export interface CameraFx {
    shakeX: number;
    shakeY: number;
    shakeZ: number;
    zoom: number;
}

export class CameraRig {
    readonly controls: OrbitControls;
    mode: CameraMode = 'cinematic';
    autoRotate = true;
    speed = 1;
    zoom = 1;
    private angle = 0.6;
    private bob = 0;
    private look = new THREE.Vector3(0, 3, 0);
    private desired = new THREE.Vector3();
    private desiredLook = new THREE.Vector3();
    private pointer = new THREE.Vector2();
    private pointerS = new THREE.Vector2();
    private tmp = new THREE.Vector3();
    private right = new THREE.Vector3();
    private roll = 0;
    private offset = new THREE.Vector3();
    private shakeLook = new THREE.Vector3();
    private baseFov = 52;
    private speedS = 0.6;
    private playingS = 0;
    /** góc còn phải lướt tới (đạo diễn tự động đổi góc mượt) — đi dọc quỹ đạo tròn, không cắt ngang qua địa hình */
    private swing = 0;
    /** cắt cảnh: khung kế tiếp đặt thẳng camera vào góc mới */
    private snap = false;
    onUserOrbit?: () => void;

    constructor(
        private camera: THREE.PerspectiveCamera,
        private dom: HTMLElement
    ) {
        const c = new OrbitControls(camera, dom);
        c.enableDamping = true;
        c.dampingFactor = 0.06;
        c.enablePan = false;
        c.rotateSpeed = 0.55;
        c.zoomSpeed = 0.7;
        c.minDistance = 4;
        c.maxDistance = 220;
        c.maxPolarAngle = Math.PI * 0.485;
        c.enableZoom = false;
        c.target.set(0, 3, 0);
        c.addEventListener('start', () => {
            if (this.mode !== 'orbit') {
                this.setMode('orbit');
                this.onUserOrbit?.();
            }
        });
        this.controls = c;
        dom.addEventListener('wheel', this.onWheel, { passive: true });
    }

    private onWheel = (e: WheelEvent) => {
        if (this.mode === 'orbit') return;
        this.zoom = Math.min(2.6, Math.max(0.35, this.zoom * Math.exp(e.deltaY * 0.0012)));
    };

    setPointer(x: number, y: number) {
        this.pointer.set(x, y);
    }

    setMode(mode: CameraMode) {
        if (mode === this.mode) return;
        const prev = this.mode;
        this.mode = mode;
        this.controls.enableZoom = mode === 'orbit';
        if (mode === 'orbit') {
            this.controls.target.copy(this.look);
        } else if (prev === 'orbit') {
            // tiếp tục từ góc nhìn hiện tại để không bị giật
            this.angle = Math.atan2(this.camera.position.z, this.camera.position.x);
            this.look.copy(this.controls.target);
        }
    }

    /** Đổi góc máy (đạo diễn tự động). `hard`: cắt cảnh tức thì đúng lúc nhạc bùng lên; ngược lại lướt mượt dọc quỹ đạo.
     *  Không tác động khi người dùng đang tự điều khiển (chế độ Quỹ đạo). */
    cut(jump: number, hard: boolean): boolean {
        if (this.mode === 'orbit') return false;
        if (hard) {
            this.angle += jump + this.swing;
            this.swing = 0;
            this.snap = true;
        } else {
            this.swing += jump;
        }
        return true;
    }

    update(dt: number, p: ModeParams, energy: number, playing: boolean, fx: CameraFx) {
        const cam = this.camera;
        // gỡ độ lệch của khung trước → vị trí gốc của đường bay
        cam.position.sub(this.offset);

        // nhạc nhẹ → chậm, nhạc mạnh → nhanh hơn một chút; luôn giữ biên độ an toàn để không gây chóng mặt.
        // `energy` đã được làm mượt rất chậm; tốc độ còn được làm mượt thêm để không đổi nhịp đột ngột.
        this.playingS += ((playing ? 1 : 0) - this.playingS) * damp(dt, 1.2);
        const target = 0.45 + Math.min(1, energy * 1.3) * 0.75 + this.playingS * 0.1;
        this.speedS += (target - this.speedS) * damp(dt, 1.4);
        const sp = this.speed * this.speedS;
        this.pointerS.lerp(this.pointer, damp(dt, 0.5));

        if (this.mode === 'orbit') {
            const c = this.controls;
            c.autoRotate = this.autoRotate && this.speed > 0;
            c.autoRotateSpeed = 0.5 * sp;
            c.target.y += (p.targetY - c.target.y) * damp(dt, 1.2);
            c.update(dt);
            this.look.copy(c.target);
            this.applyFx(dt, fx, 55);
            return;
        }

        this.bob += dt * sp;
        if (this.swing !== 0) {
            const d = this.swing * damp(dt, 1.6);
            this.angle += d;
            this.swing = Math.abs(this.swing - d) < 1e-4 ? 0 : this.swing - d;
        }
        const z = this.zoom;
        if (this.mode === 'cinematic') {
            this.angle += dt * 0.045 * sp;
            const r = p.camDist * z * (1 + Math.sin(this.bob * 0.09) * 0.08);
            const h = p.camHeight * z + Math.sin(this.bob * 0.13) * 2.2;
            this.desired.set(Math.cos(this.angle) * r, h, Math.sin(this.angle) * r);
            this.desiredLook.set(Math.sin(this.bob * 0.05) * 2, p.targetY, Math.cos(this.bob * 0.04) * 2);
            this.baseFovTarget = 52;
        } else if (this.mode === 'fly') {
            this.angle += dt * 0.07 * sp;
            const r = p.flyRadius * (0.85 + 0.15 * Math.sin(this.bob * 0.21));
            const h = p.flyHeight * Math.max(0.6, z) + Math.sin(this.bob * 0.37) * 0.8;
            this.desired.set(Math.cos(this.angle) * r, h, Math.sin(this.angle) * r);
            // nhìn về phía trước theo hướng bay, hơi hướng vào lõi
            const ahead = this.angle + 0.55;
            this.desiredLook.set(Math.cos(ahead) * r * 0.82, h * 0.72, Math.sin(ahead) * r * 0.82);
            this.baseFovTarget = 64;
        } else {
            this.angle += dt * 0.025 * sp;
            const r = p.camDist * 1.9 * z;
            this.desired.set(Math.cos(this.angle) * r, p.camHeight * 3.6 * z + 20, Math.sin(this.angle) * r);
            this.desiredLook.set(0, p.targetY * 0.5, 0);
            this.baseFovTarget = 48;
        }

        // thị sai theo vị trí chuột
        this.right.set(-Math.sin(this.angle), 0, Math.cos(this.angle));
        this.desired.addScaledVector(this.right, this.pointerS.x * 3.2);
        this.desired.y += this.pointerS.y * 1.8;

        if (this.snap) {
            this.snap = false;
            cam.position.copy(this.desired);
            this.look.copy(this.desiredLook);
        } else {
            cam.position.lerp(this.desired, damp(dt, this.mode === 'fly' ? 0.7 : 1.1));
            this.look.lerp(this.desiredLook, damp(dt, 0.8));
        }
        this.applyFx(dt, fx, this.baseFovTarget);
        // nghiêng nhẹ khi bay
        const targetRoll = this.mode === 'fly' ? -0.08 : 0;
        this.roll += (targetRoll - this.roll) * damp(dt, 1.5);
        if (Math.abs(this.roll) > 1e-4) {
            this.tmp.set(0, 0, 1);
            cam.rotateOnAxis(this.tmp, this.roll);
        }
    }

    private baseFovTarget = 52;

    /** Cộng độ lệch do nhạc lên vị trí gốc: tiến nhẹ vào tâm theo beat + rung nhỏ khi bass mạnh */
    private applyFx(dt: number, fx: CameraFx, fov: number) {
        const cam = this.camera;
        // tiến tối đa ~6% quãng đường tới điểm nhìn (không bao giờ đi xuyên vật thể)
        const zoom = Math.min(1.2, Math.max(0, fx.zoom));
        this.offset.subVectors(this.look, cam.position).multiplyScalar(zoom * 0.05);
        this.offset.x += fx.shakeX;
        this.offset.y += fx.shakeY;
        this.offset.z += fx.shakeZ;
        cam.position.add(this.offset);
        // điểm nhìn rung ít hơn vị trí → cảm giác rung tay máy nhẹ, không lắc cả khung hình
        this.shakeLook.set(fx.shakeX * 0.35, fx.shakeY * 0.35, fx.shakeZ * 0.35).add(this.look);
        cam.lookAt(this.shakeLook);

        // góc nhìn: về góc chuẩn của chế độ thật chậm, thu hẹp nhẹ theo beat
        this.baseFov += (fov - this.baseFov) * damp(dt, 1.2);
        const f = this.baseFov - zoom * 1.6;
        if (Math.abs(cam.fov - f) > 0.001) {
            cam.fov = f;
            cam.updateProjectionMatrix();
        }
    }

    get lookTarget() {
        return this.look;
    }

    dispose() {
        this.dom.removeEventListener('wheel', this.onWheel);
        this.controls.dispose();
    }
}
