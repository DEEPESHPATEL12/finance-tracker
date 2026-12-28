/** Tiny decorative charts. The numbers they come from are always written beside them. */
export function SparkBars({ values }) {
  const max = Math.max(...values, 1);
  return (
    <svg className="spark-bars" viewBox="0 0 80 32" width="80" height="32" aria-hidden="true">
      {values.map((v, i) => {
        const height = Math.max((v / max) * 30, 3);
        return <rect key={i} x={i * 8 + 2} y={32 - height} width="3" height={height} rx="1.5" fill="currentColor" />;
      })}
    </svg>
  );
}

export function SparkLine({ values }) {
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((v, i) => [6 + (i * 118) / (values.length - 1), 44 - ((v - min) / span) * 34]);
  const [x, y] = points.at(-1);
  return (
    <svg className="spark-line" viewBox="0 0 132 50" width="132" height="50" aria-hidden="true">
      <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x} cy={y} r="5" fill="currentColor" />
    </svg>
  );
}
