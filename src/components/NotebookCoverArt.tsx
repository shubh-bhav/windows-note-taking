import React, { useId } from 'react';
import { NotebookCoverPreset } from '../utils/bookshelf';
import { getPagePalette } from '../utils/pageColor';
import { PageTemplate, PageTheme } from '../types/notebook';

interface NotebookCoverArtProps {
  title: string;
  cover: NotebookCoverPreset;
  pageTheme: PageTheme;
  customBgColor?: string;
  template: PageTemplate;
  hasPdf?: boolean;
  pageCount?: number;
  compact?: boolean;
  isActive?: boolean;
}

export const NotebookCoverArt: React.FC<NotebookCoverArtProps> = ({
  title,
  cover,
  pageTheme,
  customBgColor,
  template,
  hasPdf = false,
  pageCount,
  compact = false,
  isActive = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const paperPalette = getPagePalette(pageTheme, customBgColor);
  const titleTextColor = cover.isLight ? '#1f1a16' : '#f9fafb';
  const subTextColor = cover.isLight ? 'rgba(31, 26, 22, 0.72)' : 'rgba(249, 250, 251, 0.74)';
  const templateLabel = hasPdf
    ? 'PDF Studio'
    : template === 'cornell'
      ? 'Cornell'
      : `${template.charAt(0).toUpperCase()}${template.slice(1)}`;

  return (
    <div
      className={`relative w-full aspect-[3/4] select-none transition-transform duration-200 ${
        compact ? '' : 'group-hover:-translate-y-1.5'
      }`}
    >
      {/* Underlying Stacked Paper Page Block (Right & Bottom Fore-Edge) */}
      <div
        aria-hidden="true"
        className={`absolute left-[4%] top-[2%] right-0 bottom-0 rounded-r-[10px] rounded-l-[3px] overflow-hidden ${
          compact ? 'shadow-sm' : 'shadow-[0_14px_26px_-14px_rgba(0,0,0,0.65)]'
        }`}
        style={{
          backgroundColor: paperPalette.isDark ? '#323741' : paperPalette.bg,
          backgroundImage: paperPalette.isDark
            ? 'repeating-linear-gradient(180deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 3px)'
            : 'repeating-linear-gradient(180deg, rgba(0,0,0,0.09) 0px, rgba(0,0,0,0.09) 1px, transparent 1px, transparent 3px)',
          border: paperPalette.isDark
            ? '1px solid rgba(255,255,255,0.22)'
            : '1px solid rgba(0,0,0,0.22)',
        }}
      />

      {/* Front Hardcover Board */}
      <div
        className={`relative w-[calc(100%-4px)] h-[calc(100%-3px)] rounded-r-[10px] rounded-l-[4px] overflow-hidden ${
          isActive
            ? 'ring-2 ring-[var(--studio-accent)] ring-offset-2 ring-offset-[var(--studio-surround)]'
            : ''
        }`}
        style={{
          backgroundColor: cover.surface,
          backgroundImage: cover.surfaceGradient,
          boxShadow: compact
            ? '1px 1px 0 rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.16)'
            : '2px 2px 5px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.28)',
        }}
      >
        {/* Tactile Material Lighting Sheen */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(128deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.02) 38%, rgba(0,0,0,0.2) 100%)',
          }}
        />

        {/* Hardcover Bound Spine (Left) */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[11.5%] z-10"
          style={{
            backgroundColor: cover.spine,
            backgroundImage:
              'linear-gradient(90deg, rgba(255,255,255,0.15) 0%, rgba(255,255,255,0.03) 48%, rgba(0,0,0,0.35) 100%)',
          }}
        />

        {/* Debossed Spine Hinge Crease */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-[11.5%] w-[3px] z-10"
          style={{
            background:
              'linear-gradient(90deg, rgba(0,0,0,0.48) 0%, rgba(0,0,0,0.18) 55%, rgba(255,255,255,0.16) 100%)',
          }}
        />

        {/* Luxury Material Texture & Foil Artwork */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 240"
          className="absolute inset-0 w-full h-full pointer-events-none"
          preserveAspectRatio="none"
        >
          <defs>
            <pattern id={`pebble-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="2.5" cy="2.5" r="1.1" fill={cover.accent} fillOpacity="0.08" />
              <circle cx="7.5" cy="7.5" r="1.0" fill="#000000" fillOpacity="0.16" />
              <circle cx="7.5" cy="2.5" r="0.8" fill="#ffffff" fillOpacity="0.05" />
            </pattern>
            <pattern id={`weave-${uid}`} width="8" height="8" patternUnits="userSpaceOnUse">
              <path
                d="M0 4h8M4 0v8"
                stroke={cover.accent}
                strokeWidth="0.45"
                strokeOpacity="0.14"
                fill="none"
              />
            </pattern>
          </defs>

          {cover.pattern === 'pebble' && (
            <>
              <rect x="22" y="0" width="158" height="240" fill={`url(#pebble-${uid})`} />
              <rect
                x="30"
                y="14"
                width="122"
                height="212"
                rx="4"
                fill="none"
                stroke={cover.accent}
                strokeOpacity="0.32"
                strokeWidth="0.9"
              />
              <rect
                x="34"
                y="18"
                width="114"
                height="204"
                rx="2.5"
                fill="none"
                stroke={cover.accent}
                strokeOpacity="0.16"
                strokeWidth="0.6"
              />
              <path
                d="M91 34l5 5-5 5-5-5Z"
                fill="none"
                stroke={cover.accent}
                strokeOpacity="0.55"
                strokeWidth="1"
              />
            </>
          )}

          {cover.pattern === 'stitched' && (
            <>
              <rect x="22" y="0" width="158" height="240" fill={`url(#pebble-${uid})`} />
              <rect
                x="29"
                y="12"
                width="124"
                height="216"
                rx="6"
                fill="none"
                stroke={cover.accent}
                strokeOpacity="0.48"
                strokeWidth="1"
                strokeDasharray="4 3"
              />
              <path
                d="M72 38h38M82 44h18"
                stroke={cover.accent}
                strokeOpacity="0.5"
                strokeWidth="1"
                strokeLinecap="round"
              />
            </>
          )}

          {cover.pattern === 'linen' && (
            <>
              <rect x="22" y="0" width="158" height="240" fill={`url(#weave-${uid})`} />
              <rect
                x="32"
                y="18"
                width="118"
                height="204"
                rx="3"
                fill="none"
                stroke={cover.accent}
                strokeOpacity="0.24"
                strokeWidth="0.9"
              />
            </>
          )}

          {cover.pattern === 'arch-linen' && (
            <>
              <rect x="22" y="0" width="158" height="240" fill={`url(#weave-${uid})`} />
              <path
                d="M44 216V102a46 46 0 0 1 92 0v114"
                fill="none"
                stroke={cover.accent}
                strokeOpacity="0.42"
                strokeWidth="1.4"
              />
              <path
                d="M54 216V104a36 36 0 0 1 72 0v112"
                fill="none"
                stroke={cover.accent}
                strokeOpacity="0.22"
                strokeWidth="0.9"
              />
              <circle cx="90" cy="42" r="7" fill="none" stroke={cover.accent} strokeOpacity="0.45" strokeWidth="1.1" />
            </>
          )}

          {cover.pattern === 'botanical-fern' && (
            <g stroke={cover.accent} fill="none" strokeOpacity="0.45">
              <rect x="22" y="0" width="158" height="240" fill={`url(#weave-${uid})`} stroke="none" />
              <path d="M40 226C52 178 72 132 108 42" strokeWidth="1.35" strokeLinecap="round" />
              <path d="M54 190c14-4 24-13 28-24-12 0-22 8-28 24Z" fill={cover.accent} fillOpacity="0.2" strokeWidth="0.9" />
              <path d="M64 162c-12-8-18-20-16-32 11 4 17 15 16 32Z" fill={cover.accent} fillOpacity="0.16" strokeWidth="0.9" />
              <path d="M78 130c15-4 26-13 30-25-13 0-24 8-30 25Z" fill={cover.accent} fillOpacity="0.22" strokeWidth="0.9" />
              <path d="M88 100c-12-8-18-19-16-30 11 4 17 14 16 30Z" fill={cover.accent} fillOpacity="0.18" strokeWidth="0.9" />
              <path d="M98 72c12-3 21-10 24-20-11 0-19 7-24 20Z" fill={cover.accent} fillOpacity="0.2" strokeWidth="0.9" />
            </g>
          )}

          {cover.pattern === 'botanical-canopy' && (
            <g stroke={cover.accent} fill={cover.accent}>
              <path
                d="M150 26c-28 4-48 22-52 46 24-2 46-18 52-46Z"
                fillOpacity="0.16"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <path
                d="M148 28c-16 14-31 28-48 42"
                fill="none"
                strokeOpacity="0.4"
                strokeWidth="0.9"
              />
              <path
                d="M34 216c6-34 28-56 58-58-6 30-26 52-58 58Z"
                fillOpacity="0.18"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
              <path
                d="M90 226c18-18 36-26 58-24-12 18-32 26-58 24Z"
                fillOpacity="0.12"
                strokeOpacity="0.35"
                strokeWidth="0.9"
              />
            </g>
          )}

          {cover.pattern === 'silk-waves' && (
            <g fill="none" stroke={cover.accent}>
              <path d="M22 68c32-24 62 18 96-6 18-12 34-14 58-4" strokeOpacity="0.28" strokeWidth="1.2" />
              <path d="M22 86c36-26 66 20 102-8 16-12 32-12 52-2" strokeOpacity="0.42" strokeWidth="1.4" />
              <path d="M22 104c40-26 70 22 106-8 14-12 30-10 48 0" strokeOpacity="0.22" strokeWidth="1" />
              <path
                d="M22 184c34-26 72 18 112-12 14-10 28-10 44 0v58H22Z"
                fill={cover.accent}
                fillOpacity="0.1"
                strokeOpacity="0.38"
                strokeWidth="1.2"
              />
              <path
                d="M22 204c38-20 74 16 116-10 12-8 26-8 40 2v34H22Z"
                fill={cover.accent}
                fillOpacity="0.12"
                strokeOpacity="0.26"
                strokeWidth="1"
              />
            </g>
          )}

          {cover.pattern === 'sandstone-waves' && (
            <g fill={cover.accent} stroke={cover.accent}>
              <path
                d="M22 162c38-34 74 16 112-16 16-14 30-14 44-4v98H22Z"
                fillOpacity="0.14"
                strokeOpacity="0.36"
                strokeWidth="1.2"
              />
              <path
                d="M22 190c44-28 76 18 116-10 14-10 26-10 40 0v60H22Z"
                fillOpacity="0.18"
                strokeOpacity="0.42"
                strokeWidth="1.1"
              />
              <path
                d="M22 52c36 18 68-16 108 4 16 8 30 6 48-4"
                fill="none"
                strokeOpacity="0.32"
                strokeWidth="1.2"
              />
            </g>
          )}
        </svg>

        {/* Vertical Elastic Closure Band */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-[9%] w-[6.5%] z-20"
          style={{
            backgroundColor: cover.bandColor,
            backgroundImage:
              'linear-gradient(90deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.02) 38%, rgba(0,0,0,0.34) 100%)',
            boxShadow: compact
              ? '-1px 0 2px rgba(0,0,0,0.3)'
              : '-2px 0 6px rgba(0,0,0,0.38), 1px 0 0 rgba(255,255,255,0.1)',
          }}
        />

        {/* Inlaid Cover Title Plate (Clear of Spine and Elastic Band) */}
        {!compact && (
          <div className="relative z-10 h-full pl-[15%] pr-[18%] py-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <span
                className="text-[9px] font-semibold tracking-[0.14em] uppercase truncate"
                style={{ color: cover.accent }}
              >
                {templateLabel}
              </span>
            </div>

            <div
              className="my-auto rounded-[7px] px-2 py-2 border backdrop-blur-[2px]"
              style={{
                backgroundColor: cover.plateBg,
                borderColor: cover.plateBorder,
                boxShadow: '0 4px 12px -6px rgba(0,0,0,0.35)',
              }}
            >
              <div
                className="font-display text-[11px] sm:text-xs font-semibold leading-snug line-clamp-3 break-words"
                style={{ color: titleTextColor }}
              >
                {title || 'Untitled Notebook'}
              </div>
              <div className="mt-2 pt-1.5 border-t flex items-center justify-between gap-1.5" style={{ borderColor: cover.plateBorder }}>
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] border border-black/25 shrink-0"
                    style={{ backgroundColor: paperPalette.bg }}
                  />
                  <span className="text-[10px] truncate" style={{ color: subTextColor }}>
                    {cover.label}
                  </span>
                </span>
                {typeof pageCount === 'number' && (
                  <span
                    className="text-[10px] font-mono tabular-nums shrink-0"
                    style={{ color: subTextColor }}
                  >
                    {pageCount}p
                  </span>
                )}
              </div>
            </div>

            <div className="h-2" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
};
