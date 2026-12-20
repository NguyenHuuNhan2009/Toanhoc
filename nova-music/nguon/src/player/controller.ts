/* Bộ điều khiển phát nhạc: một nơi duy nhất quyết định bài nào đang phát,
   chuyển qua lại giữa file trên máy / YouTube / Spotify, xử lý lỗi và chuyển bài liên tục.
   Mỗi lần nạp bài có một "token": mọi sự kiện của lần nạp cũ đều bị bỏ qua. */

import { audioEngine } from '../audio/AudioEngine';
import { notifyDiscontinuity, setAnalysisState } from '../audio/analysis';
import { checkAudioFile, probeDuration } from '../lib/fileCheck';
import { naturalCompare, uid } from '../lib/format';
import { idb } from '../lib/idb';
import { guessFromFileName, readTags, shrinkCover } from '../lib/metadata';
import { fetchSpotifyInfo, parseSpotifyUrl, SPOTIFY_TYPE_LABEL } from '../lib/spotify';
import { ticker } from '../lib/ticker';
import { fetchYouTubeInfo, parseYouTubeUrl, youtubeThumb } from '../lib/youtube';
import {
    currentTrack,
    loadSavedPlaylist,
    patchRuntime,
    patchTrack,
    savePlaylistNow,
    savePlaylistSoon,
    setPlayer,
    usePlayer
} from '../store/player';
import { useSettings } from '../store/settings';
import { toast } from '../store/toasts';
import type { SourceKind, Track } from '../types';
import { fileCache, LocalAdapter, NeedFileError, SpotifyAdapter, YouTubeAdapter, type Adapter, type AdapterEvents } from './adapters';

export const DEMO_URL = 'demo/nova-demo.mp3';
export const DEMO_COVER = 'demo/nova-demo-cover.jpg';

class PlayerController {
    private token = 0;
    private active: Adapter | null = null;
    private loadedId: string | null = null;
    private history: string[] = [];
    private errorsInRow = 0;
    private adapters: Record<SourceKind, Adapter>;
    private restoredAt = 0;
    private storageWarned = false;

    constructor() {
        const ok = (t: number) => t === this.token;
        const ev: AdapterEvents = {
            playing: (t) => {
                if (!ok(t)) return;
                this.errorsInRow = 0;
                setPlayer({ status: 'playing', loadingText: null, buffering: false });
            },
            paused: (t) => {
                if (!ok(t)) return;
                const s = usePlayer.getState().status;
                if (s === 'playing' || s === 'loading') setPlayer({ status: 'paused', loadingText: null });
            },
            ended: (t) => ok(t) && this.next(true),
            error: (t, msg) => {
                if (!ok(t)) return;
                const tr = currentTrack();
                if (tr) this.fail(tr, msg, true);
            },
            blocked: (t) => {
                if (!ok(t)) return;
                setPlayer({ status: 'paused', loadingText: null });
                toast.info('Nhấn Phát để bắt đầu', 'Trình duyệt chặn tự phát âm thanh khi chưa có thao tác của bạn.');
            },
            duration: (t, sec) => {
                if (!ok(t) || !(sec > 0)) return;
                if (Math.abs(usePlayer.getState().duration - sec) > 0.25) setPlayer({ duration: sec });
                const tr = currentTrack();
                if (tr && (!tr.duration || Math.abs(tr.duration - sec) > 1)) {
                    patchTrack(tr.id, { duration: sec });
                    savePlaylistSoon();
                }
            },
            buffering: (t, on) => ok(t) && usePlayer.getState().buffering !== on && setPlayer({ buffering: on }),
            nearEnd: (t) => {
                // crossfade: bắt đầu bài kế tiếp khi bài này còn vài giây (chỉ file → file)
                if (!ok(t) || useSettings.getState().repeat === 'one') return;
                const id = this.pickNext(true);
                const s = usePlayer.getState();
                const tr = id ? s.tracks.find((x) => x.id === id) : null;
                if (tr && tr.kind === 'file' && id !== s.currentId) void this.playTrack(tr.id, { auto: true });
            },
            meta: (t, meta) => {
                if (!ok(t)) return;
                const tr = currentTrack();
                if (!tr) return;
                const patch: Partial<Track> = {};
                if (meta.title && meta.title !== tr.title) patch.title = meta.title;
                if (meta.artist && meta.artist !== tr.artist) patch.artist = meta.artist;
                if (Object.keys(patch).length) {
                    patchTrack(tr.id, patch);
                    savePlaylistSoon();
                }
            }
        };
        this.adapters = {
            file: new LocalAdapter(ev),
            youtube: new YouTubeAdapter(ev),
            spotify: new SpotifyAdapter(ev)
        };

        // âm lượng: áp dụng ngay khi cài đặt đổi
        const applyVolume = () => {
            const { volume, muted } = useSettings.getState();
            audioEngine.setVolume(volume, muted);
            this.active?.setVolume(volume, muted);
        };
        applyVolume();
        useSettings.subscribe((s, p) => (s.volume !== p.volume || s.muted !== p.muted) && applyVolume());
        // EQ & crossfade
        const applyAudio = () => {
            const { eqOn, eqGains, crossfade } = useSettings.getState();
            audioEngine.setEq(eqOn, eqGains);
            (this.adapters.file as LocalAdapter).crossfade = crossfade;
        };
        applyAudio();
        useSettings.subscribe((s, p) => (s.eqOn !== p.eqOn || s.eqGains !== p.eqGains || s.crossfade !== p.crossfade) && applyAudio());

        // nguồn phân tích cho visualizer
        usePlayer.subscribe((s, p) => {
            if (s.status !== p.status || s.currentId !== p.currentId || s.micOn !== p.micOn) this.syncAnalysis();
        });
        audioEngine.onMicChange = (on) => setPlayer({ micOn: on });

        // vị trí phát: cập nhật store ~4 lần/giây (thanh tiến trình tự nội suy mượt hơn)
        let acc = 0;
        ticker.add((dt) => {
            acc += dt;
            if (acc < 0.25 || !this.active) return;
            acc = 0;
            const pos = this.active.position();
            const st = usePlayer.getState();
            if (st.status === 'playing' && Math.abs(st.position - pos) > 0.2) setPlayer({ position: pos });
        }, 50);

        setInterval(() => usePlayer.getState().status === 'playing' && savePlaylistNow(), 5000);
        window.addEventListener('pagehide', savePlaylistNow);
        this.setupMediaSession();
    }

