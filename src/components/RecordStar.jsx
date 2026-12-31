// Decorative layer only. The toast or record slide carries the accessible text.
const sparks = Array.from({ length: 26 }, (_, i) => {
  const a = i * 2 * Math.PI / 26;
  const distance = 32 + (i * 13) % 29;
  return {
    "--x": Math.round(Math.cos(a) * distance) + "vw",
    "--y": Math.round(Math.sin(a) * distance) + "dvh",
    "--spin": (i * 37) + "deg",
    "--delay": 180 + (i * 71) % 210 + "ms",
  };
});

export default function RecordStar({ title, detail }) {
  return <div className="record-star" aria-hidden="true">
    {sparks.map((style, i) => <i key={i} style={style} />)}
    <div>
      <svg viewBox="0 0 160 156" fill="#ffcb45" strokeLinejoin="round" strokeWidth="10">
        <path stroke="#e38b16" d="M80 16 101 56 147 63 113 96 121 141 80 120 39 141 47 96 13 63 59 56Z"/>
        <path stroke="#ffdb71" d="M80 8 101 48 147 55 113 88 121 133 80 112 39 133 47 88 13 55 59 48Z"/>
        <path fill="#fff2bf" d="M80 11 80 75 59 50 16 56 60 48Z"/>
        <path fill="#ffac22" d="M80 75 144 56 112 88 120 131 80 111Z"/>
      </svg>
      <strong>{title}</strong>
      {detail && <span>{detail}</span>}
    </div>
  </div>;
}
