import React from 'react';

interface CDIArcProps {
  targetBearing: number | null;
  currentHeading: number;
  size: number;       // px — same as the dial container
  isActive: boolean;
}

/** Convert polar angle (0° = top / 12 o'clock, clockwise) to SVG x,y on a circle. */
function polarToXY(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number
): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

/** Build an SVG arc path string from startAngle to endAngle (degrees, 0 = top, CW). */
function arcPath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToXY(cx, cy, radius, startAngle);
  const end = polarToXY(cx, cy, radius, endAngle);
  const largeArc = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

const CDIArc: React.FC<CDIArcProps> = ({
  targetBearing,
  currentHeading,
  size,
  isActive,
}) => {
  if (!isActive || targetBearing === null) return null;

  const cx = size / 2;
  const cy = size / 2;

  // Arc sits just inside the dial edge
  const arcRadius = size * 0.44;
  // Indicator line length
  const indicatorInner = size * 0.36;
  const indicatorOuter = size * 0.44;
  // Scale tick lengths
  const tickOuter = arcRadius;
  const tickInner = arcRadius - size * 0.03;
  const minorTickInner = arcRadius - size * 0.02;

  // Raw deviation: positive = right of target, negative = left
  let deviation = currentHeading - targetBearing;
  // Normalize to -180..+180
  deviation = ((deviation + 180 + 360) % 360) - 180;

  // Clamp to ±25° for the indicator position
  const clampedDeviation = Math.max(-25, Math.min(25, deviation));

  // Color based on how far off course
  const absDeviation = Math.abs(deviation);
  const indicatorColor =
    absDeviation <= 5 ? '#22c55e' : absDeviation <= 15 ? '#f59e0b' : '#ef4444';

  // Indicator line position on the arc
  const indicatorAngle = clampedDeviation; // 0 = 12 o'clock
  const indOuter = polarToXY(cx, cy, indicatorOuter, indicatorAngle);
  const indInner = polarToXY(cx, cy, indicatorInner, indicatorAngle);

  // Scale tick angles
  const scaleTicks = [
    { angle: -20, major: true },
    { angle: -10, major: true },
    { angle: -5, major: false },
    { angle: 5, major: false },
    { angle: 10, major: true },
    { angle: 20, major: true },
  ];

  // Centre marker (12 o'clock) diamond size
  const centreMarkerOuter = polarToXY(cx, cy, arcRadius + size * 0.01, 0);
  const centreMarkerInner = polarToXY(cx, cy, arcRadius - size * 0.04, 0);
  const centreMarkerLeft = polarToXY(cx, cy, arcRadius - size * 0.015, -1.5);
  const centreMarkerRight = polarToXY(cx, cy, arcRadius - size * 0.015, 1.5);

  // Deviation label position — just below the arc bottom
  const labelPos = polarToXY(cx, cy, arcRadius + size * 0.065, 0);
  const deviationLabel =
    Math.round(absDeviation) === 0
      ? 'On Course'
      : `${Math.round(absDeviation)}° ${deviation > 0 ? 'R' : 'L'}`;

  return (
    <svg
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 35,
      }}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
    >
      {/* Bezel arc: fixed at 12 o'clock, spanning -30° to +30° */}
      <path
        d={arcPath(cx, cy, arcRadius, -30, 30)}
        fill="none"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth={size * 0.008}
        strokeLinecap="round"
      />

      {/* Scale tick marks */}
      {scaleTicks.map(({ angle, major }) => {
        const inner = polarToXY(cx, cy, major ? tickInner : minorTickInner, angle);
        const outer = polarToXY(cx, cy, tickOuter, angle);
        return (
          <line
            key={angle}
            x1={inner.x}
            y1={inner.y}
            x2={outer.x}
            y2={outer.y}
            stroke="rgba(255,255,255,0.5)"
            strokeWidth={major ? size * 0.007 : size * 0.005}
            strokeLinecap="round"
          />
        );
      })}

      {/* Centre marker diamond at 12 o'clock */}
      <polygon
        points={`${centreMarkerOuter.x},${centreMarkerOuter.y} ${centreMarkerLeft.x},${centreMarkerLeft.y} ${centreMarkerInner.x},${centreMarkerInner.y} ${centreMarkerRight.x},${centreMarkerRight.y}`}
        fill="white"
        opacity={0.9}
      />

      {/* Moving course deviation indicator line */}
      <line
        x1={indInner.x}
        y1={indInner.y}
        x2={indOuter.x}
        y2={indOuter.y}
        stroke={indicatorColor}
        strokeWidth={size * 0.016}
        strokeLinecap="round"
      />

      {/* Small glow dot at indicator tip */}
      <circle
        cx={indOuter.x}
        cy={indOuter.y}
        r={size * 0.012}
        fill={indicatorColor}
        opacity={0.85}
      />

      {/* Deviation label */}
      <text
        x={labelPos.x}
        y={labelPos.y}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size * 0.045}
        fontWeight="600"
        fill={indicatorColor}
        style={{ fontFamily: 'monospace' }}
      >
        {deviationLabel}
      </text>
    </svg>
  );
};

export default CDIArc;