    /* ---------------- trạng thái chung ---------------- */

    get activeAdapter() {
        return this.active;
    }

    position() {
        const s = usePlayer.getState();
        return this.active && this.loadedId === s.currentId ? this.active.position() : s.position;
    }

    private syncAnalysis() {
        const s = usePlayer.getState();
        const tr = currentTrack(s);
        const playing = s.status === 'playing';
        let src: 'live' | 'mic' | 'ambient' | 'idle' = 'idle';
        if (s.micOn) src = 'mic';
        else if (tr?.kind === 'file' && playing) src = 'live';
        else if (tr && tr.kind !== 'file' && (playing || s.status === 'loading')) src = 'ambient';
        setAnalysisState(src, playing || (s.micOn && !!tr));
        this.updateMediaSession();
        document.title = (playing && tr ? '▶ ' + tr.title + ' · ' : '') + 'NOVA MUSIC';
    }

    private fail(track: Track, message: string, autoSkip: boolean) {
        patchRuntime(track.id, { broken: message });
        setPlayer({ status: 'error', loadingText: null, buffering: false });
        this.errorsInRow++;
        toast.error(`Không phát được “${track.title}”`, message);
        const tracks = usePlayer.getState().tracks;
        if (autoSkip && tracks.length > 1 && this.errorsInRow < tracks.length) {
            const t = this.token;
            setTimeout(() => t === this.token && this.next(true), 1800);
        }
    }

    /* ---------------- phát ---------------- */

