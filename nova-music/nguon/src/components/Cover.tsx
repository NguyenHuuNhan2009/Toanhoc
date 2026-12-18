import { useState } from 'react';
import { usePlayer } from '../store/player';
import type { Track } from '../types';
import { SourceIcon } from './BrandIcons';

/** Ảnh bìa: ảnh nhúng trong file → ảnh thu nhỏ YouTube/Spotify → ảnh khối voxel tạo theo tên bài */
export function Cover({ track, size = 48, className = '' }: { track: Track | null; size?: number; className?: string }) {
    const coverUrl = usePlayer((s) => (track ? s.runtime[track.id]?.coverUrl : undefined));
    const [failed, setFailed] = useState<string | null>(null);
    const src = coverUrl ?? track?.thumb;
    const style = { width: size, height: size };
    if (src && failed !== src) {
        return (
            <img
                src={src}
                alt=""
                style={style}
                className={`shrink-0 rounded-xl object-cover ${className}`}
                onError={() => setFailed(src)}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
            />
        );
    }
    // ảnh thay thế: lưới voxel 4×4 sáng theo mã băm của tên bài
    let h = 0;
    const key = track ? track.title + track.artist : 'nova';
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    const cells = Array.from({ length: 16 }, (_, i) => ((h >>> i) & 1) + ((h >>> (i + 7)) & 1));
    return (
        <div
            style={style}
            className={`relative grid shrink-0 grid-cols-4 gap-[2px] overflow-hidden rounded-xl bg-[#031014] p-[18%] ${className}`}
            aria-hidden="true"
        >
            {cells.map((c, i) => (
                <span key={i} className="rounded-[2px]" style={{ background: `rgb(var(--a) / ${0.08 + c * 0.32})` }} />
            ))}
            {track && (
                <span className="absolute right-1 bottom-1 text-white/70">
                    <SourceIcon kind={track.kind} demo={!!track.demoUrl} size={Math.max(10, size * 0.22)} />
                </span>
            )}
        </div>
    );
}
