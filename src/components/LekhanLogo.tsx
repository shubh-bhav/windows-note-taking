import React, { useState } from 'react';

interface LekhanLogoProps {
  size?: number;
  className?: string;
}

export const LekhanLogo: React.FC<LekhanLogoProps> = ({ size = 32, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className={`shrink-0 rounded-[22%] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="lekhan-fb-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#24180c" />
            <stop offset="100%" stopColor="#0e0905" />
          </linearGradient>
          <linearGradient id="lekhan-fb-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fde6b4" />
            <stop offset="100%" stopColor="#c77b28" />
          </linearGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14"
          fill="url(#lekhan-fb-bg)"
          stroke="url(#lekhan-fb-gold)"
          strokeWidth="2"
        />
        <path
          d="M12 31 C18 28 21 25 24 22 C26 32 25 42 21 50 C16 44 13 38 12 31 Z"
          fill="#f6ead4"
        />
        <path
          d="M21 50 C29 40 38 39 48 47 C40 52 30 52 21 50 Z"
          fill="#ead7b8"
        />
        <path
          d="M45 14 C56 13 56 26 48 31 C42 35 40 40 44 43 C47 45 50 42 48 39"
          fill="none"
          stroke="url(#lekhan-fb-gold)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path d="M45 14 L31 23 L26 36 L32 42 L42 33 Z" fill="url(#lekhan-fb-gold)" />
        <circle cx="36" cy="26" r="2.2" fill="#170f07" />
      </svg>
    );
  }

  return (
    <img
      src="/pwa-192x192.png"
      alt="Lekhan logo"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`shrink-0 object-contain select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.35)] ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

interface LekhanWordmarkProps {
  className?: string;
}

export const LekhanWordmark: React.FC<LekhanWordmarkProps> = ({ className = '' }) => (
  <span className={`font-brand tracking-[-0.025em] whitespace-nowrap select-none ${className}`}>
    Lekhan
  </span>
);
