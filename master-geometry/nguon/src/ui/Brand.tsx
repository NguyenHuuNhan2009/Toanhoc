/** dấu hiệu: hình chóp tứ giác bằng kính trên nền navy, nét khuất đứt như trong sách */
export function BrandMark({ size = 36 }: { size?: number }) {
    return (
        <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="18" fill="var(--primary)" />
            <path d="M31 12 13 43 37 51Z" fill="#8db4de" fillOpacity="0.85" />
            <path d="M31 12 37 51 52 39Z" fill="#a9dfca" />
            <g fill="none" stroke="var(--on-primary)" strokeLinejoin="round" strokeLinecap="round">
                <path d="M31 12 13 43 37 51 52 39ZM31 12 37 51" strokeWidth="2.4" />
                <path d="M13 43 28 32 52 39M28 32 31 12" strokeWidth="1.8" strokeDasharray="3 3.4" />
            </g>
            <circle cx="31" cy="12" r="3.4" fill="#c6bcf4" stroke="var(--on-primary)" strokeWidth="1.6" />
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
                MASTER GEOMETRY <b>3D</b>
            </span>
        </a>
    );
}
