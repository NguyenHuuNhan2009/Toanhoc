export function BrandMark({ size = 34 }: { size?: number }) {
    return (
        <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
            <defs>
                <linearGradient id="bm-a" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#8a7bf0" />
                    <stop offset="1" stopColor="#5b8fe0" />
                </linearGradient>
                <linearGradient id="bm-b" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#7fd3b4" />
                    <stop offset="1" stopColor="#4fb79a" />
                </linearGradient>
            </defs>
            <rect x="2" y="2" width="60" height="60" rx="17" fill="url(#bm-a)" />
            {/* hình chóp tứ giác kiểu SGK */}
            <path d="M32 12 L14 44 L38 50 L50 40 Z" fill="rgba(255,255,255,0.16)" />
            <path d="M32 12 L38 50 L50 40 Z" fill="url(#bm-b)" fillOpacity="0.85" />
            <path d="M32 12 L14 44 L38 50 L50 40 Z M32 12 L38 50" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
            <path d="M14 44 L26 35 L50 40 M26 35 L32 12" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="3.2 2.6" strokeLinecap="round" opacity="0.9" />
            <circle cx="32" cy="12" r="3.2" fill="#fff" />
        </svg>
    );
}

export function Brand({ onClick }: { onClick?: () => void }) {
    return (
        <a
            className="brand"
            href="#/"
            onClick={(e) => {
                if (onClick) {
                    e.preventDefault();
                    onClick();
                }
            }}
        >
            <BrandMark />
            <span className="brand-name">
                MASTER GEOMETRY 3D
                <small>Every solid. Every relation. Every dimension.</small>
            </span>
        </a>
    );
}