    async playTrack(id: string, opts: { autoplay?: boolean; startAt?: number; auto?: boolean } = {}) {
        const autoplay = opts.autoplay ?? true;
        const s = usePlayer.getState();
        const track = s.tracks.find((t) => t.id === id);
        if (!track) return;
        const token = ++this.token;
        // chuyển bài mượt giữa hai file: hết bài → crossfade đủ thời gian; bấm chuyển → nhỏ dần thật nhanh (không "bụp")
        const xf = useSettings.getState().crossfade;
        const fromFile = this.active?.kind === 'file' && s.status === 'playing' && track.kind === 'file' && autoplay;
        const fadeOut = fromFile ? (opts.auto && xf > 0 ? xf : 0.35) : 0;
        const fadeIn = fromFile ? (opts.auto && xf > 0 ? xf : 0.06) : 0;
        // đổi bài: phổ nhảy đột ngột không phải beat → không bắn sóng năng lượng giả
        notifyDiscontinuity();

        // tạo AudioContext ngay trong thao tác của người dùng
        if (autoplay) audioEngine.ensureContext();
        if (track.kind === 'file' && s.micOn) {
            audioEngine.disableMic();
            toast.info('Đã tắt micro', 'Visualizer phân tích trực tiếp từ file nhạc.');
        }

        const adapter = this.adapters[track.kind];
        if (this.active && this.active !== adapter) this.active.unload();
        this.active = adapter;
        this.loadedId = id;
        if (s.currentId !== id) this.history.push(s.currentId ?? '');
        if (this.history.length > 200) this.history.shift();

        patchRuntime(id, { broken: undefined });
        setPlayer({
            currentId: id,
            status: 'loading',
            position: opts.startAt ?? 0,
            duration: track.duration ?? 0,
            buffering: false,
            loadingText:
                track.kind === 'youtube' ? 'Đang kết nối YouTube…' : track.kind === 'spotify' ? 'Đang kết nối Spotify…' : 'Đang tải bài hát…'
        });
        const { volume, muted } = useSettings.getState();
        adapter.setVolume(volume, muted);
        savePlaylistSoon();

        try {
            await adapter.load(track, { autoplay, startAt: opts.startAt, token, fadeOut, fadeIn });
            if (token !== this.token) return;
            adapter.setVolume(volume, muted);
            if (!autoplay && usePlayer.getState().status === 'loading') setPlayer({ status: 'paused', loadingText: null });
        } catch (err) {
            if (token !== this.token) return;
            if (err instanceof NeedFileError) {
                patchRuntime(id, { available: false });
                setPlayer({ status: 'error', loadingText: null });
                toast.warn(`Cần chọn lại file “${track.fileName ?? track.title}”`, 'File không còn trong bộ nhớ trình duyệt. Thêm lại đúng file đó để phát tiếp.');
                return;
            }
            this.fail(track, (err as Error)?.message || 'Lỗi không xác định.', autoplay);
        }
    }

    async toggle() {
        const s = usePlayer.getState();
        if (s.status === 'playing') return this.pause();
        if (!s.currentId) {
            if (s.tracks.length) await this.playTrack(s.tracks[0].id);
            return;
        }
        if (s.status === 'loading') return;
        if (s.status === 'error' || this.loadedId !== s.currentId || !this.active) {
            const startAt = this.loadedId !== s.currentId ? this.restoredAt || s.position : 0;
            this.restoredAt = 0;
            return this.playTrack(s.currentId, { startAt });
        }
        audioEngine.ensureContext();
        setPlayer({ status: 'loading', loadingText: null });
        await this.active.play();
        // nếu nguồn không phản hồi (Spotify trên iOS cần chạm vào khung nhúng)
        const t = this.token;
        setTimeout(() => {
            if (t === this.token && usePlayer.getState().status === 'loading') {
                setPlayer({ status: 'paused' });
                if (this.active?.kind === 'spotify') toast.info('Chạm nút phát trong khung Spotify', 'Trình duyệt này cần bạn bấm trực tiếp vào trình phát Spotify.');
            }
        }, 6000);
    }

    play() {
        if (usePlayer.getState().status !== 'playing') void this.toggle();
    }

    pause() {
        this.active?.pause();
        const st = usePlayer.getState().status;
        if (st === 'playing' || st === 'loading') setPlayer({ status: 'paused', position: this.position() });
    }

    seek(sec: number) {
        const s = usePlayer.getState();
        if (!s.currentId) return;
        if (this.loadedId !== s.currentId) {
            this.restoredAt = sec;
            setPlayer({ position: sec });
            return;
        }
        notifyDiscontinuity();
        this.active?.seek(sec);
        setPlayer({ position: sec });
        this.syncPositionState();
    }

    seekBy(delta: number) {
        const s = usePlayer.getState();
        const d = this.active?.duration() || s.duration;
        this.seek(Math.max(0, Math.min(d || Infinity, this.position() + delta)));
    }

