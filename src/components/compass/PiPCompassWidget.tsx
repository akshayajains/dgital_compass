import React from 'react';
import { cn } from '@/lib/utils';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';

interface PiPCompassWidgetProps {
  heading: number | null;
  pitch?: number;
  roll?: number;
  language: string;
  /** 'upright' for AR camera (checks lateral roll <= 8°); 'flat' for Floor Plan (checks total tilt <= 5°) */
  mode?: 'upright' | 'flat';
  className?: string;
}

export const PiPCompassWidget: React.FC<PiPCompassWidgetProps> = ({
  heading,
  pitch = 0,
  roll = 0,
  language,
  mode = 'flat',
  className
}) => {
  const isHi = language === 'hi';
  const deg = heading !== null ? ((heading % 360) + 360) % 360 : 0;

  // For upright AR camera, lateral roll should stay within ±8°. For flat Floor Plan, total tilt should stay within ±5°.
  const tiltError = mode === 'upright' ? Math.abs(roll) : Math.hypot(pitch, roll);
  const isLevel = mode === 'upright' ? tiltError <= 8 : tiltError <= 5;

  return (
    <div className={cn(
      "flex flex-col items-center gap-1 p-1.5 rounded-2xl bg-black/75 backdrop-blur-md border border-white/20 shadow-2xl select-none pointer-events-none",
      className
    )}>
      {/* Mini Rotating Compass Dial */}
      <div className="relative w-14 h-14 flex items-center justify-center">
        {/* Top lubber line */}
        <div className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-0.5 h-2 bg-amber-400 z-10 rounded-full" />
        <svg
          viewBox="0 0 64 64"
          className="w-full h-full transition-transform duration-100 ease-out"
          style={{ transform: `rotate(${-deg}deg)` }}
        >
          <circle cx="32" cy="32" r="28" fill="rgba(15, 23, 42, 0.85)" stroke="rgba(245, 158, 11, 0.55)" strokeWidth="1.5" />
          {/* Cardinal ticks */}
          <line x1="32" y1="6" x2="32" y2="11" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" />
          <line x1="58" y1="32" x2="53" y2="32" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="32" y1="58" x2="32" y2="53" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="6" y1="32" x2="11" y2="32" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" />
          {/* Cardinal Letters */}
          <text x="32" y="18" textAnchor="middle" fill="#F87171" fontSize="8" fontWeight="900">N</text>
          <text x="48" y="34.5" textAnchor="middle" fill="#CBD5E1" fontSize="7" fontWeight="800">E</text>
          <text x="32" y="51" textAnchor="middle" fill="#CBD5E1" fontSize="7" fontWeight="800">S</text>
          <text x="16" y="34.5" textAnchor="middle" fill="#CBD5E1" fontSize="7" fontWeight="800">W</text>
          {/* Center Needle */}
          <polygon points="32,20 35,32 29,32" fill="#EF4444" />
          <polygon points="32,44 35,32 29,32" fill="#E2E8F0" />
        </svg>
        {/* Live Degree Badge */}
        <span className="absolute -bottom-1 px-1.5 py-0.2 rounded-md bg-stone-950/90 border border-amber-500/40 text-[10px] font-mono font-black text-amber-300">
          {heading !== null ? `${Math.round(deg)}°` : '—'}
        </span>
      </div>

      {/* Tilt / Level Guard Pill */}
      <div className={cn(
        "flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[9.5px] font-black uppercase tracking-wider border mt-0.5",
        isLevel
          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
          : "bg-amber-500/25 text-amber-300 border-amber-500/50 animate-pulse"
      )}>
        {isLevel ? (
          <>
            <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
            <span>{isHi ? 'समतल ✓' : 'LEVEL ✓'}</span>
          </>
        ) : (
          <>
            <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
            <span>
              {mode === 'upright'
                ? (isHi ? 'सीधा रखें' : 'HOLD LEVEL')
                : (isHi ? 'सपाट रखें' : 'KEEP FLAT')}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
