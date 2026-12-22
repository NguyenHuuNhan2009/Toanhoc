// Hành động cấp cao: mở mẫu, mở/lưu dự án, công cụ dựng, kéo điểm, xoá, xuất/nhập.

import { addTemplateSolid, DocDraft, freeSolid, updateTemplate } from '../geometry-core/doc';
import { closestOnSegment, isErr, paramOnLine } from '../geometry-core/primitives';
import { emptyDoc, type Computed, type GeoDoc, type Id } from '../geometry-core/types';
import { add, addScaled, cross, dot, len, norm, scale, sub, type V3 } from '../geometry-core/vec3';
import { deleteProject, duplicateProject, getProject, newProjectId, saveProject, setLastProject } from '../persistence/db';
import { parseDoc, serializeDoc } from '../persistence/serialize';
import { checkAnswer, type Verdict } from '../problems/answer';
import { bankById, buildBankDoc, type BankItem } from '../problems/bank';
import { recordTry, resetExercise, revealQuestion } from '../problems/exercise';
import { loadBankRecords, recordBankProgress, resumeProjectId } from '../problems/progress';
import { DEFAULT_CAMERA } from '../renderer-2d/camera';
import { projectThumbs } from '../renderer-2d/thumb';
import type { CatalogEntry } from '../solids/catalog';
import { defaults, TEMPLATES } from '../solids/templates';
import { accepts, TOOL_BY_ID, type ToolSpec } from '../tools/tools';
import { getApp, useApp } from './store';

export type Ray = { o: V3; d: V3 };

// ------------------------------------------------------------------ dự án

export function openTemplate(e: Pick<CatalogEntry, 'template' | 'params' | 'title'> & { axes?: boolean; grid?: boolean }) {
    const dr = new DocDraft(emptyDoc(e.title));
    addTemplateSolid(dr, e.template, e.params);
    const doc = dr.done();
    const st = getApp();
    st.load(doc, newProjectId());
    st.set({ selection: [], rightTab: 'props', cam: { ...DEFAULT_CAMERA } });
    if (e.axes != null) st.setDisplay({ axes: e.axes });
    st.go('studio');
    st.requestFit();
    void saveNow();
}

export function openDoc(doc: GeoDoc, select?: Id[]) {
    const st = getApp();
    st.load(doc, newProjectId());
    st.set({ selection: select ?? [], cam: { ...DEFAULT_CAMERA } });
    st.go('studio');
    st.requestFit();
    void saveNow();
}

/** mở dự án nhận qua liên kết chia sẻ: bài Thử sức và đề bài mở sẵn tab Đề bài, bài VD–VDC giữ góc nhìn của bài */
export function openSharedDoc(doc: GeoDoc) {
    openDoc(doc);
    if (!doc.exercise && !doc.problem) return;
    const item = doc.exercise ? bankById(doc.exercise.id) : undefined;
    getApp().set({ rightTab: 'problem', rightOpen: true, cam: { ...DEFAULT_CAMERA, ...(item?.yaw != null ? { yaw: item.yaw } : {}), ...(item?.pitch != null ? { pitch: item.pitch } : {}) } });
}

// ------------------------------------------------------------------ ngân hàng VD–VDC, chế độ Thử sức

/** mở một bài trong ngân hàng ở chế độ Thử sức (đáp số ẩn, tab Đề bài); bài đang làm dở thì mở lại đúng lần làm đó */
export async function openBankItem(item: BankItem) {
    const resume = resumeProjectId(loadBankRecords()[item.id]);
    if (resume) {
        const p = await getProject(resume).catch(() => undefined);
        if (p && p.doc.exercise?.id === item.id) {
            loadProject(p);
            getApp().set({ rightTab: 'problem', rightOpen: true });
            return;
        }
    }
    const doc = buildBankDoc(item);
    const st = getApp();
    st.load(doc, newProjectId());
    st.set({ selection: [], rightTab: 'problem', rightOpen: true, cam: { ...DEFAULT_CAMERA, ...(item.yaw != null ? { yaw: item.yaw } : {}), ...(item.pitch != null ? { pitch: item.pitch } : {}) } });
    st.go('studio');
    st.requestFit();
    void saveNow();
}

