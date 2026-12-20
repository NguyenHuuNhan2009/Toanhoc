/* Đạo diễn tự động: nghe cấu trúc bài nhạc và tự đổi không gian 3D + góc máy đúng lúc.

   Chỉ chạy khi đang phân tích âm thanh THẬT (file nhạc hoặc micro). Với YouTube/Spotify không có
   dữ liệu âm thanh nên đạo diễn đứng yên, không đoán mò.

   Đặc trưng: năng lượng e = độ lớn + bass (đã qua đường bao của lớp phân tích), rồi hai đường trung bình:
     - ngắn (~1 s): đoạn nhạc đang nghe
     - dài (~10 s): mặt bằng chung của bài
   Sự kiện:
     - DROP  : năng lượng ngắn vọt lên so với 4 giây trước VÀ vượt hẳn mặt bằng, có beat dày
               → chuyển sang không gian mạnh (VOXEL / STORM / GRID / CRYSTAL) + cắt cảnh tức thì
     - LẮNG  : năng lượng ngắn tụt dưới ~60% mặt bằng trong hơn 2,5 giây (đoạn nghỉ, piano, outro)
               → chuyển sang không gian êm (OCEAN / GALAXY) + máy lướt chậm
     - ĐOẠN  : giữ năng lượng đều ~32 nhịp (8 ô nhịp; theo BPM đo được) → đổi góc máy mượt
   Chống rối mắt: mỗi không gian giữ tối thiểu 8 giây (drop: 4 giây); người dùng tự chọn không gian thì đạo diễn
   nhường quyền 45 giây. */

import { frame } from '../audio/analysis';
import { clamp, damp } from '../lib/format';
import { ticker } from '../lib/ticker';
import { usePlayer } from '../store/player';
import { useSettings } from '../store/settings';
import type { ModeId } from '../types';
import { engineRef } from './VisualizerCanvas';

const ENERGETIC: ModeId[] = ['voxel', 'storm', 'grid', 'crystal'];
const CALM: ModeId[] = ['ocean', 'galaxy'];
const MIN_DWELL = 8;
const MANUAL_PAUSE = 45;
const WARMUP = 6;

export type DirectorEvent = 'drop' | 'calm' | 'phrase';
export type Section = 'idle' | 'intro' | 'groove' | 'drop' | 'calm';

export interface DirectorState {
    /** đang thực sự điều khiển (bật + có âm thanh thật + đang phát + không bị người dùng tạm giành quyền) */
    active: boolean;
    section: Section;
    lastEvent: DirectorEvent | null;
    /** đồng hồ đạo diễn (giây, chỉ chạy khi đang nghe nhạc thật) */
    time: number;
    lastEventAt: number;
    /** thời điểm (performance.now) đạo diễn tự đổi không gian gần nhất — để giao diện không hiện tiêu đề lớn */
    autoChangeMs: number;
    pausedUntil: number;
    short: number;
    long: number;
    bassShort: number;
    bassLong: number;
    /** nhật ký sự kiện gần đây (để kiểm thử / hiển thị): thời điểm trong bài (giây), sự kiện, không gian mới */
    log: { at: number; ev: DirectorEvent; mode: ModeId | null }[];
}

export const director: DirectorState = {
    active: false,
    section: 'idle',
    lastEvent: null,
    time: 0,
    lastEventAt: -99,
    autoChangeMs: 0,
    pausedUntil: 0,
    short: 0,
    long: 0,
    bassShort: 0,
    bassLong: 0,
    log: []
};

/* ---------- bộ nhớ trong ---------- */
const MIN_SLOTS = 16; // 16 × 0,25 s = 4 s
const minRing = new Float32Array(MIN_SLOTS);
const bassRing = new Float32Array(MIN_SLOTS);
let minIdx = 0;
let minAcc = 0;
const beatTimes = new Float64Array(16);
let beatIdx = 0;
let lastBeatCount = 0;
let warm = 0;
let lowFor = 0;
let steadyFor = 0;
let phraseAt = 0;
let modeAt = -99;
let cutAt = -99;
let cycleE = 0;
let cycleC = 0;
let selfChange = false;
let lastMs = 0;
let curPos = 0;
let lastHit = 0;
/** thời điểm điều kiện drop bắt đầu đúng (chờ cú bass đầu tiên để cắt cảnh trúng nhịp), -1 = chưa */
let armedAt = -1;
let dropAt = -99;
let calmAt = -99;

function resetTrack() {
    warm = 0;
    lowFor = 0;
    steadyFor = 0;
    armedAt = -1;
    phraseAt = director.time;
    minRing.fill(director.short);
    bassRing.fill(director.bassShort);
    director.section = 'intro';
}

