import { HardDrive, Mic, Music2 } from 'lucide-react';
import type { SourceKind } from '../types';

/* Biểu tượng nguồn nhạc (vẽ tối giản, chỉ để nhận biết nguồn) */

export function YouTubeIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
            <rect x="2" y="5" width="20" height="14" rx="4.5" fill="currentColor" opacity="0.92" />
            <path d="M10 9.2v5.6l4.8-2.8z" fill="#000" />
        </svg>
    );
}

export function SpotifyIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.92" />
            <path d="M7 9.4c3.4-1 7.2-.7 10.2 1M7.6 12.4c2.8-.8 5.9-.5 8.4.9M8.2 15.2c2.2-.6 4.5-.4 6.4.7" stroke="#000" strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </svg>
    );
}

export function SourceIcon({ kind, size = 14, demo }: { kind: SourceKind | 'mic'; size?: number; demo?: boolean }) {
    if (kind === 'youtube') return <YouTubeIcon size={size} />;
    if (kind === 'spotify') return <SpotifyIcon size={size} />;
    if (kind === 'mic') return <Mic size={size} />;
    return demo ? <Music2 size={size} /> : <HardDrive size={size} />;
}

export const sourceLabel = (kind: SourceKind, format?: string, demo?: boolean) =>
    kind === 'youtube' ? 'YouTube' : kind === 'spotify' ? 'Spotify' : demo ? 'Bản nhạc thử' : `File ${format ?? 'âm thanh'}`;
