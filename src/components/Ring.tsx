/** Closes at 1, the average. What is beyond it starts a second round, in a lighter colour. */
export function Ring({ ratio, label }: { ratio: number; label?: string }) {
  const arc = (part: number) => `${Math.min(1, part) * 100} 100`;
  return (
    <svg className="ring" viewBox="0 0 68 68" aria-hidden="true">
      <g transform="rotate(-90 34 34)">
        <circle cx="34" cy="34" r="28" />
        <circle
          className="done"
          cx="34"
          cy="34"
          r="28"
          pathLength="100"
          strokeDasharray={arc(ratio)}
        />
        {ratio > 1 && (
          <circle
            className="beyond"
            cx="34"
            cy="34"
            r="28"
            pathLength="100"
            strokeDasharray={arc(ratio - 1)}
          />
        )}
      </g>
      {label && (
        <text x="34" y="34" dy=".35em">
          {label}
        </text>
      )}
    </svg>
  );
}