function ringMin(r: Float32Array) {
    let m = Infinity;
    for (let i = 0; i < MIN_SLOTS; i++) m = Math.min(m, r[i]);
    return m;
}

function beatsWithin(sec: number) {
    let n = 0;
    for (let i = 0; i < beatTimes.length; i++) if (beatTimes[i] > 0 && director.time - beatTimes[i] <= sec) n++;
    return n;
}

function setMode(id: ModeId) {
    const s = useSettings.getState();
    if (s.mode === id) return null;
    selfChange = true;
    director.autoChangeMs = performance.now();
    s.set({ mode: id });
    selfChange = false;
    modeAt = director.time;
    return id;
}

/** chọn lần lượt trong một nhóm, bỏ qua không gian đang hiện */
function nextIn(group: ModeId[], which: 'e' | 'c'): ModeId {
    const cur = useSettings.getState().mode;
    for (let k = 0; k < group.length; k++) {
        const i = which === 'e' ? cycleE++ : cycleC++;
        const id = group[i % group.length];
        if (id !== cur) return id;
    }
    return group[0];
}

function cut(jump: number, hard: boolean) {
    if (director.time - cutAt < (hard ? 3 : 5)) return;
    if (engineRef.current?.cameraCut(jump, hard)) cutAt = director.time;
}

function fire(ev: DirectorEvent) {
    const t = director.time;
    // drop là khoảnh khắc quan trọng nhất: chỉ cần chờ hết một lần morph (~2,6 s) thay vì 8 s
    const canChange = t - modeAt >= (ev === 'drop' ? 4 : MIN_DWELL);
    const cur = useSettings.getState().mode;
    let changed: ModeId | null = null;
    const side = Math.random() < 0.5 ? -1 : 1;
    if (ev === 'drop') {
        if (canChange) changed = setMode(nextIn(ENERGETIC, 'e'));
        cut(side * (1.7 + Math.random() * 0.9), true);
    } else if (ev === 'calm') {
        if (canChange && (!CALM.includes(cur) || t - modeAt > 30)) changed = setMode(nextIn(CALM, 'c'));
        cut(side * 0.9, false);
    } else {
        // đoạn mới trong lúc nhạc đều: đổi góc máy; lâu rồi mới đổi sang không gian cùng nhóm cho đỡ đơn điệu
        if (t - modeAt > 40) changed = setMode(nextIn(director.section === 'calm' ? CALM : ENERGETIC, director.section === 'calm' ? 'c' : 'e'));
        cut(side * (0.6 + Math.random() * 0.5), false);
    }
    director.lastEvent = ev;
    director.lastEventAt = t;
    lowFor = 0;
    steadyFor = 0;
    armedAt = -1;
    if (ev === 'drop') dropAt = t;
    if (ev === 'calm') calmAt = t;
    director.log.push({ at: +curPos.toFixed(1), ev, mode: changed });
    if (director.log.length > 40) director.log.shift();
}

function tick() {
    // đồng hồ thật (không dùng dt đã bị giới hạn của vòng vẽ): máy yếu vẽ chậm thì đạo diễn vẫn đúng nhịp bài
    const now = performance.now();
    const dt = lastMs ? Math.min(0.25, (now - lastMs) / 1000) : 1 / 60;
    lastMs = now;
    stepDirector(dt, usePlayer.getState().position);
}

/** Đưa đạo diễn về trạng thái đầu (dùng khi bật lại và trong công cụ đo) */
export function resetDirector() {
    director.pausedUntil = 0;
    director.log.length = 0;
    director.lastEvent = null;
    director.lastEventAt = -99;
    modeAt = director.time - MIN_DWELL;
    cutAt = -99;
    resetTrack();
}

