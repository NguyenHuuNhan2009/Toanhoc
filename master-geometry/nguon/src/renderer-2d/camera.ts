// Camera quỹ đạo (trục z hướng lên). Dùng chung cho lớp WebGL, lớp SVG phủ, ảnh xem trước và xuất SVG
// để mọi nét vẽ khớp tuyệt đối với mặt khối.

import { add, addScaled, cross, dot, norm, scale, sub, type V3 } from '../geometry-core/vec3';

export interface CameraState {
    /** góc phương vị (độ), đo từ trục Ox về Oy */
    yaw: number;
    /** góc nâng (độ) */
    pitch: number;
    dist: number;
    target: V3;
    ortho: boolean;
    /** góc nhìn dọc (độ) — phối cảnh; với chiếu song song quyết định độ phóng */
    fov: number;
}

/** Góc nhìn mặc định kiểu sách giáo khoa: Ox hướng về phía người xem (lệch trái), Oy sang phải, Oz lên trên. */
export const DEFAULT_CAMERA: CameraState = { yaw: 28, pitch: 19, dist: 18, target: [0, 0, 0], ortho: true, fov: 32 };

export interface View {
    w: number;
    h: number;
    cam: CameraState;
    eye: V3;
    /** hướng nhìn (từ mắt vào cảnh) */
    f: V3;
    r: V3;
    u: V3;
    /** pixel trên một đơn vị dài ở mặt phẳng tiêu điểm */
    s: number;
    focal: number;
    near: number;
    /** chiếu điểm → [x, y, độ sâu] (độ sâu > 0 ở phía trước) */
    project(p: V3): [number, number, number];
    /** tia đi qua điểm ảnh */
    ray(x: number, y: number): { o: V3; d: V3 };
    /** hướng nhìn tới điểm p (đơn vị) */
    dirTo(p: V3): V3;
}

const rad = Math.PI / 180;

export function camDir(cam: CameraState): V3 {
    const cy = Math.cos(cam.yaw * rad),
        sy = Math.sin(cam.yaw * rad),
        cp = Math.cos(cam.pitch * rad),
        sp = Math.sin(cam.pitch * rad);
    return [cp * cy, cp * sy, sp];
}

export function makeView(cam: CameraState, w: number, h: number): View {
    const d = camDir(cam);
    const eye = addScaled(cam.target, d, cam.dist);
    const f = scale(d, -1);
    const r: V3 = [-Math.sin(cam.yaw * rad), Math.cos(cam.yaw * rad), 0];
    const u = cross(r, f);
    const halfH = cam.dist * Math.tan((cam.fov * rad) / 2);
    const s = h / 2 / halfH;
    const focal = h / 2 / Math.tan((cam.fov * rad) / 2);
    const near = Math.max(0.05, cam.dist * 0.01);
    const view: View = {
        w,
        h,
        cam,
        eye,
        f,
        r,
        u,
        s,
        focal,
        near,
        project(p) {
            const q = sub(p, eye);
            const xc = dot(q, r),
                yc = dot(q, u),
                zc = dot(q, f);
            if (cam.ortho) return [w / 2 + xc * s, h / 2 - yc * s, zc];
            const z = Math.max(zc, near);
            return [w / 2 + (xc / z) * focal, h / 2 - (yc / z) * focal, zc];
        },
        ray(x, y) {
            if (cam.ortho) {
                const X = (x - w / 2) / s,
                    Y = -(y - h / 2) / s;
                return { o: add(addScaled(eye, r, X), scale(u, Y)), d: f };
            }
            const X = (x - w / 2) / focal,
                Y = -(y - h / 2) / focal;
            return { o: eye, d: norm(add(f, add(scale(r, X), scale(u, Y)))) };
        },
        dirTo(p) {
            return cam.ortho ? f : norm(sub(p, eye));
        }
    };
    return view;
}

/** Camera vừa khít hộp bao (tâm c, bán kính R) */
export function fitCamera(cam: CameraState, c: V3, R: number, aspect = 1.4): CameraState {
    const fovR = (cam.fov * Math.PI) / 180;
    const fit = Math.max(R, 0.5) / Math.sin(fovR / 2) / Math.min(1, aspect);
    return { ...cam, target: c, dist: fit * 1.08 };
}

export const STANDARD_VIEWS: { key: string; label: string; yaw: number; pitch: number }[] = [
    { key: 'iso', label: 'Mặc định (SGK)', yaw: 28, pitch: 19 },
    { key: 'front', label: 'Nhìn dọc Ox (trước)', yaw: 0, pitch: 0 },
    { key: 'side', label: 'Nhìn dọc Oy (bên)', yaw: -90, pitch: 0 },
    { key: 'top', label: 'Nhìn dọc Oz (trên)', yaw: -90, pitch: 89.9 },
    { key: 'axo', label: 'Đẳng cự', yaw: 45, pitch: 35.26 },
    { key: 'low', label: 'Góc thấp', yaw: 35, pitch: 8 }
];
