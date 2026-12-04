import type { ReactNode } from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

function Pixel({
  size = 20,
  viewBox = '0 0 16 16',
  className,
  children,
}: IconProps & { viewBox?: string; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      shapeRendering="crispEdges"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <Pixel {...props}>
      <rect x="6" y="1" width="4" height="2" />
      <rect x="4" y="3" width="8" height="2" />
      <rect x="2" y="5" width="12" height="2" />
      <rect x="3" y="7" width="10" height="8" />
      <rect x="7" y="10" width="2" height="5" fill="#F7F1DF" />
    </Pixel>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <Pixel {...props}>
      <rect x="7" y="1" width="2" height="2" />
      <rect x="5" y="3" width="6" height="8" />
      <rect x="3" y="11" width="10" height="2" />
      <rect x="7" y="13" width="2" height="2" />
    </Pixel>
  );
}

export function GearIcon(props: IconProps) {
  return (
    <Pixel {...props}>
      <rect x="6" y="1" width="4" height="3" />
      <rect x="12" y="6" width="3" height="4" />
      <rect x="6" y="12" width="4" height="3" />
      <rect x="1" y="6" width="3" height="4" />
      <rect x="4" y="4" width="8" height="8" />
      <rect x="6" y="6" width="4" height="4" fill="#F7F1DF" />
    </Pixel>
  );
}

export function CoinIcon({ letter, ...props }: IconProps & { letter: string }) {
  return (
    <Pixel {...props}>
      <rect x="2" y="2" width="12" height="12" />
      <rect x="4" y="4" width="8" height="8" fill="#F7F1DF" />
      <text
        x="8"
        y="10.5"
        textAnchor="middle"
        fontSize="7"
        fontFamily="monospace"
        fontWeight="bold"
        fill="currentColor"
      >
        {letter}
      </text>
    </Pixel>
  );
}

export function ChevronIcon({ direction = 'left', ...props }: IconProps & { direction?: 'left' | 'right' }) {
  return (
    <Pixel {...props}>
      {direction === 'left' ? (
        <>
          <rect x="7" y="2" width="2" height="2" />
          <rect x="5" y="4" width="4" height="2" />
          <rect x="3" y="6" width="6" height="2" />
          <rect x="5" y="8" width="4" height="2" />
          <rect x="7" y="10" width="2" height="2" />
        </>
      ) : (
        <>
          <rect x="7" y="2" width="2" height="2" />
          <rect x="7" y="4" width="4" height="2" />
          <rect x="7" y="6" width="6" height="2" />
          <rect x="7" y="8" width="4" height="2" />
          <rect x="7" y="10" width="2" height="2" />
        </>
      )}
    </Pixel>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <Pixel {...props}>
      <rect x="4" y="2" width="4" height="2" />
      <rect x="4" y="4" width="6" height="2" />
      <rect x="4" y="6" width="8" height="2" />
      <rect x="4" y="8" width="6" height="2" />
      <rect x="4" y="10" width="4" height="2" />
    </Pixel>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <Pixel {...props}>
      <rect x="3" y="2" width="4" height="12" />
      <rect x="9" y="2" width="4" height="12" />
    </Pixel>
  );
}

export function RefreshIcon(props: IconProps) {
  return (
    <svg
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="square"
      className={props.className}
      aria-hidden="true"
    >
      <path d="M13 7A5 5 0 1 0 12 11" />
      <path d="M13 2v5H8" />
    </svg>
  );
}

export function LeafIcon({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      <rect x="9" y="1" width="3" height="2" />
      <rect x="6" y="3" width="6" height="2" />
      <rect x="4" y="5" width="7" height="2" />
      <rect x="3" y="7" width="7" height="2" />
      <rect x="5" y="9" width="6" height="2" />
      <rect x="7" y="11" width="4" height="2" />
      <rect x="2" y="9" width="2" height="4" />
    </svg>
  );
}

/** 线条小狗装饰 */
export function LineDog({ size = 92, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M20 23c0-6 5-10 12-10s12 4 12 10v7c0 6-5 10-12 10s-12-4-12-10z" />
      <path d="M21 20c-4-3-7-1-6 3 1 3 3 5 6 6" />
      <path d="M43 20c4-3 7-1 6 3-1 3-3 5-6 6" />
      <circle cx="27" cy="26" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="37" cy="26" r="1.4" fill="currentColor" stroke="none" />
      <path d="M30 32h4l-2 2z" fill="currentColor" stroke="none" />
      <path d="M32 34v2m0 0c-2 2-4 1-5-1m5 1c2 2 4 1 5-1" />
      <path d="M25 40c-5 2-7 6-7 11h28c0-5-2-9-7-11" />
      <path d="M25 51v5m14-5v5" />
      <path d="M46 46c5-1 7-4 6-8" />
    </svg>
  );
}

/** 主屏图标：像素苹果 + 线条小狗 */
export function AppMark({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g shapeRendering="crispEdges" fill="#3E8E5A">
        <rect x="24" y="12" width="8" height="4" />
        <rect x="20" y="16" width="16" height="4" />
        <rect x="14" y="20" width="26" height="8" />
        <rect x="12" y="28" width="30" height="14" />
        <rect x="16" y="42" width="22" height="6" />
        <rect x="22" y="48" width="10" height="4" />
      </g>
      <rect x="30" y="5" width="8" height="5" fill="#8FBF7A" shapeRendering="crispEdges" />
      <g
        transform="translate(33 29) scale(0.42)"
        fill="none"
        stroke="#F7F1DF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 23c0-6 5-10 12-10s12 4 12 10v7c0 6-5 10-12 10s-12-4-12-10z" />
        <circle cx="27" cy="26" r="1.6" fill="#F7F1DF" stroke="none" />
        <circle cx="37" cy="26" r="1.6" fill="#F7F1DF" stroke="none" />
        <path d="M30 32h4l-2 2z" fill="#F7F1DF" stroke="none" />
        <path d="M32 34v3" />
      </g>
    </svg>
  );
}