/** Một bước của đạo diễn. `pos`: vị trí trong bài (giây), chỉ để ghi nhật ký. */
export function stepDirector(dt: number, pos: number) {
    curPos = pos;
    const s = useSettings.getState();
    const live = frame.live && frame.playing;
    director.active = s.autoDirector && live && director.time >= director.pausedUntil;
    if (!s.autoDirector || !live) return;
    director.time += dt;
    const t = director.time;
    warm += dt;

    // năng lượng chung và riêng dải trầm (kick + bass: thứ quyết định "drop" hay "lắng")
    const e = clamp(0.55 * frame.level + 0.45 * frame.bass);
    const b = clamp(frame.bass);
    // trong vài giây đầu bài, mặt bằng bám nhanh theo đoạn mở đầu → không nhầm phần intro là "drop"
    const kLong = damp(dt, warm < WARMUP ? 1.5 : 10);
    director.short += (e - director.short) * damp(dt, 0.9);
    director.long += (e - director.long) * kLong;
    director.bassShort += (b - director.bassShort) * damp(dt, 0.9);
    director.bassLong += (b - director.bassLong) * kLong;
    const { short, long, bassShort, bassLong } = director;

    // đáy năng lượng trong 4 giây vừa qua (mỗi ô 0,25 s)
    minAcc += dt;
    if (minAcc >= 0.25) {
        minAcc = 0;
        minRing[minIdx] = short;
        bassRing[minIdx] = bassShort;
        minIdx = (minIdx + 1) % MIN_SLOTS;
    }
    if (frame.beatCount !== lastBeatCount) {
        lastBeatCount = frame.beatCount;
        beatTimes[beatIdx] = t;
        beatIdx = (beatIdx + 1) % beatTimes.length;
    }
    const hit = frame.bassHitCount !== lastHit;
    lastHit = frame.bassHitCount;
    if (!director.active) return;

    // lắng: tổng năng lượng tụt rõ so với mặt bằng, hoặc tiếng trầm và nhịp trống gần như biến mất (đoạn nghỉ, piano, outro)
    const low = short < long * 0.7 || short < 0.06 || (bassShort < bassLong * 0.45 && beatsWithin(4) <= 2);
    // có trễ: một khoảnh khắc lệch không xoá sạch thời gian đã tích (nốt piano, tiếng trống lẻ)
    lowFor = low ? lowFor + dt : Math.max(0, lowFor - dt * 2);
    const steady = short > long * 0.75 && short < long * 1.3;
    steadyFor = steady ? steadyFor + dt : Math.max(0, steadyFor - dt * 2);
    // drop: năng lượng (hoặc riêng tiếng trầm) vọt lên so với 4 giây trước và vượt hẳn mặt bằng, kèm nhịp trống / bass dày
    const jump = Math.max(short - ringMin(minRing), (bassShort - ringMin(bassRing)) * 0.8);
    const above = short > long * 1.4 || bassShort > bassLong * 1.55;
    const punchy = beatsWithin(3) >= 2 || bassShort > 0.45;
    const dropReady = warm > WARMUP && director.section !== 'drop' && t - dropAt > 12 && jump > 0.18 && above && short > 0.22 && punchy;
    if (armedAt < 0) {
        if (dropReady) armedAt = t;
    } else if (short < long * 1.15 || t - armedAt > 3) {
        armedAt = -1; // chỉ là một cú dâng lên rồi hạ (fill trống, nốt piano mạnh), không phải drop
    }

    // drop phải DUY TRÌ ít nhất 0,6 s; cắt cảnh trúng cú bass kế tiếp (thường là phách mạnh của drop), không có thì sau 1,6 s
    if (armedAt >= 0 && t - armedAt >= 0.6 && short > long * 1.3 && (hit || t - armedAt > 1.6)) {
        director.section = 'drop';
        phraseAt = t;
        fire('drop');
    } else if (warm > WARMUP && director.section !== 'calm' && t - calmAt > 10 && lowFor > 2.5 && long > 0.08) {
        director.section = 'calm';
        phraseAt = t;
        fire('calm');
    } else {
        if (director.section === 'drop' && steadyFor > 8) director.section = 'groove';
        if (director.section === 'calm' && !low && steadyFor > 6) director.section = 'groove';
        if (director.section === 'intro' && warm > 10 && steadyFor > 4) director.section = 'groove';
        // một đoạn nhạc ≈ 32 nhịp
        const bpm = frame.bpm;
        const phrase = bpm ? clamp((32 * 60) / bpm, 12, 24) : 16;
        if (t - phraseAt >= phrase && director.section !== 'calm' && beatsWithin(4) >= 4) {
            phraseAt = t;
            fire('phrase');
        } else if (t - phraseAt >= phrase * 1.5) {
            phraseAt = t; // không đủ nhịp: chờ đoạn sau
        }
    }
}

let started = false;
export function startDirector() {
    if (started) return;
    started = true;
    ticker.add(tick, -80);
    // người dùng tự chọn không gian → nhường quyền một lúc
    useSettings.subscribe((s, prev) => {
        if (s.mode !== prev.mode && !selfChange && s.autoDirector) director.pausedUntil = director.time + MANUAL_PAUSE;
        if (s.autoDirector && !prev.autoDirector) resetDirector();
    });
    usePlayer.subscribe((p, prev) => {
        if (p.currentId !== prev.currentId) resetTrack();
    });
}
