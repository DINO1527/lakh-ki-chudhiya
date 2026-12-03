type EditorialVectorsProps = { variant: "bangles" | "styling"; className?: string };
/** Vector layers from the owner's SVGs; the section itself supplies the studio surface. */
export function HomeEditorialVectors({ variant, className }: EditorialVectorsProps) {
  const ring = "editorial-" + variant + "-ring";
  const halo = "editorial-" + variant + "-halo";
  return (
    <svg
      className={className}
      viewBox="0 0 1920 1080"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={ring} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop stopColor="#6B1422" stopOpacity=".3" />
          <stop offset=".5" stopColor="#C9A45C" stopOpacity=".46" />
          <stop offset="1" stopColor="#6B1422" stopOpacity=".12" />
        </linearGradient>
        <radialGradient id={halo}>
          <stop stopColor="#C9A45C" stopOpacity=".16" />
          <stop offset=".55" stopColor="#6B1422" stopOpacity=".06" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {variant === "bangles" ? (
        <g>
          <ellipse
            cx="1350"
            cy="590"
            rx="730"
            ry="260"
            transform="rotate(-8 1350 590)"
            stroke={`url(#${ring})`}
            strokeWidth="2.5"
          />
          <ellipse
            cx="1350"
            cy="590"
            rx="600"
            ry="210"
            transform="rotate(6 1350 590)"
            stroke="#C9A45C"
            strokeOpacity=".22"
            strokeWidth="1.5"
            strokeDasharray="10 14"
          />
          <path d="M 560 950 Q 1240 1080 1940 710" stroke={`url(#${ring})`} strokeWidth="2.4" />
        </g>
      ) : (
        <g transform="translate(700 0)">
          <ellipse cx="620" cy="560" rx="460" ry="420" fill={`url(#${halo})`} />
          <ellipse
            cx="540"
            cy="560"
            rx="460"
            ry="175"
            transform="rotate(-14 540 560)"
            stroke={`url(#${ring})`}
            strokeWidth="2.2"
          />
          <ellipse
            cx="540"
            cy="560"
            rx="380"
            ry="135"
            transform="rotate(8 540 560)"
            stroke="#C9A45C"
            strokeOpacity=".26"
            strokeWidth="1.5"
            strokeDasharray="8 12"
          />
          <g stroke={`url(#${ring})`} strokeWidth="2" strokeLinecap="round" opacity=".65">
            <path d="M 110 350 Q 190 275 290 240 M 160 308 Q 168 272 195 262 M 208 282 Q 216 246 246 238 M 175 300 Q 208 304 226 324" />
          </g>
          <path d="M -540 870 Q 340 1010 780 960" stroke={`url(#${ring})`} strokeWidth="2.4" />
          <circle cx="165" cy="520" r="6" fill="#C9A45C" fillOpacity=".55" />
          <circle cx="290" cy="210" r="5" fill="#6B1422" fillOpacity=".4" />
          <circle cx="130" cy="790" r="4.5" fill="#6B1422" fillOpacity=".35" />
        </g>
      )}
    </svg>
  );
}