    next(auto = false) {
        const s = usePlayer.getState();
        const { repeat } = useSettings.getState();
        if (!s.tracks.length) return;
        if (!auto && this.active?.next?.()) return;
        if (auto && repeat === 'one' && s.currentId) {
            if (this.active?.kind === 'youtube' || this.active?.kind === 'spotify' || this.active?.kind === 'file') {
                this.seek(0);
                void this.active.play();
                return;
            }
        }
        const nextId = this.pickNext(auto);
        if (!nextId) {
            // hết danh sách
            this.pause();
            this.seek(0);
            setPlayer({ status: 'paused', position: 0 });
            if (auto) toast.info('Đã phát hết danh sách', 'Bật lặp lại để nghe liên tục.');
            return;
        }
        void this.playTrack(nextId, { auto });
    }

    /** bài kế tiếp theo thứ tự / trộn bài / lặp lại (không đổi trạng thái gì) */
    private pickNext(auto: boolean): string | null {
        const s = usePlayer.getState();
        const { shuffle, repeat } = useSettings.getState();
        const playable = (t: Track) => !s.runtime[t.id]?.broken && s.runtime[t.id]?.available !== false;
        const idx = s.tracks.findIndex((t) => t.id === s.currentId);
        let nextId: string | null = null;

        if (shuffle && s.tracks.length > 1) {
            const recent = new Set(this.history.slice(-Math.floor(s.tracks.length / 2)));
            let pool = s.tracks.filter((t) => t.id !== s.currentId && playable(t) && !recent.has(t.id));
            if (!pool.length) pool = s.tracks.filter((t) => t.id !== s.currentId && playable(t));
            if (pool.length) nextId = pool[Math.floor(Math.random() * pool.length)].id;
        } else {
            for (let step = 1; step <= s.tracks.length; step++) {
                const j = idx + step;
                if (j >= s.tracks.length && auto && repeat === 'off') break;
                const t = s.tracks[j % s.tracks.length];
                if (t.id === s.currentId && step < s.tracks.length) continue;
                if (!auto || playable(t)) {
                    nextId = t.id;
                    break;
                }
            }
        }
        return nextId;
    }

    prev() {
        const s = usePlayer.getState();
        if (!s.tracks.length) return;
        if (this.position() > 3 && s.status !== 'error') {
            this.seek(0);
            return;
        }
        if (this.active?.prev?.()) return;
        const { shuffle } = useSettings.getState();
        if (shuffle) {
            while (this.history.length) {
                const id = this.history.pop()!;
                if (id && id !== s.currentId && s.tracks.some((t) => t.id === id)) {
                    void this.playTrack(id).then(() => this.history.pop()); // không đẩy lại bài vừa rời vào lịch sử
                    return;
                }
            }
        }
        const idx = s.tracks.findIndex((t) => t.id === s.currentId);
        const j = idx <= 0 ? s.tracks.length - 1 : idx - 1;
        void this.playTrack(s.tracks[j].id);
    }

    /* ---------------- micro ---------------- */

    async toggleMic() {
        if (audioEngine.micActive) {
            audioEngine.disableMic();
            setPlayer({ micOn: false });
            return;
        }
        try {
            await audioEngine.enableMic();
            setPlayer({ micOn: true });
            toast.success('Micro đã bật', 'Visualizer đang nghe âm thanh quanh bạn. Âm thanh micro không được ghi lại hay gửi đi.');
        } catch (err) {
            const name = (err as DOMException)?.name;
            toast.error(
                'Không bật được micro',
                name === 'NotAllowedError' ? 'Bạn chưa cho phép trang dùng micro.' : name === 'NotFoundError' ? 'Không tìm thấy micro trên thiết bị.' : (err as Error).message
            );
        }
    }

    /* ---------------- thêm nhạc ---------------- */

    private append(track: Track, runtime: Record<string, unknown> = {}) {
        usePlayer.setState((s) => ({ tracks: [...s.tracks, track], runtime: { ...s.runtime, [track.id]: { available: true, ...runtime } } }));
        savePlaylistSoon();
    }

