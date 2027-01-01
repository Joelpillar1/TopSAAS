import React, { useId } from 'react';

interface TopSAASLogoProps {
  size?: number;
  className?: string;
  imgClassName?: string;
  showChristmasCap?: boolean;
}

interface ChristmasCapProps {
  className?: string;
}

/**
 * Festive royal-blue Christmas Santa cap. Render inside a `relative` wrapper
 * and position it over a logo with `className` (e.g. `-top-[34%] -left-[22%] h-[76%] w-[88%]`).
 */
export const ChristmasCap: React.FC<ChristmasCapProps> = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const capGradId = `topsaas-cap-grad-${uid}`;
  const shadowGradId = `topsaas-cap-fold-${uid}`;
  const filterId = `topsaas-cap-shadow-${uid}`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 42"
      className={`pointer-events-none absolute overflow-visible ${className}`}
    >
          <defs>
            <linearGradient id={capGradId} x1="0.15" y1="0.1" x2="0.85" y2="0.95">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="48%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id={shadowGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1E40AF" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.1" />
            </linearGradient>
            <filter id={filterId} x="-20%" y="-20%" width="140%" height="150%">
              <feDropShadow dx="0" dy="1.2" stdDeviation="1.1" floodColor="#0B0F19" floodOpacity="0.22" />
            </filter>
          </defs>

          <g transform="translate(24, 21) rotate(-22) translate(-24, -21)" filter={`url(#${filterId})`}>
            {/* Main blue Santa cap cone */}
            <path
              d="M 11.5 26.5 C 12.2 15.5, 18.5 7.5, 25.5 7.8 C 31.2 8.0, 35.8 11.4, 38.6 15.8 C 36.2 17.6, 33.4 17.0, 31.8 15.6 C 33.8 18.8, 35.6 22.5, 36.5 26.5 Z"
              fill={`url(#${capGradId})`}
              stroke="#1E40AF"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />

            {/* Subtle fold shadow where the tip droops */}
            <path
              d="M 27.5 11.5 C 31.5 12.5, 34.8 14.5, 37.8 15.8 C 34.8 17.2, 31.8 16.4, 29.8 14.8 Z"
              fill={`url(#${shadowGradId})`}
            />

            {/* Soft highlight sheen on the crown */}
            <path
              d="M 15.2 22.5 C 16.0 15.6, 19.8 10.8, 24.4 10.2"
              fill="none"
              stroke="#93C5FD"
              strokeWidth="1.4"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Fluffy white fur brim */}
            <path
              d="M 9.8 25.2 C 9.2 23.3, 11.3 22.0, 13.5 22.7 C 15.2 21.4, 18.0 21.6, 19.6 22.8 C 21.6 21.5, 24.8 21.5, 26.8 22.7 C 28.8 21.5, 31.8 21.6, 33.6 22.8 C 35.8 22.0, 38.2 23.2, 37.8 25.3 C 38.8 26.8, 37.6 29.0, 35.4 28.8 C 33.4 29.9, 30.2 29.7, 28.2 28.8 C 25.8 29.8, 22.2 29.8, 19.8 28.8 C 17.6 29.8, 14.4 29.8, 12.4 28.8 C 10.0 29.0, 8.8 26.9, 9.8 25.2 Z"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="0.9"
              strokeLinejoin="round"
            />

            {/* Subtle cool shading along the lower edge of the fur brim */}
            <path
              d="M 12.2 27.6 C 17.5 28.7, 30.2 28.7, 35.5 27.6"
              fill="none"
              stroke="#DBEAFE"
              strokeWidth="1.2"
              strokeLinecap="round"
            />

            {/* Fluffy white pom-pom at the drooping tip */}
            <circle
              cx="39.2"
              cy="15.8"
              r="3.8"
              fill="#FFFFFF"
              stroke="#CBD5E1"
              strokeWidth="0.9"
            />
            <path
              d="M 36.8 17.2 A 3.2 3.2 0 0 0 41.6 17.0"
              fill="none"
              stroke="#DBEAFE"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </g>
    </svg>
  );
};

/**
 * TopSAAS brand emblem with a festive royal-blue Christmas Santa cap
 * perched on the top-left corner.
 */
export const TopSAASLogo: React.FC<TopSAASLogoProps> = ({
  size = 32,
  className = '',
  imgClassName = 'rounded-lg',
  showChristmasCap = false,
}) => {
  return (
    <span
      className={`relative inline-flex shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/logo/TopSAAS%20-%20blue.png"
        alt="TopSAAS"
        width={size}
        height={size}
        className={`h-full w-full shrink-0 object-contain ${imgClassName}`}
      />

      {showChristmasCap && (
        <ChristmasCap className="-top-[34%] -left-[22%] h-[76%] w-[88%]" />
      )}
    </span>
  );
};
