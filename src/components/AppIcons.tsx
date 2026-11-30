import React from 'react';

export interface IconProps {
  size?: number;
  className?: string;
  filled?: boolean;
}

const baseProps = (size: number, className: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true as const,
});

/**
 * Minimalist FreeTube play-screen brand emblem (clean crimson rounded viewport + white play glyph).
 */
export const BrandPlayMark: React.FC<IconProps> = ({ size = 28, className = '' }) => (
  <svg
    width={size}
    height={Math.round(size * 0.72)}
    viewBox="0 0 32 23"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <rect x="0.5" y="0.5" width="31" height="22" rx="6.5" fill="#DC2626" />
    <path d="M13.2 7.2L21.2 11.5L13.2 15.8V7.2Z" fill="#FFFFFF" />
  </svg>
);

export const HomeIcon: React.FC<IconProps> = ({ size = 20, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    {filled ? (
      <>
        <path
          d="M3.5 10.4L12 3.2L20.5 10.4V19.6C20.5 20.37 19.87 21 19.1 21H14.5V14.8C14.5 14.08 13.92 13.5 13.2 13.5H10.8C10.08 13.5 9.5 14.08 9.5 14.8V21H4.9C4.13 21 3.5 20.37 3.5 19.6V10.4Z"
          fill="currentColor"
          stroke="none"
        />
      </>
    ) : (
      <>
        <path d="M3.5 10.4L12 3.2L20.5 10.4V19.4C20.5 20.17 19.87 20.8 19.1 20.8H14.6V14.6C14.6 13.94 14.06 13.4 13.4 13.4H10.6C9.94 13.4 9.4 13.94 9.4 14.6V20.8H4.9C4.13 20.8 3.5 20.17 3.5 19.4V10.4Z" />
      </>
    )}
  </svg>
);

export const ExploreIcon: React.FC<IconProps> = ({ size = 20, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9.2" fill={filled ? 'currentColor' : 'none'} fillOpacity={filled ? 0.14 : 0} />
    <polygon
      points="15.9 8.1 13.8 13.8 8.1 15.9 10.2 10.2 15.9 8.1"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);

export const SubscriptionsIcon: React.FC<IconProps> = ({ size = 20, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 4.2H18" />
    <path d="M4.5 7.4H19.5" />
    <rect
      x="3"
      y="10.4"
      width="18"
      height="10.6"
      rx="2.6"
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.18 : 0}
    />
    <polygon points="10.4 13.5 15.1 15.7 10.4 17.9" fill="currentColor" stroke="none" />
  </svg>
);

export const ShortsIcon: React.FC<IconProps> = ({ size = 20, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M16.5 4.2a3.3 3.3 0 0 1 2.2 5.75l-1.5 1.15 1.25.55a3.3 3.3 0 0 1 1.15 5.45l-6.4 4.85a3.3 3.3 0 0 1-5.15-3.45l.35-1.15-1.4-.6a3.3 3.3 0 0 1-1.15-5.45l6.4-4.85a3.3 3.3 0 0 1 5.25-2.25Z"
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.16 : 0}
    />
    <polygon points="10.5 9.8 14.8 12 10.5 14.2" fill="currentColor" stroke="none" />
  </svg>
);

export const ChannelsIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="9.2" cy="8.5" r="3.4" />
    <path d="M3.2 19.5C3.5 16.3 6 14.5 9.2 14.5C12.4 14.5 14.9 16.3 15.2 19.5" />
    <circle cx="16.5" cy="9.5" r="2.4" />
    <path d="M16.5 14.5C18.8 14.7 20.5 16.1 20.8 18.8" />
  </svg>
);

export const CollectionIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="1.8" />
    <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="1.8" />
    <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="1.8" />
    <rect x="13.3" y="13.3" width="7.2" height="7.2" rx="1.8" />
  </svg>
);

export const ProfileIcon: React.FC<IconProps> = ({ size = 20, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="8.2" r="3.6" fill={filled ? 'currentColor' : 'none'} />
    <path
      d="M4.6 19.8C5.2 16.2 8.2 14.2 12 14.2C15.8 14.2 18.8 16.2 19.4 19.8"
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.2 : 0}
    />
  </svg>
);

export const WatchLaterIcon: React.FC<IconProps> = ({ size = 18, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9.2" fill={filled ? 'currentColor' : 'none'} fillOpacity={filled ? 0.16 : 0} />
    <path d="M12 7.2V12.2L15.4 14.2" />
  </svg>
);

export const HistoryIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.6 12A8.4 8.4 0 1 0 6.2 6L3.6 8.6" />
    <path d="M3.6 4.2V8.6H8" />
    <path d="M12 7.8V12.2L14.8 13.8" />
  </svg>
);

