import React, { useState } from 'react';

interface ShapeIconProps {
  shape: string;
  className?: string;
}

export const ShapeIcon: React.FC<ShapeIconProps> = ({ shape, className = 'w-8 h-8' }) => {
  const s = shape.toLowerCase();
  const common = {
    viewBox: '0 0 48 48',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.3',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };

  switch (s) {
    case 'round':
      return (
        <svg {...common}>
          <circle cx="24" cy="24" r="17" />
          <polygon points="24,12 32.5,15.5 36,24 32.5,32.5 24,36 15.5,32.5 12,24 15.5,15.5" />
          <line x1="24" y1="7" x2="24" y2="12" />
          <line x1="24" y1="36" x2="24" y2="41" />
          <line x1="7" y1="24" x2="12" y2="24" />
          <line x1="36" y1="24" x2="41" y2="24" />
          <line x1="12" y1="12" x2="15.5" y2="15.5" />
          <line x1="36" y1="12" x2="32.5" y2="15.5" />
          <line x1="12" y1="36" x2="15.5" y2="32.5" />
          <line x1="36" y1="36" x2="32.5" y2="32.5" />
        </svg>
      );
    case 'princess':
      return (
        <svg {...common}>
          <rect x="9" y="9" width="30" height="30" />
          <rect x="15" y="15" width="18" height="18" />
          <line x1="9" y1="9" x2="39" y2="39" />
          <line x1="39" y1="9" x2="9" y2="39" />
          <line x1="24" y1="9" x2="15" y2="24" />
          <line x1="24" y1="9" x2="33" y2="24" />
          <line x1="24" y1="39" x2="15" y2="24" />
          <line x1="24" y1="39" x2="33" y2="24" />
        </svg>
      );
    case 'oval':
      return (
        <svg {...common}>
          <ellipse cx="24" cy="24" rx="13" ry="18" />
          <ellipse cx="24" cy="24" rx="7.5" ry="11.5" />
          <line x1="24" y1="6" x2="24" y2="12.5" />
          <line x1="24" y1="35.5" x2="24" y2="42" />
          <line x1="11" y1="24" x2="16.5" y2="24" />
          <line x1="31.5" y1="24" x2="37" y2="24" />
          <line x1="14" y1="13" x2="18.5" y2="16" />
          <line x1="34" y1="13" x2="29.5" y2="16" />
          <line x1="14" y1="35" x2="18.5" y2="32" />
          <line x1="34" y1="35" x2="29.5" y2="32" />
        </svg>
      );
    case 'emerald':
      return (
        <svg {...common}>
          <polygon points="16,7 32,7 37,12 37,36 32,41 16,41 11,36 11,12" />
          <polygon points="18,12 30,12 33,15 33,33 30,36 18,36 15,33 15,15" />
          <rect x="19" y="16" width="10" height="16" />
          <line x1="11" y1="12" x2="19" y2="16" />
          <line x1="37" y1="12" x2="29" y2="16" />
          <line x1="11" y1="36" x2="19" y2="32" />
          <line x1="37" y1="36" x2="29" y2="32" />
        </svg>
      );
    case 'cushion':
      return (
        <svg {...common}>
          <rect x="9" y="9" width="30" height="30" rx="8" />
          <rect x="15" y="15" width="18" height="18" rx="4" />
          <line x1="12" y1="12" x2="17" y2="17" />
          <line x1="36" y1="12" x2="31" y2="17" />
          <line x1="12" y1="36" x2="17" y2="31" />
          <line x1="36" y1="36" x2="31" y2="31" />
          <line x1="24" y1="9" x2="24" y2="15" />
          <line x1="24" y1="33" x2="24" y2="39" />
          <line x1="9" y1="24" x2="15" y2="24" />
          <line x1="33" y1="24" x2="39" y2="24" />
        </svg>
      );
    case 'pear':
      return (
        <svg {...common}>
          <path d="M24 6 C31 16, 36 23, 36 30 A12 12 0 1 1 12 30 C12 23, 17 16, 24 6 Z" />
          <path d="M24 13 C28 19, 31 24, 31 29 A7 7 0 1 1 17 29 C17 24, 20 19, 24 13 Z" />
          <line x1="24" y1="6" x2="24" y2="13" />
          <line x1="24" y1="36" x2="24" y2="42" />
          <line x1="12" y1="30" x2="17" y2="29" />
          <line x1="36" y1="30" x2="31" y2="29" />
        </svg>
      );
    case 'marquise':
      return (
        <svg {...common}>
          <path d="M24 5 C33 13, 35 20, 35 24 C35 28, 33 35, 24 43 C15 35, 13 28, 13 24 C13 20, 15 13, 24 5 Z" />
          <path d="M24 12 C29 17, 30 21, 30 24 C30 27, 29 31, 24 36 C19 31, 18 27, 18 24 C18 21, 19 17, 24 12 Z" />
          <line x1="24" y1="5" x2="24" y2="12" />
          <line x1="24" y1="36" x2="24" y2="43" />
          <line x1="13" y1="24" x2="18" y2="24" />
          <line x1="30" y1="24" x2="35" y2="24" />
        </svg>
      );
    case 'radiant':
      return (
        <svg {...common}>
          <polygon points="15,7 33,7 38,12 38,36 33,41 15,41 10,36 10,12" />
          <polygon points="18,14 30,14 32,16 32,32 30,34 18,34 16,32 16,16" />
          <line x1="15" y1="7" x2="18" y2="14" />
          <line x1="33" y1="7" x2="30" y2="14" />
          <line x1="38" y1="12" x2="32" y2="16" />
          <line x1="10" y1="12" x2="16" y2="16" />
          <line x1="38" y1="36" x2="32" y2="32" />
          <line x1="10" y1="36" x2="16" y2="32" />
          <line x1="15" y1="41" x2="18" y2="34" />
          <line x1="33" y1="41" x2="30" y2="34" />
        </svg>
      );
    case 'asscher':
      return (
        <svg {...common}>
          <polygon points="14,8 34,8 40,14 40,34 34,40 14,40 8,34 8,14" />
          <polygon points="17,13 31,13 35,17 35,31 31,35 17,35 13,31 13,17" />
          <rect x="18" y="18" width="12" height="12" />
          <line x1="8" y1="14" x2="18" y2="18" />
          <line x1="40" y1="14" x2="30" y2="18" />
          <line x1="8" y1="34" x2="18" y2="30" />
          <line x1="40" y1="34" x2="30" y2="30" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...common}>
          <path d="M24 41 C14 33, 8 26, 8 18 C8 12, 12.5 8, 17.5 8 C20.8 8, 23 10, 24 12.5 C25 10, 27.2 8, 30.5 8 C35.5 8, 40 12, 40 18 C40 26, 34 33, 24 41 Z" />
          <path d="M24 34 C17.5 28.5, 13.5 24, 13.5 18.5 C13.5 15, 16 13, 18.5 13 C20.8 13, 22.8 14.8, 24 17 C25.2 14.8, 27.2 13, 29.5 13 C32 13, 34.5 15, 34.5 18.5 C34.5 24, 30.5 28.5, 24 34 Z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <polygon points="24,6 40,24 24,42 8,24" />
          <polygon points="24,14 32,24 24,34 16,24" />
        </svg>
      );
  }
};

interface LuxuryImageProps {
  src: string;
  alt: string;
  shape?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export const LuxuryImage: React.FC<LuxuryImageProps> = ({
  src,
  alt,
  shape = 'Round',
  className = 'w-full h-full object-cover',
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F2EFE9] to-[#E6E0D5] text-[#7A7368] p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <ShapeIcon shape={shape} className="w-12 h-12 text-[#C5A059] mb-2" />
        <span className="text-xs tracking-wide text-center font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
