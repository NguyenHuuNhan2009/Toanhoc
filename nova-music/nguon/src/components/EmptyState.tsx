import { motion } from 'framer-motion';
import { Headphones, Upload } from 'lucide-react';
import { player } from '../player/controller';
import { SpotifyIcon, YouTubeIcon } from './BrandIcons';
import type { SourceTab } from './SourcePanel';

const ease = [0.16, 1, 0.3, 1] as const;

/** Màn hình khi chưa có bài nào: tối giản, để thế giới voxel phía sau làm nhân vật chính */
export function EmptyState({ onSource }: { onSource: (tab: SourceTab) => void }) {
    return (
        <motion.div
            className="pointer-events-none relative isolate flex flex-col items-center px-6 text-center [text-shadow:0_1px_14px_rgb(0_0_0/0.85)]"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12, filter: 'blur(6px)' }}
            transition={{ duration: 1.1, ease }}
        >
            {/* quầng tối mềm phía sau chữ để luôn đọc được trên lõi năng lượng sáng */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[150%] w-[min(760px,140%)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(0_0_0/0.62),rgb(0_0_0/0.35)_55%,transparent)]" />
            <motion.p
                className="font-display text-[10px] tracking-[0.55em] text-[rgb(var(--a))]/80 sm:text-[11px]"
                initial={{ opacity: 0, letterSpacing: '0.9em' }}
                animate={{ opacity: 1, letterSpacing: '0.55em' }}
                transition={{ duration: 1.6, ease, delay: 0.2 }}
            >
                IMMERSIVE 3D AUDIO UNIVERSE
            </motion.p>
            <h1 className="glow-text mt-4 font-display text-[44px] leading-none font-bold tracking-[0.16em] text-white sm:text-[76px]">NOVA</h1>
            <p className="mt-5 max-w-[30rem] text-[14px] leading-relaxed text-white/60 sm:text-[15px]">
                Thả một bản nhạc vào đây — hàng chục nghìn khối voxel sẽ nâng lên theo bass, lấp lánh theo treble và lan sóng theo từng nhịp beat.
            </p>

            <div className="pointer-events-auto mt-8 flex flex-wrap items-center justify-center gap-2.5">
                <button className="btn-primary" onClick={() => onSource('file')}>
                    <Upload size={16} /> Tải nhạc lên
                </button>
                <button className="btn-ghost" onClick={() => onSource('youtube')}>
                    <YouTubeIcon size={16} /> YouTube
                </button>
                <button className="btn-ghost" onClick={() => onSource('spotify')}>
                    <SpotifyIcon size={16} /> Spotify
                </button>
            </div>
            <button
                className="pointer-events-auto mt-4 inline-flex items-center gap-2 text-[13px] text-white/50 underline-offset-4 transition-colors hover:text-white hover:underline"
                onClick={() => player.addDemo()}
            >
                <Headphones size={14} /> Nghe thử bản nhạc mẫu
            </button>
            <p className="mt-8 hidden text-[11.5px] text-white/30 sm:block">
                Kéo thả file MP3, WAV, OGG, FLAC hoặc dán link YouTube / Spotify bất cứ lúc nào · Nhạc chỉ phát trên máy bạn, không tải lên máy chủ
            </p>
        </motion.div>
    );
}
