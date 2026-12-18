import React, { useId } from 'react';

interface BrandLogoProps {
  className?: string;
}

/**
 * UnknownChat brand mark: a speech bubble with a question mark (unknown stranger)
 * on a rounded emerald-to-cyan badge. Self-contained SVG, crisp at any size.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ className }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `uc-logo-grad-${uid}`;
  const shineId = `uc-logo-shine-${uid}`;

  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      role="img"
      aria-label="UnknownChat logo"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34d399" />
          <stop offset="0.55" stopColor="#10b981" />
          <stop offset="1" stopColor="#0891b2" />
        </linearGradient>
        <linearGradient id={shineId} x1="24" y1="2" x2="24" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${gradId})`} />
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${shineId})`} />

      {/* Chat bubble + tail */}
      <path
        d="M15.2 31 12.4 36.6c-.25.5.22 1.02.75.88l6.2-1.86Z"
        fill="#ffffff"
        fillOpacity="0.96"
      />
      <rect x="9" y="11.5" width="30" height="20.5" rx="8.5" fill="#ffffff" fillOpacity="0.96" />

      {/* Question mark */}
      <path
        d="M20.7 18.9c0-2.15 1.32-3.65 3.35-3.65 1.96 0 3.32 1.32 3.32 3.12 0 1.4-.76 2.25-1.95 2.95-.95.56-1.4 1.04-1.4 1.94v.54"
        fill="none"
        stroke="#0f766e"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24.2" cy="26.9" r="1.55" fill="#0f766e" />

      {/* Spark */}
      <circle cx="37.2" cy="10.8" r="1.6" fill="#ffffff" fillOpacity="0.55" />
    </svg>
  );
};