    async addFiles(list: FileList | File[], opts: { play?: boolean } = {}) {
        const files = Array.from(list).sort((a, b) => naturalCompare(a.name, b.name));
        if (!files.length) return;
        audioEngine.ensureContext();
        const shouldPlay = opts.play ?? true;
        let started = !shouldPlay || usePlayer.getState().status === 'playing';
        const rejected: string[] = [];
        let added = 0;
        let relinked = 0;
        let dup = 0;
        setPlayer({ importing: { done: 0, total: files.length } });

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            setPlayer({ importing: { done: i, total: files.length } });
            const check = await checkAudioFile(file);
            if (!check.ok) {
                rejected.push(`${file.name}: ${check.reason}`);
                continue;
            }
            const st = usePlayer.getState();
            const same = st.tracks.find((t) => t.kind === 'file' && t.fileName === file.name && t.fileSize === file.size);
            if (same) {
                if (st.runtime[same.id]?.available === false || !fileCache.has(same.id)) {
                    fileCache.set(same.id, file);
                    patchRuntime(same.id, { available: true, broken: undefined });
                    this.persistFile(same.id, file, null);
                    relinked++;
                } else dup++;
                continue;
            }

            const tags = await readTags(file);
            const cover = tags.picture ? await shrinkCover(tags.picture) : null;
            const guess = guessFromFileName(file.name);
            const duration = await probeDuration(file);
            const track: Track = {
                id: uid(),
                kind: 'file',
                title: tags.title || guess.title,
                artist: tags.artist || guess.artist || 'Không rõ nghệ sĩ',
                album: tags.album,
                duration,
                addedAt: Date.now(),
                fileName: file.name,
                fileSize: file.size,
                lastModified: file.lastModified,
                mime: check.mime,
                format: check.format,
                hasCover: !!cover
            };
            fileCache.set(track.id, file);
            this.append(track, { coverUrl: cover ? URL.createObjectURL(cover) : undefined });
            this.persistFile(track.id, file, cover);
            added++;
            if (!started) {
                started = true;
                void this.playTrack(track.id);
            }
        }
        setPlayer({ importing: null });