export const PlaylistsIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.5 6.5H15.5" />
    <path d="M3.5 11.5H15.5" />
    <path d="M3.5 16.5H10.5" />
    <polygon points="14.5 13.2 20.5 16.6 14.5 20" fill="currentColor" stroke="none" />
  </svg>
);

export const QueueAddIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.5 6.5H15.5" />
    <path d="M3.5 11.5H13" />
    <path d="M3.5 16.5H10.5" />
    <path d="M17.5 13.5V19.5" />
    <path d="M14.5 16.5H20.5" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="3.1" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);

export const InfoIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9.2" />
    <path d="M12 11.2V16.2" />
    <circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5V19" />
    <path d="M5 12H19" />
  </svg>
);

export const MenuIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 6.5H20" />
    <path d="M4 12H20" />
    <path d="M4 17.5H20" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6.5 6.5L17.5 17.5" />
    <path d="M17.5 6.5L6.5 17.5" />
  </svg>
);

export const BackArrowIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M19 12H5" />
    <path d="M11 6L5 12L11 18" />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="10.8" cy="10.8" r="7" />
    <path d="M16 16L20.5 20.5" />
  </svg>
);

export const MicIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5A6.5 6.5 0 0 0 18.5 11.5" />
    <path d="M12 18V21" />
    <path d="M8.8 21H15.2" />
  </svg>
);

export const FiltersIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 7H20" />
    <circle cx="9" cy="7" r="1.8" fill="currentColor" stroke="none" />
    <path d="M4 12H20" />
    <circle cx="15" cy="12" r="1.8" fill="currentColor" stroke="none" />
    <path d="M4 17H20" />
    <circle cx="10.5" cy="17" r="1.8" fill="currentColor" stroke="none" />
  </svg>
);

export const QuickControlsIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 8.5H19.5" />
    <circle cx="14.5" cy="8.5" r="2.1" />
    <path d="M4.5 15.5H19.5" />
    <circle cx="9.5" cy="15.5" r="2.1" />
  </svg>
);

export const SunIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5V4.5" />
    <path d="M12 19.5V21.5" />
    <path d="M4.9 4.9L6.3 6.3" />
    <path d="M17.7 17.7L19.1 19.1" />
    <path d="M2.5 12H4.5" />
    <path d="M19.5 12H21.5" />
    <path d="M4.9 19.1L6.3 17.7" />
    <path d="M17.7 6.3L19.1 4.9" />
  </svg>
);

export const MoonIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M20.2 14.4A8.4 8.4 0 0 1 9.6 3.8a8.6 8.6 0 1 0 10.6 10.6Z" />
  </svg>
);

export const OledIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" />
  </svg>
);

export const CloudSyncIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M7.5 18.5H17.2A4.3 4.3 0 0 0 17.8 10A5.5 5.5 0 0 0 7.1 8.8A4.2 4.2 0 0 0 7.5 18.5Z" />
  </svg>
);

export const ShieldIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 3L4.5 6.2V11.8C4.5 16.5 7.7 20 12 21.5C16.3 20 19.5 16.5 19.5 11.8V6.2L12 3Z" />
    <path d="M9.2 12.2L11.2 14.2L15.2 10" />
  </svg>
);

export const DevicePhoneIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <rect x="6.5" y="2.8" width="11" height="18.4" rx="2.3" />
    <path d="M10.5 18.2H13.5" />
  </svg>
);

export const ImportExportIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.5 7.5C3.5 6.4 4.4 5.5 5.5 5.5H9.6L11.4 7.5H18.5C19.6 7.5 20.5 8.4 20.5 9.5V17.5C20.5 18.6 19.6 19.5 18.5 19.5H5.5C4.4 19.5 3.5 18.6 3.5 17.5V7.5Z" />
    <path d="M12 15.8V10.8" />
    <path d="M9.6 13L12 10.6L14.4 13" />
  </svg>
);

export const ArrowUpRightIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M7 17L17 7" />
    <path d="M8.5 7H17V15.5" />
  </svg>
);

export const SeriesFilmIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3.2" y="4.5" width="17.6" height="15" rx="2.4" />
    <path d="M7.5 4.5V19.5" />
    <path d="M16.5 4.5V19.5" />
    <path d="M3.2 9.5H7.5" />
    <path d="M3.2 14.5H7.5" />
    <path d="M16.5 9.5H20.8" />
    <path d="M16.5 14.5H20.8" />
  </svg>
);

export const FastForwardIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <polygon points="4 6.5 11.5 12 4 17.5" fill="currentColor" stroke="none" />
    <polygon points="12.5 6.5 20 12 12.5 17.5" fill="currentColor" stroke="none" />
  </svg>
);

