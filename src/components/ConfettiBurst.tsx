import { useMemo } from 'react';

interface ConfettiBurstProps {
  active: boolean;
}

const COLORS = ['#E11D48', '#F59E0B', '#10B981', '#2563EB', '#7C3AED', '#F43F5E'];

export function ConfettiBurst({ active }: ConfettiBurstProps) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        left: `${6 + ((i * 4.2) % 88)}%`,
        delay: `${(i % 6) * 0.06}s`,
        color: COLORS[i % COLORS.length],
        size: i % 2 === 0 ? 9 : 7,
      })),
    []
  );

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden"
    >
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece absolute top-0 rounded-sm"
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size * 1.4}px`,
            backgroundColor: p.color,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}