/** chấm đáp số học sinh nhập cho câu hỏi (phép đo) id */
export function submitAnswer(id: Id, input: string): Verdict {
    const st = getApp();
    const ex = st.doc.exercise;
    const c = st.computed[id];
    if (!ex || c?.k !== 'measure' || !c.result.ok) return { status: 'invalid', message: 'Câu hỏi này chưa có đáp số để chấm' };
    const v = checkAnswer(input, { value: c.result.value, dim: c.result.dim, pure: c.result.pure, unit: st.doc.settings.unitSymbol });
    if (v.status === 'empty' || v.status === 'invalid') return v;
    const next = recordTry(ex, id, v.status === 'correct');
    st.commit({ ...st.doc, exercise: next }, v.status === 'correct' ? 'Giải đúng một câu' : 'Thử đáp số', v.status === 'correct' ? undefined : `try:${id}`);
    recordBankProgress(next, st.projectId);
    return v;
}

export function revealAnswers(ids: Id[]) {
    const st = getApp();
    const ex = st.doc.exercise;
    if (!ex) return;
    const next = revealQuestion(ex, ids);
    st.commit({ ...st.doc, exercise: next }, ids.length > 1 ? 'Xem toàn bộ lời giải' : 'Xem lời giải');
    recordBankProgress(next, st.projectId);
}

export function restartExercise() {
    const st = getApp();
    const ex = st.doc.exercise;
    if (!ex) return;
    st.commit({ ...st.doc, exercise: resetExercise(ex) }, 'Làm lại bài');
    st.set({ selection: [] });
}

export function toggleExerciseHint() {
    const st = getApp();
    const ex = st.doc.exercise;
    if (!ex) return;
    st.commit({ ...st.doc, exercise: { ...ex, hintOpen: !ex.hintOpen } }, ex.hintOpen ? 'Ẩn mấu chốt' : 'Xem mấu chốt');
}

export function newBlank() {
    const st = getApp();
    st.load(emptyDoc('Dự án mới'), newProjectId());
    st.setDisplay({ axes: true, grid: true });
    st.set({ cam: { ...DEFAULT_CAMERA, dist: 22 } });
    st.go('studio');
}

export async function openProject(id: string) {
    const p = await getProject(id);
    if (!p) {
        getApp().toast('Không tìm thấy dự án', 'error');
        return;
    }
    loadProject(p);
}

function loadProject(p: { id: string; doc: GeoDoc }) {
    const st = getApp();
    st.load(p.doc, p.id);
    if (p.doc.camera) st.setCam(camFromDoc(p.doc));
    st.go('studio');
    if (!p.doc.camera) st.requestFit();
    setLastProject(p.id);
}

