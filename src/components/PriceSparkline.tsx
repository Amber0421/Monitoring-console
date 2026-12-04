import { useId } from 'react';
import type { PricePoint } from '../types';

interface PriceSparklineProps {
  points: PricePoint[];
  width?: number;
  height?: number;
}

export function PriceSparkline({ points, width = 320, height = 76 }: PriceSparklineProps) {
  const gradientId = useId();
  const data = points.slice(-60);

  if (data.length < 2) {
    return <div className="spark-empty">等待价格样本…</div>;
  }

  const values = data.map((item) => item.p);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.abs(max) || 1;
  const coords = data.map((item, index) => ({
    x: (index / (data.length - 1)) * width,
    y: height - 7 - ((item.p - min) / span) * (height - 14),
  }));
  const line = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
  const area = `0,${height} ${line} ${width},${height}`;
  const last = coords[coords.length - 1];

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-label="近期价格走势"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8FBF7A" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#8FBF7A" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#${gradientId})`} />
      <polyline points={line} fill="none" stroke="#3E8E5A" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx={last.x} cy={last.y} r="3" fill="#245C3A" />
    </svg>
  );
}