        if (added) toast.success(added === 1 ? 'Đã thêm 1 bài hát' : `Đã thêm ${added} bài hát`, 'Nhạc phát trực tiếp trên trình duyệt, không tải lên máy chủ.');
        if (relinked) toast.success(`Đã nối lại ${relinked} file`, 'Các bài này đã phát được trở lại.');
        if (dup) toast.info(dup === 1 ? '1 bài đã có trong danh sách' : `${dup} bài đã có trong danh sách`);
        if (rejected.length) {
            toast.error(
                rejected.length === 1 ? 'Bỏ qua 1 file không hợp lệ' : `Bỏ qua ${rejected.length} file không hợp lệ`,
                rejected.slice(0, 3).join(' · ') + (rejected.length > 3 ? ' …' : '')
            );
        }
        if (relinked && !started) {
            const cur = currentTrack();
            if (cur && usePlayer.getState().status === 'error') void this.playTrack(cur.id);
        }
    }

    private persistFile(id: string, blob: Blob, cover: Blob | null) {
        if (!useSettings.getState().rememberFiles) return;
        idb.put(id, { blob, cover: cover ?? undefined }).catch(() => {
            if (this.storageWarned) return;
            this.storageWarned = true;
            toast.warn('Không lưu được file vào bộ nhớ trình duyệt', 'Danh sách vẫn phát bình thường trong phiên này; sau khi tải lại trang cần chọn lại file.');
        });
    }

    addDemo() {
        const existing = usePlayer.getState().tracks.find((t) => t.demoUrl);
        if (existing) return this.playTrack(existing.id);
        const track: Track = {
            id: uid(),
            kind: 'file',
            title: 'Neon Horizon',
            artist: 'NOVA Lab · bản nhạc thử',
            album: 'NOVA Music Demo',
            duration: undefined,
            addedAt: Date.now(),
            demoUrl: DEMO_URL,
            thumb: DEMO_COVER,
            format: 'MP3'
        };
        this.append(track);
        return this.playTrack(track.id);
    }

    addYouTube(input: string, play = true): { ok: boolean; error?: string } {
        const r = parseYouTubeUrl(input);
        if (!r.ok) return { ok: false, error: r.error };
        const s = usePlayer.getState();
        const existing = s.tracks.find((t) => t.kind === 'youtube' && (r.kind === 'video' ? t.ytId === r.id : !t.ytId && t.ytList === r.list));
        if (existing) {
            if (play) void this.playTrack(existing.id);
            toast.info('Video đã có trong danh sách', play ? 'Đang phát lại.' : undefined);
            return { ok: true };
        }
        const track: Track = {
            id: uid(),
            kind: 'youtube',
            title: r.kind === 'video' ? 'Video YouTube' : 'Danh sách phát YouTube',
            artist: 'YouTube',
            addedAt: Date.now(),
            url: r.url,
            ytId: r.kind === 'video' ? r.id : undefined,
            ytList: r.kind === 'playlist' ? r.list : undefined,
            ytStart: r.kind === 'video' ? r.start : undefined,
            thumb: r.kind === 'video' ? youtubeThumb(r.id) : undefined
        };
        this.append(track);
        if (play) void this.playTrack(track.id);
        else toast.success('Đã thêm video YouTube vào danh sách');
        fetchYouTubeInfo(r.url).then((info) => {
            if (!info?.title) return;
            const cur = usePlayer.getState().tracks.find((t) => t.id === track.id);
            if (cur && (cur.title === track.title || cur.artist === 'YouTube')) {
                patchTrack(track.id, { title: info.title, artist: info.author || cur.artist });
                savePlaylistSoon();
            }
        });
        return { ok: true };
    }

    addSpotify(input: string, play = true): { ok: boolean; error?: string } {
        const r = parseSpotifyUrl(input);
        if (!r.ok) return { ok: false, error: r.error };
        const s = usePlayer.getState();
        const existing = s.tracks.find((t) => t.kind === 'spotify' && t.spId === r.id);
        if (existing) {
            if (play) void this.playTrack(existing.id);
            toast.info('Mục Spotify đã có trong danh sách');
            return { ok: true };
        }
        const label = SPOTIFY_TYPE_LABEL[r.type];
        const track: Track = {
            id: uid(),
            kind: 'spotify',
            title: 'Spotify · ' + label,
            artist: 'Spotify · ' + label,
            addedAt: Date.now(),
            url: r.url,
            spType: r.type,
            spId: r.id
        };
        this.append(track);
        if (play) void this.playTrack(track.id);
        else toast.success('Đã thêm vào danh sách', 'Spotify · ' + label);
        fetchSpotifyInfo(r.url).then((info) => {
            if (!info) return;
            patchTrack(track.id, { title: info.title || track.title, thumb: info.thumb });
            savePlaylistSoon();
        });
        return { ok: true };
    }

    /* ---------------- quản lý danh sách ---------------- */

    remove(id: string) {
        const s = usePlayer.getState();
        if (s.currentId === id) {
            this.token++;
            this.active?.unload();
            this.active = null;
            this.loadedId = null;
            setPlayer({ currentId: null, status: 'idle', position: 0, duration: 0, loadingText: null });
        }
        const url = s.runtime[id]?.coverUrl;
        if (url) URL.revokeObjectURL(url);
        fileCache.delete(id);
        idb.remove(id).catch(() => undefined);
        usePlayer.setState((st) => {
            const runtime = { ...st.runtime };
            delete runtime[id];
            return { tracks: st.tracks.filter((t) => t.id !== id), runtime };
        });
        this.history = this.history.filter((h) => h !== id);
        savePlaylistSoon();
    }

    clear() {
        this.token++;
        this.active?.unload();
        this.active = null;
        this.loadedId = null;
        const s = usePlayer.getState();
        Object.values(s.runtime).forEach((r) => r.coverUrl && URL.revokeObjectURL(r.coverUrl));
        fileCache.clear();
        idb.clear().catch(() => undefined);
        this.history = [];
        setPlayer({ tracks: [], runtime: {}, currentId: null, status: 'idle', position: 0, duration: 0, loadingText: null });
        savePlaylistNow();
    }

    reorder(ids: string[]) {
        usePlayer.setState((s) => {
            const map = new Map(s.tracks.map((t) => [t.id, t]));
            const tracks = ids.map((id) => map.get(id)).filter((t): t is Track => !!t);
            return tracks.length === s.tracks.length ? { tracks } : {};
        });
        savePlaylistSoon();
    }

    async forgetStoredFiles() {
        await idb.clear().catch(() => undefined);
    }

    /* ---------------- khôi phục khi mở lại trang ---------------- */

    async restore() {
        const saved = loadSavedPlaylist();
        const runtime: Record<string, { available: boolean }> = {};
        for (const t of saved.tracks) runtime[t.id] = { available: t.kind !== 'file' || !!t.demoUrl };
        setPlayer({
            tracks: saved.tracks,
            runtime,
            currentId: saved.currentId,
            position: saved.position,
            duration: saved.tracks.find((t) => t.id === saved.currentId)?.duration ?? 0,
            status: 'idle'
        });
        this.restoredAt = saved.position;

        let keys: string[] = [];
        try {
            keys = await idb.keys();
        } catch {
            /* không có IndexedDB */
        }
        const keySet = new Set(keys);
        const rt: Record<string, { available: boolean; coverUrl?: string }> = {};
        for (const t of saved.tracks) rt[t.id] = { available: t.kind !== 'file' || !!t.demoUrl || keySet.has(t.id) };
        usePlayer.setState({ runtime: rt, restoring: false, status: saved.currentId ? 'paused' : 'idle' });

        // ảnh bìa: nạp dần, không chặn giao diện
        for (const t of saved.tracks) {
            if (!t.hasCover || !keySet.has(t.id)) continue;
            try {
                const rec = await idb.get(t.id);
                if (rec?.cover) patchRuntime(t.id, { coverUrl: URL.createObjectURL(rec.cover) });
            } catch {
                /* bỏ qua */
            }
        }
        // dọn bản ghi mồ côi
        const ids = new Set(saved.tracks.map((t) => t.id));
        keys.filter((k) => !ids.has(k)).forEach((k) => idb.remove(k).catch(() => undefined));
    }

    /* ---------------- Media Session (điều khiển trên màn hình khoá) ---------------- */

    private setupMediaSession() {
        const ms = navigator.mediaSession;
        if (!ms) return;
        const set = (a: MediaSessionAction, fn: MediaSessionActionHandler) => {
            try {
                ms.setActionHandler(a, fn);
            } catch {
                /* không hỗ trợ */
            }
        };
        set('play', () => this.play());
        set('pause', () => this.pause());
        set('stop', () => this.pause());
        set('nexttrack', () => this.next());
        set('previoustrack', () => this.prev());
        set('seekto', (d) => d.seekTime != null && this.seek(d.seekTime));
        set('seekbackward', (d) => this.seekBy(-(d.seekOffset || 10)));
        set('seekforward', (d) => this.seekBy(d.seekOffset || 10));
        // tên bài / ảnh bìa đổi sau khi nạp (YouTube, Spotify, dò bài) → cập nhật màn hình khoá
        usePlayer.subscribe((st, p) => (st.tracks !== p.tracks || st.runtime !== p.runtime || st.duration !== p.duration) && this.updateMediaSession());
    }

    private msKey = '';

    /** Thông tin bài đang phát trên màn hình khoá, thanh thông báo, phím media của bàn phím, đồng hồ thông minh… */
    private updateMediaSession() {
        const ms = navigator.mediaSession;
        if (!ms || typeof MediaMetadata === 'undefined') return;
        const s = usePlayer.getState();
        const tr = currentTrack(s);
        if (!tr) {
            ms.metadata = null;
            ms.playbackState = 'none';
            this.msKey = '';
            return;
        }
        const cover = s.runtime[tr.id]?.coverUrl ?? (tr.thumb ? new URL(tr.thumb, document.baseURI).href : null);
        const key = [tr.id, tr.title, tr.artist, tr.album, cover].join('|');
        if (key !== this.msKey) {
            this.msKey = key;
            const icon = (size: number) => ({ src: new URL(`icons/icon-${size}.png`, document.baseURI).href, sizes: `${size}x${size}`, type: 'image/png' });
            ms.metadata = new MediaMetadata({
                title: tr.title,
                artist: tr.artist,
                album: tr.album ?? 'NOVA MUSIC',
                // không có ảnh bìa → biểu tượng NOVA
                artwork: cover ? [{ src: cover, sizes: '512x512' }] : [icon(192), icon(512)]
            });
        }
        ms.playbackState = s.status === 'playing' ? 'playing' : s.status === 'paused' || s.status === 'loading' ? 'paused' : 'none';
        this.syncPositionState();
    }

    /** thanh tua trên màn hình khoá */
    private syncPositionState() {
        const ms = navigator.mediaSession;
        if (!ms?.setPositionState) return;
        const s = usePlayer.getState();
        const duration = this.active?.duration() || s.duration;
        try {
            if (duration > 0 && Number.isFinite(duration)) {
                ms.setPositionState({ duration, position: Math.min(duration, Math.max(0, this.position())), playbackRate: 1 });
            } else ms.setPositionState();
        } catch {
            /* trình duyệt không hỗ trợ */
        }
    }
}

export const player = new PlayerController();