export const GoogleGIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#EA4335"
      d="M12 10.2v3.9h5.5c-.24 1.25-.95 2.3-2.02 3l3.27 2.54c1.9-1.75 3-4.33 3-7.4 0-.7-.06-1.38-.18-2.04H12z"
    />
    <path
      fill="#34A853"
      d="M5.3 14.3l-.74.56-2.6 2.02A9.97 9.97 0 0 0 12 22c2.7 0 4.96-.89 6.62-2.42l-3.27-2.54c-.9.6-2.05.96-3.35.96-2.58 0-4.76-1.74-5.54-4.08z"
    />
    <path
      fill="#4A90E2"
      d="M1.96 7.12A9.96 9.96 0 0 0 2 16.88l3.3-2.56A5.95 5.95 0 0 1 5 12c0-.8.14-1.58.38-2.32L1.96 7.12z"
    />
    <path
      fill="#FBBC05"
      d="M12 6c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.99 14.7 2 12 2A9.97 9.97 0 0 0 1.96 7.12l3.42 2.56C6.16 7.34 8.34 6 12 6z"
    />
  </svg>
);

/* ---------------- Player Icons ---------------- */

export const PlayIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M7.2 4.8C6.6 4.45 6 4.86 6 5.55V18.45C6 19.14 6.6 19.55 7.2 19.2L19 12.75C19.6 12.42 19.6 11.58 19 11.25L7.2 4.8Z" fill="currentColor" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="6.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" />
    <rect x="13.5" y="5" width="4" height="14" rx="1.4" fill="currentColor" />
  </svg>
);

export const SkipBack10Icon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5A7 7 0 1 1 5.5 14.6" />
    <path d="M12 2.6L8.8 5.2L12 7.8" />
    <text x="12" y="15.2" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="currentColor" stroke="none">10</text>
  </svg>
);

export const SkipForward10Icon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 5A7 7 0 1 0 18.5 14.6" />
    <path d="M12 2.6L15.2 5.2L12 7.8" />
    <text x="12" y="15.2" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="currentColor" stroke="none">10</text>
  </svg>
);

export const VolumeOnIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 9.5H8L13 5.2V18.8L8 14.5H4.5V9.5Z" fill="currentColor" stroke="none" />
    <path d="M16.2 8.8A4.8 4.8 0 0 1 16.2 15.2" />
    <path d="M18.8 6.4A8.2 8.2 0 0 1 18.8 17.6" />
  </svg>
);

export const VolumeMutedIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 9.5H8L13 5.2V18.8L8 14.5H4.5V9.5Z" fill="currentColor" stroke="none" />
    <path d="M16.5 9.5L21 14" />
    <path d="M21 9.5L16.5 14" />
  </svg>
);

export const FullscreenEnterIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 9V4H9" />
    <path d="M15 4H20V9" />
    <path d="M20 15V20H15" />
    <path d="M9 20H4V15" />
  </svg>
);

export const FullscreenExitIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M9 4V9H4" />
    <path d="M20 9H15V4" />
    <path d="M15 20V15H20" />
    <path d="M4 15H9V20" />
  </svg>
);

export const PipIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3" y="4.5" width="18" height="14" rx="2.2" />
    <rect x="11.5" y="10.5" width="7.2" height="5.2" rx="1" fill="currentColor" stroke="none" />
  </svg>
);

export const CaptionsIcon: React.FC<IconProps> = ({ size = 17, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M10.4 9.8C9.8 9.2 8.7 9.2 8 9.9C7.3 10.6 7.3 13.4 8 14.1C8.7 14.8 9.8 14.8 10.4 14.2" />
    <path d="M16.4 9.8C15.8 9.2 14.7 9.2 14 9.9C13.3 10.6 13.3 13.4 14 14.1C14.7 14.8 15.8 14.8 16.4 14.2" />
  </svg>
);

export const RepeatIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M17 3.5L20 6.5L17 9.5" />
    <path d="M4 11V9.5C4 7.84 5.34 6.5 7 6.5H20" />
    <path d="M7 20.5L4 17.5L7 14.5" />
    <path d="M20 13V14.5C20 16.16 18.66 17.5 17 17.5H4" />
  </svg>
);

export const MinimizeChevronIcon: React.FC<IconProps> = ({ size = 18, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 9L12 15L18 9" />
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M15 6L9 12L15 18" />
  </svg>
);

export const CommentsIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 5.5H19.5C20.33 5.5 21 6.17 21 7V15.5C21 16.33 20.33 17 19.5 17H9L4.5 20.5V7C4.5 6.17 5.17 5.5 6 5.5Z" />
    <path d="M8.5 9.8H16.5" />
    <path d="M8.5 13H13.5" />
  </svg>
);

