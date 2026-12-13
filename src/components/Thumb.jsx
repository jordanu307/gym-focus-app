// Round exercise picture: a drawing of the equipment, tinted with the muscle group's color.
const GLYPHS = {
  Barbell: (
    <>
      <path d="M3 16h26" strokeWidth="2" />
      <rect x="6" y="8.5" width="3.2" height="15" rx="1.2" fill="currentColor" />
      <rect x="22.8" y="8.5" width="3.2" height="15" rx="1.2" fill="currentColor" />
      <rect x="9.8" y="11" width="2.2" height="10" rx="1" fill="currentColor" opacity=".6" />
      <rect x="20" y="11" width="2.2" height="10" rx="1" fill="currentColor" opacity=".6" />
    </>
  ),
  Dumbbell: (
    <g transform="rotate(-35 16 16)">
      <path d="M11 16h10" strokeWidth="2.6" />
      <rect x="5.5" y="10" width="5.5" height="12" rx="1.8" fill="currentColor" />
      <rect x="21" y="10" width="5.5" height="12" rx="1.8" fill="currentColor" />
    </g>
  ),
  Machine: (
    <>
      <rect x="9" y="6" width="14" height="20" rx="2" />
      <path d="M9 11h14M9 16h14M9 21h14" />
      <circle cx="16" cy="16" r="1.6" fill="currentColor" />
      <path d="M16 6V3" strokeWidth="2" />
    </>
  ),
  Cable: (
    <>
      <circle cx="16" cy="7" r="3.4" />
      <path d="M16 10.4v10" />
      <path d="M10 21.5h12" strokeWidth="2.6" />
      <path d="M10 21.5v3M22 21.5v3" strokeWidth="2" />
    </>
  ),
  Bodyweight: (
    <>
      <circle cx="16" cy="7" r="2.8" fill="currentColor" />
      <path d="M9 12.5l7 1.5 7-1.5M16 14v6M16 20l-4 6.5M16 20l4 6.5" strokeWidth="2.2" />
    </>
  ),
  Kettlebell: (
    <>
      <path d="M11.5 13a4.5 4.5 0 0 1 9 0" strokeWidth="2.4" />
      <path d="M9 19.5a7 7 0 1 1 14 0c0 2.4-1 4.5-2.6 5.5h-8.8C10 24 9 21.9 9 19.5z" fill="currentColor" />
    </>
  ),
  Band: (
    <>
      <path d="M8 9c3 5 3 9 0 14M24 9c-3 5-3 9 0 14" strokeWidth="2.4" />
      <path d="M8 9h16M8 23h16" />
    </>
  ),
  Time: (
    <>
      <circle cx="16" cy="17.5" r="8.5" />
      <path d="M16 12.5v5l3.2 2M13 5.5h6M16 5.5v3.5" strokeWidth="2" />
    </>
  ),
  Other: <circle cx="16" cy="16" r="6" fill="currentColor" />,
};

export default function Thumb({ e, size = 44 }) {
  const key = e.kind === "time" ? "Time" : GLYPHS[e.equipment] ? e.equipment : "Other";
  return (
    <span className={"thumb mc-" + e.muscle} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 32 32" width={size * 0.62} height={size * 0.62} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {GLYPHS[key]}
      </svg>
    </span>
  );
}
