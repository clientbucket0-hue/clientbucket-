import { useEffect, useMemo, useState } from 'react';

const COLS = 9;
const ROWS = 7;

export function PixelEntrance({ onDone }: { onDone: () => void }) {
  const [hidden, setHidden] = useState(false);

  const tiles = useMemo(() => {
    const centerC = (COLS - 1) / 2;
    const centerR = (ROWS - 1) / 2;
    const maxDist = Math.hypot(centerC, centerR);
    const list: Array<{ key: string; delay: number; color: string }> = [];

    const palette = ['#14101a', '#2c2338', '#4d3a58', '#8b4e68', '#1e1826'];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const dist = Math.hypot(c - centerC, r - centerR);
        // Center-outward stagger completing cleanly inside 2000ms
        const delay = Math.round((dist / maxDist) * 1050);
        const color = palette[(r * 3 + c * 2) % palette.length];
        list.push({ key: `${r}-${c}`, delay, color });
      }
    }
    return list;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHidden(true);
      onDone();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [onDone]);

  if (hidden) return null;

  return (
    <div
      aria-hidden="true"
      className="cb-entrance-overlay fixed inset-0 z-[100] pointer-events-none flex items-center justify-center overflow-hidden"
    >
      <div
        className="grid w-full h-full"
        style={{
          gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
        }}
      >
        {tiles.map((tile) => (
          <div
            key={tile.key}
            className="cb-pixel-tile w-full h-full border border-white/10"
            style={{
              backgroundColor: tile.color,
              animationDelay: `${tile.delay}ms`,
            }}
          />
        ))}
      </div>

      {/* Centered ClientBucket emblem */}
      <div className="cb-entrance-mark fixed inset-0 flex flex-col items-center justify-center gap-3">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center border border-white/25 shadow-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(164,98,142,0.34) 55%, rgba(255,107,107,0.36) 100%)',
            backdropFilter: 'blur(16px)',
          }}
        >
          <svg
            viewBox="0 0 36 36"
            className="w-9 h-9 text-white"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 13h26l-2.5 16a2 2 0 0 1-2 1.7H9.5a2 2 0 0 1-2-1.7L5 13Z" />
            <path d="M11 13V9a7 7 0 0 1 14 0v4" />
            <rect x="13" y="19" width="4" height="4" rx="0.6" />
            <rect x="19" y="19" width="4" height="4" rx="0.6" />
          </svg>
        </div>
        <span className="font-display text-3xl font-semibold tracking-tight text-white drop-shadow">
          ClientBucket
        </span>
      </div>
    </div>
  );
}
