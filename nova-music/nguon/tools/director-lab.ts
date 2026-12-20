/* NOVA · Director Lab — kiểm tra đạo diễn tự động (tự đổi không gian theo nhạc).
   Mở: npm run dev → http://localhost:5173/tools/director-lab.html?track=edm
   (cần python3 scripts/make-test-tracks.py trước; hoặc chọn một file nhạc bất kỳ) */

import { audioEngine } from '../src/audio/AudioEngine';
import { frame, setAnalysisClock, setAnalysisState, setSensitivity, updateAnalysis } from '../src/audio/analysis';
import { useSettings } from '../src/store/settings';
import { director, resetDirector, stepDirector } from '../src/visualizer/director';

const FPS = 60;
const DT = 1 / FPS;
const params = new URLSearchParams(location.search);
const track = params.get('track') ?? params.get('src') ?? 'edm';
const trackSel = document.getElementById('track') as HTMLSelectElement;
const fileInput = document.getElementById('file') as HTMLInputElement;
const statusEl = document.getElementById('status')!;
const out = document.getElementById('out')!;
if (!params.get('src')) trackSel.value = track;

type Result = { done: boolean; error?: string; duration?: number; events?: typeof director.log; series?: { t: number; e: number; long: number; bass: number; section: string }[]; beats?: number };
const lab: Result = { done: false };
(window as unknown as { __dlab: Result }).__dlab = lab;

document.getElementById('run')!.addEventListener('click', () => {
    if (fileInput.files?.[0]) void run(fileInput.files[0]);
    else location.search = `?track=${trackSel.value}`;
});

async function run(file?: File) {
    const data = file
        ? await file.arrayBuffer()
        : await fetch(params.get('src') ?? `./audio/${track}.wav`).then((r) => {
              if (!r.ok) throw new Error('Không tải được bản nhạc — hãy chạy: python3 scripts/make-test-tracks.py');
              return r.arrayBuffer();
          });
    const SR = 44100;
    const buffer = await new OfflineAudioContext(1, 1, SR).decodeAudioData(data);
    const ctx = new OfflineAudioContext(1, buffer.length, SR);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    an.smoothingTimeConstant = 0.45;
    an.minDecibels = -90;
    an.maxDecibels = -16;
    src.connect(an);
    an.connect(ctx.destination);
    audioEngine.ctx = ctx as unknown as AudioContext;
    audioEngine.analyser = an;

    let simMs = 0;
    setAnalysisClock(() => simMs);
    setSensitivity(useSettings.getState().beatSensitivity);
    setAnalysisState('live', true);
    // bật đạo diễn trong lúc đo rồi trả lại cài đặt cũ
    const before = { autoDirector: useSettings.getState().autoDirector, mode: useSettings.getState().mode };
    useSettings.getState().set({ autoDirector: true, mode: 'galaxy' });
    resetDirector();

    const series: NonNullable<Result['series']> = [];
    const frames = Math.floor(buffer.duration * FPS) - 1;
    for (let i = 1; i <= frames; i++) {
        ctx.suspend(i / FPS).then(() => {
            simMs = (i / FPS) * 1000;
            updateAnalysis(DT);
            stepDirector(DT, i / FPS);
            if (i % 15 === 0) series.push({ t: i / FPS, e: director.short, long: director.long, bass: director.bassShort, section: director.section });
            ctx.resume();
        });
    }
    statusEl.textContent = `Đang dựng (${buffer.duration.toFixed(1)} s)…`;
    src.start(0);
    await ctx.startRendering();
    useSettings.getState().set(before);

    lab.duration = buffer.duration;
    lab.events = [...director.log];
    lab.series = series;
    lab.beats = frame.beatCount;
    lab.done = true;
    statusEl.textContent = `Xong: ${frame.beatCount} beat, ${director.log.length} sự kiện.`;
    const name: Record<string, string> = { drop: 'DROP — không gian mạnh + cắt cảnh', calm: 'LẮNG — không gian êm', phrase: 'ĐOẠN MỚI — đổi góc máy' };
    out.innerHTML =
        '<table><thead><tr><th>Giây</th><th>Sự kiện</th><th>Không gian</th></tr></thead><tbody>' +
        director.log.map((e) => `<tr><td>${e.at.toFixed(1)}</td><td>${name[e.ev]}</td><td>${e.mode ?? '—'}</td></tr>`).join('') +
        '</tbody></table>';
}

if (params.get('track') || params.get('src')) {
    run().catch((err) => {
        lab.error = String(err);
        lab.done = true;
        statusEl.textContent = String(err);
    });
}
