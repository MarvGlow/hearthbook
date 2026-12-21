/**
 * R8: a progress clock — a circle split into segments, the filled ones coloured.
 * Purely visual; the number next to it carries the value for screen readers.
 */
export function Clock({ value, segments, size = 28 }: { value: number; segments: number; size?: number }) {
  const n = Math.max(1, Math.min(24, Math.round(segments)));
  const filled = Math.max(0, Math.min(n, value));
  const r = size / 2 - 1.5;
  const c = size / 2;
  const point = (i: number) => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
    return `${c + r * Math.cos(angle)} ${c + r * Math.sin(angle)}`;
  };
  return (
    <svg className="clock" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={c} cy={c} r={r} className="clock__face" />
      {Array.from({ length: filled }, (_, i) =>
        n === 1 ? (
          <circle key={i} cx={c} cy={c} r={r} className="clock__filled" />
        ) : (
          <path key={i} d={`M ${c} ${c} L ${point(i)} A ${r} ${r} 0 0 1 ${point(i + 1)} Z`} className="clock__filled" />
        ),
      )}
      {n > 1 &&
        Array.from({ length: n }, (_, i) => (
          <line key={`l${i}`} x1={c} y1={c} x2={point(i).split(' ')[0]} y2={point(i).split(' ')[1]} className="clock__line" />
        ))}
    </svg>
  );
}
