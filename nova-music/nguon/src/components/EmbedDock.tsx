import { LoaderCircle } from 'lucide-react';
import { useCallback } from 'react';
import { registerEmbedHost } from '../player/embedHost';
import { currentTrack, usePlayer } from '../store/player';
import { SpotifyIcon, YouTubeIcon } from './BrandIcons';

/**
 * Khung chứa trình phát chính thức của YouTube / Spotify.
 * Luôn được gắn vào DOM (để bộ điều khiển có chỗ tạo iframe) và chỉ hiện khi bài đang chọn là nguồn nhúng.
 * Khi hiện, khung không bao giờ bị che hay ẩn đi — kể cả ở chế độ ẩn giao diện — đúng điều khoản của nền tảng.
 */
export function EmbedDock() {
    const track = usePlayer(currentTrack);
    const status = usePlayer((s) => s.status);
    const kind = track?.kind === 'youtube' || track?.kind === 'spotify' ? track.kind : null;

    const ytRef = useCallback((el: HTMLDivElement | null) => registerEmbedHost('youtube', el), []);
    const spRef = useCallback((el: HTMLDivElement | null) => registerEmbedHost('spotify', el), []);

    return (
        <div
            className={`pointer-events-auto w-full md:w-[380px] md:self-end ${kind ? '' : 'hidden'}`}
            role="region"
            aria-label={kind === 'youtube' ? 'Trình phát YouTube' : 'Trình phát Spotify'}
        >
            <div className="glass-strong overflow-hidden rounded-[18px] p-1.5">
                <div className="flex items-center gap-2 px-2 pt-1 pb-1.5 text-[11px] text-white/50">
                    {kind === 'youtube' ? <YouTubeIcon size={13} /> : <SpotifyIcon size={13} />}
                    <span>{kind === 'youtube' ? 'Trình phát YouTube chính thức' : 'Spotify Embed chính thức'}</span>
                    {status === 'loading' && <LoaderCircle size={12} className="ml-auto animate-spin text-neon" />}
                </div>
                <div className="relative">
                    {status === 'loading' && (
                        <div className="absolute inset-0 grid place-items-center text-[12px] text-white/40">Đang tải trình phát…</div>
                    )}
                    <div ref={ytRef} className={`nova-embed-host relative aspect-video w-full overflow-hidden rounded-xl bg-black/50 ${kind === 'youtube' ? '' : 'hidden'}`} />
                    <div ref={spRef} className={`nova-embed-host relative h-[152px] w-full overflow-hidden rounded-xl ${kind === 'spotify' ? '' : 'hidden'}`} />
                </div>
            </div>
        </div>
    );
}