export const ThumbsUpIcon: React.FC<IconProps> = ({ size = 15, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M7 10.8V20H4.4C3.63 20 3 19.37 3 18.6V12.2C3 11.43 3.63 10.8 4.4 10.8H7ZM7 10.8L10.6 4.1C11.15 3.1 12.65 3.3 12.9 4.4C13.05 5.1 12.9 6.6 12.5 8.5H18.4C19.65 8.5 20.55 9.65 20.3 10.88L18.9 18.08C18.7 19.18 17.75 20 16.63 20H7V10.8Z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);

export const ThumbsDownIcon: React.FC<IconProps> = ({ size = 15, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M17 13.2V4H19.6C20.37 4 21 4.63 21 5.4V11.8C21 12.57 20.37 13.2 19.6 13.2H17ZM17 13.2L13.4 19.9C12.85 20.9 11.35 20.7 11.1 19.6C10.95 18.9 11.1 17.4 11.5 15.5H5.6C4.35 15.5 3.45 14.35 3.7 13.12L5.1 5.92C5.3 4.82 6.25 4 7.37 4H17V13.2Z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);

export const BookmarkIcon: React.FC<IconProps> = ({ size = 15, className = '', filled = false }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M6 4.5C6 3.67 6.67 3 7.5 3H16.5C17.33 3 18 3.67 18 4.5V20.5L12 16.6L6 20.5V4.5Z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);

export const ShareIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M14 5L20 11L14 17V13.4C9.2 13.4 5.9 15 4 18.5C4.8 13.4 7.8 9.4 14 8.6V5Z" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M5.5 12.5L10 17L19 7.5" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M12 4V15" />
    <path d="M7.5 10.8L12 15.4L16.5 10.8" />
    <path d="M4.5 19.5H19.5" />
  </svg>
);

export const SponsorBoltIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M13 3L5.5 13H11.5L10.5 21L18.5 10.5H12.5L13 3Z" fill="currentColor" fillOpacity={0.18} />
  </svg>
);

export const ExternalLinkIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M14 4H20V10" />
    <path d="M10.5 13.5L20 4" />
    <path d="M18 13.5V18.5C18 19.33 17.33 20 16.5 20H5.5C4.67 20 4 19.33 4 18.5V7.5C4 6.67 4.67 6 5.5 6H10.5" />
  </svg>
);

export const StreamGlobeIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3.5 12H20.5" />
    <path d="M12 3A13.5 13.5 0 0 1 15.2 12A13.5 13.5 0 0 1 12 21A13.5 13.5 0 0 1 8.8 12A13.5 13.5 0 0 1 12 3Z" />
  </svg>
);

export const AlertCircleIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V12.8" />
    <circle cx="12" cy="16.2" r="0.85" fill="currentColor" stroke="none" />
  </svg>
);

export const LayersIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <polygon points="12 3.5 3.5 8 12 12.5 20.5 8 12 3.5" />
    <path d="M3.5 12L12 16.5L20.5 12" />
    <path d="M3.5 16L12 20.5L20.5 16" />
  </svg>
);

export const ChaptersListIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M9 6.5H20" />
    <path d="M9 12H20" />
    <path d="M9 17.5H20" />
    <circle cx="4.8" cy="6.5" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="4.8" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="4.8" cy="17.5" r="1.1" fill="currentColor" stroke="none" />
  </svg>
);

export const HeadphonesIcon: React.FC<IconProps> = ({ size = 15, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 14V12A8 8 0 0 1 20 12V14" />
    <rect x="3.5" y="13.5" width="3.5" height="6" rx="1.4" />
    <rect x="17" y="13.5" width="3.5" height="6" rx="1.4" />
  </svg>
);

export const SpinnerIcon: React.FC<IconProps> = ({ size = 16, className = '' }) => (
  <svg {...baseProps(size, `animate-spin ${className}`)}>
    <circle cx="12" cy="12" r="8.5" strokeOpacity={0.2} />
    <path d="M12 3.5A8.5 8.5 0 0 1 20.5 12" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 14, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 6.5H19.5" />
    <path d="M9 6.5V4.5C9 3.95 9.45 3.5 10 3.5H14C14.55 3.5 15 3.95 15 4.5V6.5" />
    <path d="M6.5 6.5L7.3 18.8C7.37 19.65 8.08 20.3 8.93 20.3H15.07C15.92 20.3 16.63 19.65 16.7 18.8L17.5 6.5" />
  </svg>
);
