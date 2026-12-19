import { AnimatePresence, motion } from 'framer-motion';
import { Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { parseSpotifyUrl } from '../lib/spotify';
import { parseYouTubeUrl } from '../lib/youtube';
import { player } from '../player/controller';
import { toast } from '../store/toasts';

/** Nhận một link bất kỳ: tự nhận biết YouTube / Spotify. Trả về true nếu đã xử lý */
export function addLink(text: string, opts: { silent?: boolean } = {}): boolean {
    const value = text.trim();
    if (!value) return false;
    // chỉ coi là link khi có tên miền rõ ràng (tránh nhận nhầm một chữ bất kỳ thành mã video)
    if (/youtu\.?be|youtube/i.test(value) && (parseYouTubeUrl(value).ok || /^\S+$/.test(value))) {
        const r = player.addYouTube(value);
        if (!r.ok && r.error) toast.error('Link YouTube không hợp lệ', r.error);
        return true;
    }
    if (/spotify/i.test(value) && (parseSpotifyUrl(value).ok || /^\S+$/.test(value))) {
        const r = player.addSpotify(value);
        if (!r.ok && r.error) toast.error('Link Spotify không hợp lệ', r.error);
        return true;
    }
    if (!opts.silent && /^https?:\/\//i.test(value)) {
        toast.warn('Chưa hỗ trợ link này', 'NOVA nhận file nhạc trên máy, link YouTube (youtube.com, youtu.be) và link Spotify (open.spotify.com).');
        return true;
    }
    return false;
}

const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).some((t) => t === 'Files' || t === 'text/uri-list' || t === 'text/plain');

/** Kéo thả file nhạc hoặc link lên bất cứ đâu trong cửa sổ */
export function DropOverlay() {
    const [active, setActive] = useState(false);

    useEffect(() => {
        let depth = 0;
        const enter = (e: DragEvent) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            depth++;
            setActive(true);
        };
        const over = (e: DragEvent) => {
            if (!hasFiles(e)) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        };
        const leave = (e: DragEvent) => {
            if (!hasFiles(e)) return;
            depth = Math.max(0, depth - 1);
            if (depth === 0) setActive(false);
        };
        const drop = (e: DragEvent) => {
            if (!e.dataTransfer) return;
            e.preventDefault();
            depth = 0;
            setActive(false);
            const files = Array.from(e.dataTransfer.files);
            if (files.length) {
                player.addFiles(files);
                return;
            }
            const text = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
            if (text) addLink(text.split('\n').find((l) => l && !l.startsWith('#')) ?? text);
        };
        window.addEventListener('dragenter', enter);
        window.addEventListener('dragover', over);
        window.addEventListener('dragleave', leave);
        window.addEventListener('drop', drop);
        return () => {
            window.removeEventListener('dragenter', enter);
            window.removeEventListener('dragover', over);
            window.removeEventListener('dragleave', leave);
            window.removeEventListener('drop', drop);
        };
    }, []);

    return (
        <AnimatePresence>
            {active && (
                <motion.div
                    className="pointer-events-none fixed inset-0 z-[60] grid place-items-center bg-black/45 backdrop-blur-[3px]"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                >
                    <motion.div
                        className="absolute inset-4 rounded-[28px] border border-dashed border-[rgb(var(--a)/0.6)] shadow-[inset_0_0_80px_rgb(var(--a)/0.15)] sm:inset-8"
                        initial={{ scale: 1.03 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.4 }}
                    />
                    <div className="text-center">
                        <Upload size={34} className="mx-auto text-neon" />
                        <p className="mt-4 font-display text-[15px] tracking-[0.35em] text-white">THẢ NHẠC VÀO NOVA</p>
                        <p className="mt-2 text-[13px] text-white/55">File MP3 · WAV · OGG · FLAC · M4A hoặc link YouTube / Spotify</p>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
