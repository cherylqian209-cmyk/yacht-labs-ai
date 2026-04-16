import type { CSSProperties } from 'react';

interface LogoProps {
  size?: number;
  className?: string;
  color?: string;
}

const FILLED_CELLS = [
  [0, 0],
  [2, 0],
  [1, 1],
  [0, 2],
  [2, 2],
] as const;

export function Logo({ size = 16, className, color = '#000000' }: LogoProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 3 3"
      width={size}
      height={size}
      className={className}
      style={{ color, shapeRendering: 'crispEdges' } as CSSProperties}
    >
      {FILLED_CELLS.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />
      ))}
    </svg>
  );
}
