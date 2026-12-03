import { useId } from "react";
export function BanglePoster({ className }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg
      className={className}
      role="img"
      aria-label="Illustrative burgundy, white and gold lac bangle sculpture"
      viewBox="0 0 600 480"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="#8d6336" />
          <stop offset=".3" stopColor="#f2dbab" />
          <stop offset=".6" stopColor="#b0844d" />
          <stop offset="1" stopColor="#f2dbab" />
        </linearGradient>
      </defs>
      <g fill="none" transform="rotate(-18 300 240)">
        {[150, 195, 240, 285, 330].map((y, i) => (
          <g key={y}>
            <ellipse
              cx="300"
              cy={y}
              rx="173"
              ry="65"
              stroke={`url(#${gradientId})`}
              strokeWidth={i === 2 ? 24 : 17}
            />
            <ellipse
              cx="300"
              cy={y - 2}
              rx="173"
              ry="65"
              stroke={i % 2 ? "#ffffff" : "#721b32"}
              strokeWidth={i === 2 ? 15 : 9}
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
