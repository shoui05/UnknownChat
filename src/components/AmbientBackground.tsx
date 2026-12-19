import React from 'react';

/**
 * UnknownChat ambient canvas — original "Midnight Ink" backdrop.
 * Layered aurora mesh + faint signal rings + drifting beam + film grain.
 * Purely decorative and pointer-events-free.
 */
export const AmbientBackground: React.FC = () => (
  <div className="uc-ambient pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
    <div className="uc-ambient__mesh" />
    <div className="uc-ambient__rings" />
    <div className="uc-ambient__rings-b" />
    <div className="uc-ambient__beam" />
    <div className="uc-ambient__noise" />
  </div>
);

export default AmbientBackground;
