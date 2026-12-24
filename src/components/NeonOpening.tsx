import { useEffect, useState } from 'react';
import NeonLogo from './NeonLogo';

const NEON_COLORS = [
  '#240459',
  '#240459',
  '#000000',
  '#ffffff',
  '#10b981',
  '#10b981',
  '#f43f5e',
  '#94a3b8',
];

export function NeonOpening({ onDone }: { onDone: () => void }) {
  const [fading, setFading] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fadeAt = prefersReducedMotion ? 900 : 2200;
    const doneAt = prefersReducedMotion ? 1300 : 2800;

    const fadeTimer = window.setTimeout(() => setFading(true), fadeAt);
    const doneTimer = window.setTimeout(() => {
      setHidden(true);
      onDone();
    }, doneAt);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  if (hidden) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#05020d] transition-opacity duration-600 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle deep indigo ambient vignette behind the neon logo */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(168, 85, 247, 0.14) 0%, rgba(36, 4, 89, 0.18) 38%, rgba(5, 2, 13, 0.96) 78%)',
        }}
      />
      <div className="relative w-full max-w-6xl h-[400px] px-4">
        <NeonLogo
          text="clientbucket"
          colors={NEON_COLORS}
          baseColor="#a855f7"
          heat={0.24}
          radius={1.5}
          softness={0.25}
          swell={0.64}
          idle="drift"
          speed={1.65}
          igniteOnClick={true}
          autoIgnite={true}
        />
      </div>
    </div>
  );
}