function camFromDoc(doc: GeoDoc) {
    const c = doc.camera!;
    const d = sub(c.pos, c.target);
    const dist = len(d);
    return { target: c.target, dist, ortho: c.ortho, yaw: (Math.atan2(d[1], d[0]) * 180) / Math.PI, pitch: (Math.asin(d[2] / Math.max(dist, 1e-9)) * 180) / Math.PI };
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export async function saveNow(): Promise<void> {
    const st = getApp();
    if (!st.projectId) return;
    const { cam } = st;
    const dirv: V3 = [Math.cos((cam.pitch * Math.PI) / 180) * Math.cos((cam.yaw * Math.PI) / 180), Math.cos((cam.pitch * Math.PI) / 180) * Math.sin((cam.yaw * Math.PI) / 180), Math.sin((cam.pitch * Math.PI) / 180)];
    const doc: GeoDoc = { ...st.doc, camera: { pos: addScaled(cam.target, dirv, cam.dist), target: cam.target, ortho: cam.ortho, zoom: 1 } };
    try {
        useApp.setState({ saveState: 'saving' });
        let thumbs: Partial<ReturnType<typeof projectThumbs>> = {};
        try {
            thumbs = projectThumbs(doc, st.computed, st.projectId, { yaw: cam.yaw, pitch: cam.pitch });
        } catch {
            /* không vẽ được hình xem trước: vẫn lưu dự án */
        }
        const prev = await getProject(st.projectId);
        await saveProject({ id: st.projectId, name: doc.name, doc, createdAt: prev?.createdAt ?? Date.now(), updatedAt: Date.now(), ...thumbs });
        setLastProject(st.projectId);
        if (getApp().doc === st.doc) useApp.setState({ saveState: 'saved' });
        else useApp.setState({ saveState: 'dirty' });
    } catch (e) {
        useApp.setState({ saveState: 'error' });
        console.warn(e);
    }
}

export function initAutosave() {
    useApp.subscribe((s, prev) => {
        if (s.doc !== prev.doc && s.projectId && s.screen === 'studio') {
            if (saveTimer) clearTimeout(saveTimer);
            saveTimer = setTimeout(() => void saveNow(), 700);
        }
    });
}

export async function removeProject(id: string, name: string, after?: () => void) {
    getApp().set({
        confirm: {
            title: 'Xoá dự án?',
            text: `Dự án "${name}" sẽ bị xoá khỏi trình duyệt này. Không thể hoàn tác.`,
            ok: 'Xoá',
            danger: true,
            onOk: async () => {
                await deleteProject(id);
                if (getApp().projectId === id) useApp.setState({ projectId: null });
                getApp().toast('Đã xoá dự án', 'ok');
                after?.();
            }
        }
    });
}

export async function copyProject(id: string, after?: () => void) {
    const c = await duplicateProject(id);
    if (c) getApp().toast(`Đã nhân bản: ${c.name}`, 'ok');
    after?.();
}

export function renameDoc(name: string) {
    const st = getApp();
    const n = name.trim() || 'Dự án không tên';
    if (n === st.doc.name) return;
    st.commit({ ...st.doc, name: n }, 'Đổi tên dự án');
}

// ------------------------------------------------------------------ xuất / nhập

export function download(name: string, data: string | Blob, mime: string) {
    const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function safeFileName(s: string) {
    return (
        s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D')
            .replace(/[^a-zA-Z0-9._-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 60) || 'hinh'
    );
}

export function exportJSON() {
    const st = getApp();
    download(`${safeFileName(st.doc.name)}.mg3d.json`, serializeDoc(st.doc), 'application/json');
    st.toast('Đã xuất tệp JSON', 'ok');
}

export function importJSONText(text: string) {
    const st = getApp();
    const r = parseDoc(text);
    if ('error' in r) {
        st.toast(r.error, 'error');
        return false;
    }
    openDoc(r as GeoDoc);
    st.toast(`Đã mở "${(r as GeoDoc).name}"`, 'ok');
    return true;
}

// ------------------------------------------------------------------ xoá, hiển thị

export function deleteObjects(ids: Id[]) {
    const st = getApp();
    if (!ids.length) return;
    const dr = new DocDraft(st.doc);
    // đỉnh của khối mẫu: xoá cả khối
    const targets = ids.map((id) => {
        const o = st.doc.objects[id];
        if (o?.def.type === 'vertex' && st.doc.objects[o.def.of]) return o.def.of;
        return id;
    });
    const removed = dr.remove(targets);
    st.commit(dr.done(), `Xoá ${removed.length} đối tượng`);
    st.set({ selection: [] });
    if (removed.length > ids.length) st.toast(`Đã xoá ${removed.length} đối tượng (gồm đối tượng phụ thuộc)`, 'info');
}

export function toggleVisible(id: Id) {
    const st = getApp();
    const o = st.doc.objects[id];
    if (!o) return;
    const dr = new DocDraft(st.doc);
    dr.set(id, { visible: !o.visible });
    st.commit(dr.done(), o.visible ? `Ẩn ${o.name}` : `Hiện ${o.name}`);
}

export function patchObject(id: Id, patch: Parameters<DocDraft['set']>[1], label: string, coalesce?: string) {
    const st = getApp();
    const dr = new DocDraft(st.doc);
    dr.set(id, patch);
    st.commit(dr.done(), label, coalesce);
}

export function setTemplateParams(solidId: Id, params: Record<string, number>, coalesce?: string) {
    const st = getApp();
    const r = updateTemplate(st.doc, solidId, params);
    st.commit(r.doc, 'Đổi tham số khối', r.rebuilt ? undefined : coalesce);
    if (r.rebuilt) {
        const newSolid = r.doc.order.find((id) => r.doc.objects[id].kind === 'solid' && r.doc.objects[id].def.type === 'template' && !st.doc.objects[id]);
        if (newSolid) st.set({ selection: [newSolid] });
        if (r.removed > 1) st.toast('Cấu trúc khối thay đổi: đã dựng lại khối và các đối tượng phụ thuộc', 'warn');
    }
}

export function makeFree(solidId: Id) {
    const st = getApp();
    const o = st.doc.objects[solidId];
    st.set({
        confirm: {
            title: 'Chuyển sang chế độ tự do?',
            text: `Các đỉnh của ${o?.name ?? 'khối'} sẽ thành điểm tự do, kéo được tùy ý. Ràng buộc của mẫu (đều, vuông góc, song song…) sẽ KHÔNG còn được bảo toàn; các giả thiết bị phá vỡ sẽ được cảnh báo trong Inspector.`,
            ok: 'Bỏ ràng buộc',
            danger: true,
            onOk: () => {
                const s = getApp();
                s.commit({ ...freeSolid(s.doc, solidId), settings: { ...s.doc.settings, mode: 'free' } }, 'Chuyển khối sang chế độ tự do');
                s.toast('Đã bỏ ràng buộc mẫu — chế độ tự do', 'warn');
            }
        }
    });
}

// ------------------------------------------------------------------ hình học của tia chuột

function rayLineParam(ray: Ray, p: V3, d: V3): number {
    // điểm trên đường (p + t d) gần tia nhất
    const w = sub(p, ray.o);
    const a = dot(d, d),
        b = dot(d, ray.d),
        c = dot(ray.d, ray.d),
        dd = dot(d, w),
        e = dot(ray.d, w);
    const den = a * c - b * b;
    if (Math.abs(den) < 1e-12) return paramOnLine(ray.o, { p, d });
    return (b * e - c * dd) / den;
}

export function rayPlane(ray: Ray, n: V3, c: number): V3 | null {
    const den = dot(n, ray.d);
    if (Math.abs(den) < 1e-9) return null;
    const t = (c - dot(n, ray.o)) / den;
    return addScaled(ray.o, ray.d, t);
}

function polylineParam(pts: V3[], closed: boolean, ray: Ray): number {
    const segs = closed ? pts.length : pts.length - 1;
    let total = 0;
    const lens: number[] = [];
    for (let i = 0; i < segs; i++) {
        const l = len(sub(pts[(i + 1) % pts.length], pts[i]));
        lens.push(l);
        total += l;
    }
    let best = Infinity,
        bestT = 0,
        acc = 0;
    for (let i = 0; i < segs; i++) {
        const a = pts[i],
            b = pts[(i + 1) % pts.length];
        const t = Math.max(0, Math.min(1, rayLineParam(ray, a, sub(b, a))));
        const q = addScaled(a, sub(b, a), t);
        const w = sub(q, ray.o);
        const dd = len(sub(w, scale(ray.d, dot(w, ray.d))));
        if (dd < best) {
            best = dd;
            bestT = (acc + t * lens[i]) / Math.max(total, 1e-12);
        }
        acc += lens[i];
    }
    return bestT;
}

/** Tham số trên đối tượng đường (dùng cho điểm thuộc đường) */
export function pathParam(c: Computed, ray: Ray): number | null {
    switch (c.k) {
        case 'line': {
            let t = rayLineParam(ray, c.p, c.d);
            if (c.kind === 'segment') t = Math.max(0, Math.min(1, t));
            if (c.kind === 'ray') t = Math.max(0, t);
            return t;
        }
        case 'circle': {
            const q = rayPlane(ray, c.n, dot(c.n, c.c));
            if (!q) return null;
            const [e1, e2] = basis(c.n);
            const v = sub(q, c.c);
            let a = Math.atan2(dot(v, e2), dot(v, e1));
            if (a < 0) a += Math.PI * 2;
            return a / (Math.PI * 2);
        }
        case 'polygon':
        case 'section':
            return polylineParam(c.pts, true, ray);
        case 'curve':
            return polylineParam(c.pts, false, ray);
        case 'locus':
            if (c.shape.type === 'polyline') return polylineParam(c.shape.pts, !!c.shape.closed, ray);
            if (c.shape.type === 'circle') return pathParam({ k: 'circle', c: c.shape.c, n: c.shape.n, r: c.shape.r }, ray);
            return null;
        default:
            return null;
    }
}

function basis(n: V3): [V3, V3] {
    const nn = norm(n);
    let e1 = cross([0, 0, 1], nn);
    if (len(e1) < 1e-9) e1 = [1, 0, 0];
    e1 = norm(e1);
    return [e1, norm(cross(nn, e1))];
}

const snapV = (x: number, step: number) => Math.round(x / step) * step;

// ------------------------------------------------------------------ công cụ

export function activeTool(): ToolSpec {
    return TOOL_BY_ID[getApp().tool] ?? TOOL_BY_ID.select;
}

export function currentPrompt(): string {
    const st = getApp();
    const t = activeTool();
    if (t.steps && st.picks.length < t.steps.length) return t.steps[st.picks.length].prompt;
    if (t.multi) return `${t.multi.prompt} — đã chọn ${st.picks.length}`;
    return t.hint;
}

function finishTool(t: ToolSpec, picks: Id[], hit?: V3 | null) {
    const st = getApp();
    if (t.id === 'relation') {
        st.set({ relationResult: { a: picks[0], b: picks[1] }, picks: [] });
        return;
    }
    const exec = (vals: Record<string, string>) => {
        const s = getApp();
        const dr = new DocDraft(s.doc);
        let res: Id[] | string;
        try {
            res = t.run!(dr, picks, vals, { computed: s.computed, hit });
        } catch (e) {
            res = e instanceof Error ? e.message : String(e);
        }
        if (typeof res === 'string') {
            s.toast(res, 'error');
            s.set({ picks: [], ask: null });
            return;
        }
        const doc = dr.done();
        s.commit(doc, t.label);
        s.set({ picks: [], ask: null, selection: res });
        // báo lỗi nếu đối tượng mới không xác định
        const bad = res.map((id) => getApp().computed[id]).find((c) => c?.k === 'undef') as { reason: string } | undefined;
        if (bad) s.toast(`Không dựng được: ${bad.reason}`, 'warn');
        else {
            const first = res[0] ? doc.objects[res[0]] : null;
            if (first) s.toast(`Đã tạo ${first.name}`, 'ok');
            if (first?.kind === 'measure') s.setRightTab('inspector');
        }
    };
    if (t.ask && t.ask.length) {
        st.set({ ask: { title: t.label, fields: t.ask.map((a) => ({ ...a })), onOk: exec } });
        return;
    }
    exec({});
}

/** Người dùng nhấn vào cảnh trong lúc dùng công cụ. target: đối tượng trúng (hoặc null), ray: tia chuột */
export function toolClick(target: Id | null, ray: Ray, additive = false) {
    const st = getApp();
    const t = activeTool();
    const c = target ? st.computed[target] : undefined;
    const o = target ? st.doc.objects[target] : undefined;
    if (t.id === 'select') {
        if (target && !target.startsWith('axis:') && st.doc.objects[target]) st.select([target], additive);
        else if (!additive) st.select([]);
        return;
    }
    if (t.id === 'point') return pointToolClick(target, ray);
    if (t.ask && !t.steps && !t.multi) {
        finishTool(t, []);
        return;
    }
    if (!target || !o || !c) {
        st.toast(currentPrompt(), 'info');
        return;
    }
    const picks = [...st.picks];
    if (t.multi) {
        if (picks.length >= t.multi.min && target === picks[0]) {
            finishTool(t, picks);
            return;
        }
        if (!accepts(t.multi.accept, o, c)) {
            st.toast(`${o.name} không phù hợp: ${t.multi.prompt}`, 'warn');
            return;
        }
        if (picks.includes(target)) return;
        st.setPicks([...picks, target]);
        return;
    }
    if (!t.steps) return;
    const step = t.steps[picks.length];
    // trung điểm / đoạn: chọn một đoạn thẳng thay cho hai điểm
    if (picks.length === 0 && c.k === 'line' && c.kind === 'segment' && o.def.type === 'through' && t.steps.length >= 2 && t.steps[0].accept === 'point' && t.steps[1].accept === 'point' && ['midpoint', 'ratio', 'bisectorPlane', 'vec2', 'm-length'].includes(t.id)) {
        const two = [o.def.a, o.def.b];
        if (t.steps.length === 2) {
            finishTool(t, two);
            return;
        }
    }
    if (!accepts(step.accept, o, c)) {
        st.toast(`${o.name} không phù hợp — ${step.prompt.toLowerCase()}`, 'warn');
        return;
    }
    if (picks.includes(target) && step.accept === 'point') {
        st.toast('Đã chọn điểm này', 'info');
        return;
    }
    const next = [...picks, target];
    if (next.length === t.steps.length) finishTool(t, next);
    else st.setPicks(next);
}

export function finishMulti() {
    const st = getApp();
    const t = activeTool();
    if (t.multi && st.picks.length >= t.multi.min) finishTool(t, st.picks);
    else if (t.multi) st.toast(`Cần ít nhất ${t.multi.min} đối tượng`, 'warn');
}

function pointToolClick(target: Id | null, ray: Ray) {
    const st = getApp();
    const dr = new DocDraft(st.doc);
    const c = target ? st.computed[target] : undefined;
    let id: Id | null = null;
    if (target && c) {
        const tPath = pathParam(c, ray);
        if (tPath != null && (c.k === 'line' || c.k === 'circle' || c.k === 'curve' || c.k === 'locus')) id = dr.add('point', { type: 'onPath', path: target, t: tPath });
        else if (c.k === 'plane' || c.k === 'polygon' || c.k === 'section') {
            const P = c.k === 'plane' ? c : planeOfPts(c.pts);
            const q = rayPlane(ray, P.n, P.c);
            if (q) {
                const v = sub(q, P.o);
                id = dr.add('point', { type: 'onSurface', surf: target, u: dot(v, P.e1), v: dot(v, P.e2) });
            }
        } else if (c.k === 'sphere') {
            const hit = raySphere(ray, c.c, c.r);
            if (hit) {
                const v = norm(sub(hit, c.c));
                id = dr.add('point', { type: 'onSurface', surf: target, u: Math.atan2(v[1], v[0]), v: Math.asin(Math.max(-1, Math.min(1, v[2]))) });
            }
        } else if (c.k === 'point') {
            st.select([target]);
            return;
        }
    }
    if (!id) {
        const q = rayPlane(ray, [0, 0, 1], 0);
        if (!q) {
            st.toast('Không đặt được điểm: tia nhìn song song mặt Oxy', 'warn');
            return;
        }
        const p: V3 = st.display.grid ? [snapV(q[0], 0.5), snapV(q[1], 0.5), 0] : q;
        id = dr.add('point', { type: 'free', p });
    }
    st.commit(dr.done(), 'Tạo điểm');
    st.set({ selection: [id] });
}

function planeOfPts(pts: V3[]) {
    let n: V3 = [0, 0, 0];
    for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
            b = pts[(i + 1) % pts.length];
        n = add(n, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]);
    }
    n = norm(n);
    const o = pts.reduce((s, p) => add(s, scale(p, 1 / pts.length)), [0, 0, 0] as V3);
    const [e1, e2] = basis(n);
    return { n, c: dot(n, pts[0]), o, e1, e2 };
}

function raySphere(ray: Ray, c: V3, r: number): V3 | null {
    const w = sub(ray.o, c);
    const b = dot(w, ray.d),
        cc = dot(w, w) - r * r;
    const D = b * b - cc;
    if (D < 0) return null;
    return addScaled(ray.o, ray.d, -b - Math.sqrt(D));
}

// ------------------------------------------------------------------ kéo điểm

export interface DragState {
    id: Id;
    start: V3;
    session: number;
    mode: 'free' | 'coords' | 'path' | 'ratio' | 'surface' | 'handle' | 'extrude';
    handle?: { solid: Id; param: string; dir: V3; p0: number; factor: number; min: number; max: number };
}

let dragSession = 0;

export function beginDrag(id: Id): DragState | null {
    const st = getApp();
    const o = st.doc.objects[id];
    const c = st.computed[id];
    if (!o || c?.k !== 'point') return null;
    const d = o.def;
    const base = { id, start: c.p, session: ++dragSession };
    if (o.locked) {
        st.toast(`${o.name} đang bị khoá`, 'info');
        return null;
    }
    switch (d.type) {
        case 'free':
            return { ...base, mode: 'free' };
        case 'coords':
            if ([d.x, d.y, d.z].every((v) => typeof v === 'number')) return { ...base, mode: 'coords' };
            st.toast(`${o.name} có tọa độ theo biểu thức — đổi giá trị ở bảng Thuộc tính`, 'info');
            return null;
        case 'onPath':
            if (d.expr) {
                st.toast(`${o.name} được điều khiển bởi biểu thức "${d.expr}"`, 'info');
                return null;
            }
            return { ...base, mode: 'path' };
        case 'ratio':
            if (typeof d.k !== 'number') {
                st.toast(`Tỉ số của ${o.name} là biểu thức "${d.k}"`, 'info');
                return null;
            }
            return { ...base, mode: 'ratio' };
        case 'onSurface':
            return { ...base, mode: 'surface' };
        case 'vertex': {
            const solid = st.doc.objects[d.of];
            if (solid?.def.type === 'template') {
                const T = TEMPLATES[solid.def.key];
                const p = { ...defaults(T), ...solid.def.params };
                const hs = T.handles?.(p, solid.def.labels) ?? [];
                const label = solid.def.labels[d.index];
                const h = hs.find((x) => x.label === label) ?? (T.key === 'prism' || T.key === 'cube' || T.key === 'cuboid' ? hs.find((x) => x.param === 'h' || x.param === 'c') : undefined);
                const topHalf = d.index >= solid.def.labels.length / 2;
                const usable = h && (h.label === label || ((T.key === 'prism' || T.key === 'cuboid') && topHalf));
                if (usable && h) {
                    const spec = T.params.find((s) => s.key === h.param)!;
                    return { ...base, mode: 'handle', handle: { solid: solid.id, param: h.param, dir: norm(h.dir), p0: p[h.param], factor: h.factor ?? 1, min: spec.min, max: spec.max } };
                }
                st.set({
                    confirm: {
                        title: `Đỉnh ${o.name} bị ràng buộc`,
                        text: `${o.name} được xác định bởi mẫu ${solid.name} (các ràng buộc đều/vuông góc/song song được bảo toàn). Hãy đổi tham số ở bảng Thuộc tính, hoặc bỏ ràng buộc để kéo tự do.`,
                        ok: 'Bỏ ràng buộc khối',
                        danger: true,
                        onOk: () => makeFreeNow(solid.id)
                    }
                });
                return null;
            }
            if (solid?.def.type === 'extrude' && d.index >= solid.def.vertexIds.length / 2 && typeof solid.def.length === 'number') {
                const sc = st.computed[solid.id];
                if (sc?.k === 'solid' && sc.poly) {
                    const n = sc.poly.pts.length / 2;
                    const dir = norm(sub(sc.poly.pts[n], sc.poly.pts[0]));
                    return { ...base, mode: 'extrude', handle: { solid: solid.id, param: 'length', dir, p0: solid.def.length, factor: 1, min: 0.05, max: 1000 } };
                }
            }
            st.toast(`${o.name} là đỉnh phụ thuộc — kéo đối tượng gốc hoặc đổi tham số`, 'info');
            return null;
        }
        default:
            st.toast(`${o.name} được dựng từ đối tượng khác nên không kéo trực tiếp được`, 'info');
            return null;
    }
}

function makeFreeNow(solidId: Id) {
    const s = getApp();
    s.commit({ ...freeSolid(s.doc, solidId), settings: { ...s.doc.settings, mode: 'free' } }, 'Chuyển khối sang chế độ tự do');
    s.toast('Đã bỏ ràng buộc mẫu — các giả thiết bị phá vỡ sẽ được cảnh báo', 'warn');
}

export function dragTo(ds: DragState, ray: Ray, vertical: boolean) {
    const st = getApp();
    const o = st.doc.objects[ds.id];
    if (!o) return;
    const snap = st.display.grid;
    const key = `drag:${ds.id}:${ds.session}`;
    const dr = new DocDraft(st.doc);
    const d = o.def;
    const free = (): V3 | null => {
        if (vertical) {
            const t = rayLineParam(ray, ds.start, [0, 0, 1]);
            const z = ds.start[2] + t;
            return [ds.start[0], ds.start[1], snap ? snapV(z, 0.25) : z];
        }
        const q = rayPlane(ray, [0, 0, 1], ds.start[2]);
        if (!q) return null;
        return snap ? [snapV(q[0], 0.25), snapV(q[1], 0.25), ds.start[2]] : q;
    };
    if (ds.mode === 'free' || ds.mode === 'coords') {
        const p = free();
        if (!p) return;
        if (ds.mode === 'free') dr.set(ds.id, { def: { type: 'free', p } });
        else dr.set(ds.id, { def: { type: 'coords', x: round(p[0]), y: round(p[1]), z: round(p[2]) } });
    } else if (ds.mode === 'path' && d.type === 'onPath') {
        const c = st.computed[d.path];
        if (!c) return;
        const t = pathParam(c, ray);
        if (t == null) return;
        dr.set(ds.id, { def: { ...d, t } });
    } else if (ds.mode === 'ratio' && d.type === 'ratio') {
        const A = st.computed[d.a],
            B = st.computed[d.b];
        if (A?.k !== 'point' || B?.k !== 'point') return;
        let k = rayLineParam(ray, A.p, sub(B.p, A.p));
        if (snap) k = Math.round(k * 20) / 20;
        dr.set(ds.id, { def: { ...d, k } });
    } else if (ds.mode === 'surface' && d.type === 'onSurface') {
        const c = st.computed[d.surf];
        if (!c) return;
        if (c.k === 'sphere') {
            const hit = raySphere(ray, c.c, c.r);
            if (!hit) return;
            const v = norm(sub(hit, c.c));
            dr.set(ds.id, { def: { ...d, u: Math.atan2(v[1], v[0]), v: Math.asin(Math.max(-1, Math.min(1, v[2]))) } });
        } else {
            const P = c.k === 'plane' ? c : c.k === 'polygon' || c.k === 'section' ? planeOfPts(c.pts) : null;
            if (!P) return;
            const q = rayPlane(ray, P.n, P.c);
            if (!q) return;
            const v = sub(q, P.o);
            dr.set(ds.id, { def: { ...d, u: dot(v, P.e1), v: dot(v, P.e2) } });
        }
    } else if ((ds.mode === 'handle' || ds.mode === 'extrude') && ds.handle) {
        const h = ds.handle;
        const t = rayLineParam(ray, ds.start, h.dir);
        let val = h.p0 + t * h.factor;
        val = Math.max(h.min, Math.min(h.max, snap ? Math.round(val * 4) / 4 : val));
        if (ds.mode === 'handle') {
            const r = updateTemplate(st.doc, h.solid, { [h.param]: val });
            st.commit(r.doc, 'Kéo đỉnh (đổi tham số)', key);
            return;
        }
        const so = dr.doc.objects[h.solid];
        if (so?.def.type === 'extrude') dr.set(h.solid, { def: { ...so.def, length: round(val) } });
    }
    st.commit(dr.done(), `Di chuyển ${o.name}`, key);
}

const round = (x: number) => Math.round(x * 1e6) / 1e6;

export { closestOnSegment, isErr };
