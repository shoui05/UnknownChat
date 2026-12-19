import React, { useId } from 'react';

/**
 * UnknownChat original brand mark - abstract geometric constellation pattern
 * Self-contained SVG with distinctive spark-arrangement design, crisp at any size.
 * Avoids common speech bubble / question mark motifs for brand uniqueness.
 */
export const BrandLogo: React.FC<{ className?: string }> = ({ className }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `uc-logo-grad-${uid}`;
  const centerId = `uc-logo-center-${uid}`;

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
          <stop stopColor="#10b981" />
          <stop offset="0.45" stopColor="#059669" />
          <stop offset="0.9" stopColor="#047857" />
        </linearGradient>
        <radialGradient id={centerId} cx="24" cy="24" r="50%" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#10b981" />
          <stop offset="1" stopColor="#059669" />
        </radialGradient>
      </defs>

      {/* Abstract constellation: 5 glowing points in asymmetric arrangement */}
      {/* Top-left glow */}
      <circle cx="8" cy="10" r="2.5" fill="none" stroke="#10b981" strokeWidth="2" opacity="0.9" />
      <circle cx="12" cy="14" r="2" fill="none" stroke="#10b981" strokeWidth="2" opacity="0.7" />
      {/* Center-left accent */}
      <circle cx="18" cy="24" r="2" fill="none" stroke="#10b981" strokeWidth="2" opacity="0.8" />
      {/* Center-right accent */}
      <circle cx="30" cy="24" r="2" fill="none" stroke="#10b981" strokeWidth="2" opacity="0.8" />
      {/* Bottom-right glow */}
      <circle cx="40" cy="38" r="2.5" fill="none" stroke="#10b981" strokeWidth="2" opacity="0.9" />
      <circle cx="44" cy="42" r="2" fill="none" stroke="#10b981" strokeWidth="2" opacity="0.7" />

      {/* Connecting energy lines - subtle network feel */}
      <line x1="8" y1="10" x2="12" y2="14" stroke="#10b981" strokeWidth="1" opacity="0.5" />
      <line x1="12" y1="14" x2="18" y2="24" stroke="#10b981" strokeWidth="1" opacity="0.5" />
      <line x1="18" y1="24" x2="30" y2="24" stroke="#10b981" strokeWidth="1" opacity="0.5" />
      <line x1="30" y1="24" x2="40" y2="38" stroke="#10b981" strokeWidth="1" opacity="0.5" />
      <line x1="40" y1="38" x2="44" y2="42" stroke="#10b981" strokeWidth="1" opacity="0.5" />

      {/* Central pulse circle - the 'unknown' core */}
      <circle cx="24" cy="24" r="6" fill={`url(#${centerId})`} opacity="0.3" />
    </svg>
  );
};