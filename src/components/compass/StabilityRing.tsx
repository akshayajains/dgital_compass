import React, { useMemo } from 'react';

interface StabilityRingProps {
  velocity: number;
  compassAccuracy: number | null;
  size: number;
}

export default function StabilityRing({ velocity, compassAccuracy, size }: StabilityRingProps) {
  const { score, color, strokeDasharray, strokeDashoffset } = useMemo(() => {
    const rawScore = Math.max(0, 100 - Math.abs(velocity) * 200 - (compassAccuracy ?? 20));
    const clampedScore = Math.min(100, rawScore);

    let ringColor: string;
    if (clampedScore < 30) {
      ringColor = '#EF4444'; // red
    } else if (clampedScore <= 70) {
      ringColor = '#F59E0B'; // amber
    } else {
      ringColor = '#22C55E'; // green
    }

    const radius = size / 2 - 4;
    const circumference = 2 * Math.PI * radius;
    const filled = (clampedScore / 100) * circumference;

    return {
      score: clampedScore,
      color: ringColor,
      strokeDasharray: circumference,
      strokeDashoffset: circumference - filled,
    };
  }, [velocity, compassAccuracy, size]);

  const isUnstable = score < 30;
  const radius = size / 2 - 4;
  const center = size / 2;

  return (
    <svg
      width={size}
      height={size}
      className="absolute inset-0 pointer-events-none z-40"
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      <style>{`
        @keyframes stability-pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
        .stability-ring-pulse {
          animation: stability-pulse 1.2s ease-in-out infinite;
        }
      `}</style>

      {/* Background track */}
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth={3}
      />

      {/* Progress arc */}
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray={strokeDasharray}
        strokeDashoffset={strokeDashoffset}
        /* Start arc from 12 o'clock (top) */
        transform={`rotate(-90 ${center} ${center})`}
        className={isUnstable ? 'stability-ring-pulse' : undefined}
        style={{
          transition: 'stroke 0.4s ease, stroke-dashoffset 0.4s ease',
        }}
      />
    </svg>
  );
}
