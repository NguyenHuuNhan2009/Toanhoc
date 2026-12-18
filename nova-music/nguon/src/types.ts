export type SourceKind = 'file' | 'youtube' | 'spotify';

export type SpotifyType = 'track' | 'album' | 'playlist' | 'episode' | 'show' | 'artist';

/** Một mục trong danh sách phát. Chỉ chứa dữ liệu lưu được vào LocalStorage. */
export interface Track {
    id: string;
    kind: SourceKind;
    title: string;
    artist: string;
    album?: string;
    /** giây; có thể chưa biết với YouTube/Spotify */
    duration?: number;
    addedAt: number;

    // --- file trên máy ---
    fileName?: string;
    fileSize?: number;
    lastModified?: number;
    mime?: string;
    /** định dạng hiển thị: MP3, WAV, OGG… */
    format?: string;
    /** có ảnh bìa lưu trong IndexedDB */
    hasCover?: boolean;
    /** bản nhạc thử đi kèm ứng dụng (phát từ URL cùng nguồn) */
    demoUrl?: string;

    // --- YouTube ---
    ytId?: string;
    ytList?: string;
    ytStart?: number;

    // --- Spotify ---
    spType?: SpotifyType;
    spId?: string;

    /** link gốc người dùng dán vào */
    url?: string;
    /** ảnh thu nhỏ từ xa (YouTube/Spotify) */
    thumb?: string;
}

/** Trạng thái chỉ tồn tại trong phiên, không lưu */
export interface TrackRuntime {
    /** file đang có trong bộ nhớ hoặc IndexedDB */
    available?: boolean;
    /** lỗi khi phát (file hỏng, video bị chặn nhúng…) */
    broken?: string;
    coverUrl?: string;
}

export type PlayStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export type RepeatMode = 'off' | 'all' | 'one';

export type ModeId = 'voxel' | 'ocean' | 'storm' | 'grid' | 'galaxy' | 'crystal';

export type CameraMode = 'cinematic' | 'fly' | 'overview' | 'orbit';

export type Quality = 'auto' | 'high' | 'medium' | 'low';

/** Nguồn dữ liệu đang điều khiển visualizer */
export type AnalysisSource = 'live' | 'mic' | 'ambient' | 'idle';
