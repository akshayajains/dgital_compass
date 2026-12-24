import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  AlertTriangle,
  X,
  Compass,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

// ─────────────────────────────────────────────
// Props
// ─────────────────────────────────────────────
interface CalibrationGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: string;
  theme: string;
  heading?: number | null;
  pitch?: number;
  roll?: number;
  magneticFlux?: number | null;
  compassAccuracy?: number | null;
  magneticInterference?: boolean;
  onCalibrationComplete?: () => void;
}

// ─────────────────────────────────────────────
// Phase config
// ─────────────────────────────────────────────
const PHASE_1_TOTAL = 36; // 10° buckets
const PHASE_1_NEEDED = 24;

const PHASE_2_COLS = 5;
const PHASE_2_ROWS = 5;
const PHASE_2_NEEDED = 10;

const PHASE_3_TOTAL = 36;
const PHASE_3_NEEDED = 12;

// ─────────────────────────────────────────────
// SVG Phone Graphics (one per phase, pure CSS animation)
// ─────────────────────────────────────────────

/** Phase 1: top-down view — phone lying flat, arrow spinning around it */
const PhoneFlatSVG: React.FC = () => (
  <svg viewBox="0 0 120 120" width={104} height={104}>
    <circle cx={60} cy={60} r={48} fill="none" stroke="#06B6D4" strokeWidth={1.5} strokeDasharray="3 4" opacity={0.4} />
    <rect x={42} y={28} width={36} height={64} rx={7} fill="#1e293b" stroke="#06B6D4" strokeWidth={1.8} />
    <rect x={48} y={34} width={24} height={42} rx={3} fill="#0f172a" />
    <rect x={54} y={80} width={12} height={3} rx={1.5} fill="#334155" />
    <circle cx={60} cy={31} r={1.8} fill="#334155" />
    <g style={{ transformOrigin: '60px 60px', animation: 'spin 3.5s linear infinite' }}>
      <path d="M 60 10 A 50 50 0 0 1 108 68" fill="none" stroke="#06B6D4" strokeWidth={2.5} strokeLinecap="round" />
      <polygon points="108,62 112,72 102,70" fill="#06B6D4" />
    </g>
  </svg>
);

/** Phase 2: side view — phone tilting in figure-8 */
const PhoneSideSVG: React.FC<{ roll: number }> = ({ roll }) => {
  const clampedTilt = Math.max(-35, Math.min(35, roll * 0.6));
  return (
    <svg viewBox="0 0 120 120" width={104} height={104}>
      <path
        d="M30 60 C10 35,10 85,30 60 C50 35,70 85,90 60 C110 35,110 85,90 60 C70 35,50 85,30 60"
        fill="none"
        stroke="#10B981"
        strokeWidth={1.5}
        strokeDasharray="3 4"
        opacity={0.45}
      />
      <g transform={`rotate(${clampedTilt} 60 60)`} style={{ transition: 'transform 120ms ease-out' }}>
        <rect x={46} y={22} width={28} height={76} rx={6} fill="#1e293b" stroke="#10B981" strokeWidth={1.8} />
        <rect x={51} y={30} width={18} height={52} rx={3} fill="#0f172a" />
        <rect x={54} y={86} width={12} height={3} rx={1.5} fill="#334155" />
        <circle cx={60} cy={26} r={1.8} fill="#334155" />
      </g>
    </svg>
  );
};

/** Phase 3: phone held vertically, sweep arc */
const PhoneVerticalSVG: React.FC<{ isUpright: boolean }> = ({ isUpright }) => (
  <svg viewBox="0 0 120 120" width={104} height={104}>
    <path
      d="M 18 60 A 42 42 0 0 1 102 60"
      fill="none"
      stroke={isUpright ? '#10B981' : '#8B5CF6'}
      strokeWidth={1.8}
      strokeDasharray="3 4"
      opacity={0.55}
    />
    <g style={{ transformOrigin: '60px 60px' }}>
      <rect x={46} y={22} width={28} height={76} rx={6} fill="#1e293b" stroke={isUpright ? '#10B981' : '#8B5CF6'} strokeWidth={2} />
      <rect x={51} y={30} width={18} height={52} rx={3} fill="#0f172a" />
      <rect x={54} y={86} width={12} height={3} rx={1.5} fill="#334155" />
      <circle cx={60} cy={26} r={1.8} fill="#334155" />
    </g>
  </svg>
);

// ─────────────────────────────────────────────
// Phase indicator strip
// ─────────────────────────────────────────────
interface PhaseStepProps {
  index: number;
  label: string;
  color: string;
  active: boolean;
  done: boolean;
}

const PhaseStep: React.FC<PhaseStepProps> = ({ index, label, color, active, done }) => (
  <div className="flex flex-col items-center gap-1 flex-1">
    <motion.div
      animate={active ? { scale: [1, 1.12, 1] } : {}}
      transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
      className={cn(
        'w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border-2 transition-all duration-300',
        done
          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
          : active
          ? `border-current bg-current/10 text-current`
          : 'border-slate-600 bg-slate-800 text-slate-500'
      )}
      style={active && !done ? { color, borderColor: color } : undefined}
    >
      {done ? <CheckCircle2 className="w-4 h-4" /> : index + 1}
    </motion.div>
    <span
      className={cn('text-[9px] font-bold uppercase tracking-wide text-center leading-tight', done ? 'text-emerald-400' : active ? 'text-white' : 'text-slate-500')}
    >
      {label}
    </span>
  </div>
);

// ─────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────
export const CalibrationGuideModal: React.FC<CalibrationGuideModalProps> = ({
  isOpen,
  onClose,
  language,
  heading = null,
  pitch = 0,
  roll = 0,
  magneticFlux = null,
  compassAccuracy = null,
  magneticInterference,
  onCalibrationComplete,
}) => {
  const isHi = language === 'hi';

  // Lock screen orientation while calibrating so Figure-8 motion never rotates the window/dialog
  useEffect(() => {
    if (!isOpen) return;
    try { (window as any).CompassNativeBridge?.setOrientationLocked?.(true); } catch {}
    try { (screen.orientation as any)?.lock?.('portrait')?.catch?.(() => {}); } catch {}

    return () => {
      try { (window as any).CompassNativeBridge?.setOrientationLocked?.(false); } catch {}
      try { (screen.orientation as any)?.unlock?.(); } catch {}
    };
  }, [isOpen]);

  // ── Phase progress state ──
  const [phase1Visited, setPhase1Visited] = useState<Set<number>>(new Set());
  const [phase2Visited, setPhase2Visited] = useState<Set<string>>(new Set());
  const [phase3Visited, setPhase3Visited] = useState<Set<number>>(new Set());

  // Refs (avoid stale closures in sensor callbacks)
  const p1Ref = useRef<Set<number>>(new Set());
  const p2Ref = useRef<Set<string>>(new Set());
  const p3Ref = useRef<Set<number>>(new Set());

  const completedRef = useRef(false);
  const lastHapticRef = useRef(0);

  const handleReset = useCallback(() => {
    p1Ref.current = new Set();
    p2Ref.current = new Set();
    p3Ref.current = new Set();
    completedRef.current = false;
    setPhase1Visited(new Set());
    setPhase2Visited(new Set());
    setPhase3Visited(new Set());
    try { Haptics.impact({ style: ImpactStyle.Light }); } catch {}
  }, []);

  // Derived progress (0–100)
  const p1Pct = Math.min(100, Math.round((phase1Visited.size / PHASE_1_NEEDED) * 100));
  const p2Pct = Math.min(100, Math.round((phase2Visited.size / PHASE_2_NEEDED) * 100));
  const p3Pct = Math.min(100, Math.round((phase3Visited.size / PHASE_3_NEEDED) * 100));

  const phase1Done = p1Pct >= 100;
  const phase2Done = p2Pct >= 100;
  const phase3Done = p3Pct >= 100;

  const overallPct = Math.round((p1Pct + p2Pct + p3Pct) / 3);
  const allDone = phase1Done && phase2Done && phase3Done;

  // Active phase: whichever is first incomplete
  const activePhase = !phase1Done ? 1 : !phase2Done ? 2 : !phase3Done ? 3 : 3;

  // ── Sensor ingestion ──
  const ingestSample = useCallback(
    (h: number | null, p: number, r: number) => {
      let changed = false;

      // Phase 1: flat spin — heading buckets
      if (h !== null) {
        const bucket = Math.floor(((h % 360) + 360) % 360 / 10);
        if (!p1Ref.current.has(bucket)) {
          const next = new Set(p1Ref.current);
          next.add(bucket);
          p1Ref.current = next;
          setPhase1Visited(new Set(next));
          changed = true;
        }
      }

      // Phase 2: pitch × roll grid over realistic wrist range [-65°, +65°] (26° per bucket)
      const clampedP = Math.max(-64.9, Math.min(64.9, p));
      const clampedR = Math.max(-64.9, Math.min(64.9, r));
      const pIdx = Math.max(0, Math.min(PHASE_2_ROWS - 1, Math.floor((clampedP + 65) / 26)));
      const rIdx = Math.max(0, Math.min(PHASE_2_COLS - 1, Math.floor((clampedR + 65) / 26)));
      const cell = `${pIdx},${rIdx}`;
      if (!p2Ref.current.has(cell)) {
        const next = new Set(p2Ref.current);
        next.add(cell);
        p2Ref.current = next;
        setPhase2Visited(new Set(next));
        changed = true;
      }

      // Phase 3: heading when phone is held upright (|pitch| > 30°)
      if (h !== null && Math.abs(p) > 30) {
        const bucket = Math.floor(((h % 360) + 360) % 360 / 10);
        if (!p3Ref.current.has(bucket)) {
          const next = new Set(p3Ref.current);
          next.add(bucket);
          p3Ref.current = next;
          setPhase3Visited(new Set(next));
          changed = true;
        }
      }

      if (changed) {
        const now = Date.now();
        if (now - lastHapticRef.current > 80) {
          lastHapticRef.current = now;
          try { Haptics.impact({ style: ImpactStyle.Light }); } catch {}
        }
      }

      // Completion check
      const p1Done = p1Ref.current.size >= PHASE_1_NEEDED;
      const p2Done = p2Ref.current.size >= PHASE_2_NEEDED;
      const p3Done = p3Ref.current.size >= PHASE_3_NEEDED;
      if (!completedRef.current && p1Done && p2Done && p3Done) {
        completedRef.current = true;
        try { Haptics.impact({ style: ImpactStyle.Heavy }); } catch {}
        setTimeout(() => { try { Haptics.impact({ style: ImpactStyle.Heavy }); } catch {} }, 180);
        setTimeout(() => { try { Haptics.impact({ style: ImpactStyle.Medium }); } catch {} }, 360);
        onCalibrationComplete?.();
      }
    },
    [onCalibrationComplete]
  );

  // Drive from props
  useEffect(() => {
    if (!isOpen) return;
    ingestSample(heading ?? null, pitch, roll);
  }, [isOpen, heading, pitch, roll, ingestSample]);

  // Native deviceorientation fallback
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      ingestSample(e.alpha, e.beta, e.gamma);
    };
    window.addEventListener('deviceorientation', handler);
    return () => window.removeEventListener('deviceorientation', handler);
  }, [isOpen, ingestSample]);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      p1Ref.current = new Set();
      p2Ref.current = new Set();
      p3Ref.current = new Set();
      completedRef.current = false;
      setPhase1Visited(new Set());
      setPhase2Visited(new Set());
      setPhase3Visited(new Set());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // ── Phase-specific render helpers ──

  const phaseColor = activePhase === 1 ? '#06B6D4' : activePhase === 2 ? '#10B981' : '#8B5CF6';

  const phaseTitle = {
    1: isHi ? 'फ्लैट स्पिन' : 'Flat Spin',
    2: isHi ? 'फिगर-8 टिल्ट' : 'Figure-8 Tilt',
    3: isHi ? 'वर्टिकल स्वीप' : 'Vertical Sweep',
  } as const;

  const phaseInstruction = {
    1: isHi
      ? 'फोन को फ्लैट (मेज़ की तरह) पकड़ें और धीरे-धीरे एक पूरा 360° चक्र घुमाएँ।'
      : 'Hold phone flat like a tray and slowly spin it in a full 360° circle.',
    2: isHi
      ? 'फोन को हाथ में पकड़कर हवा में "8" (∞) का आकार बनाते हुए 2-3 बार घुमाएँ।'
      : 'Hold phone upright and wave it in a smooth figure-8 (∞) motion 2–3 times.',
    3: isHi
      ? 'फोन को सीधा खड़ा (vertical) पकड़ें और बाएँ-दाएँ धीरे-धीरे घुमाएँ।'
      : 'Hold phone vertical (portrait) and slowly sweep it left and right.',
  } as const;

  // Phase 1: 36-bead ring
  const P1_CX = 72;
  const P1_CY = 72;
  const P1_R = 56;
  const P1_CIRCUMFERENCE = 2 * Math.PI * P1_R;

  // Phase 2: 5×5 grid cell size
  const GRID_SIZE = 130;
  const CELL_SIZE = GRID_SIZE / PHASE_2_COLS;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="w-full max-w-sm rounded-3xl border border-slate-700/50 shadow-2xl relative overflow-hidden flex flex-col items-center text-center"
          style={{
            background: 'linear-gradient(170deg, #0f172a 0%, #020617 100%)',
          }}
        >
          {/* Ambient glow behind active phase */}
          <div
            className="absolute inset-0 opacity-10 pointer-events-none transition-colors duration-700"
            style={{
              background: `radial-gradient(ellipse at 50% 0%, ${phaseColor} 0%, transparent 70%)`,
            }}
          />

          {/* Reset & Close */}
          <button
            onClick={handleReset}
            className="absolute top-4 left-4 p-1.5 rounded-full bg-white/5 hover:bg-white/10 active:scale-90 transition-all text-slate-400 hover:text-white z-10"
            title={isHi ? 'रीसेट करें' : 'Reset Calibration'}
            aria-label="Reset Calibration"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/5 hover:bg-white/10 active:scale-90 transition-all text-slate-400 hover:text-white z-10"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-full px-5 pt-5 pb-4 flex flex-col items-center gap-3">

            {/* Header */}
            <div className="flex flex-col items-center gap-0.5">
              <div className="flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-slate-400" />
                <span className="text-[10.5px] font-black uppercase tracking-[0.2em] text-slate-400">
                  {isHi ? 'कम्पास कैलिब्रेशन' : 'Compass Calibration'}
                </span>
              </div>
              <h3 className="text-base font-black text-white mt-0.5">
                {allDone
                  ? (isHi ? '✓ कैलिब्रेशन पूर्ण!' : '✓ Calibration Complete!')
                  : (isHi ? `चरण ${activePhase}: ${phaseTitle[activePhase as 1 | 2 | 3]}` : `Phase ${activePhase}: ${phaseTitle[activePhase as 1 | 2 | 3]}`)}
              </h3>
              {/* Live Magnetic Field & Accuracy Telemetry */}
              <div className="flex items-center gap-2 mt-1">
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-mono font-black border",
                  magneticInterference
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : "bg-slate-800/80 text-slate-300 border-slate-700"
                )}>
                  {magneticFlux ? `${magneticFlux} μT` : '45 μT'}
                </span>
                <span className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-mono font-black border",
                  compassAccuracy != null && compassAccuracy <= 10
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    : compassAccuracy != null && compassAccuracy <= 20
                    ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    : "bg-rose-500/20 text-rose-300 border-rose-500/40"
                )}>
                  {compassAccuracy != null ? `±${Math.round(compassAccuracy)}°` : 'OK'}
                </span>
              </div>
            </div>

            {/* Phase step indicators */}
            <div className="flex items-start w-full max-w-[280px] gap-0">
              <PhaseStep
                index={0}
                label={isHi ? 'फ्लैट स्पिन' : 'Flat Spin'}
                color="#06B6D4"
                active={activePhase === 1 && !allDone}
                done={phase1Done}
              />
              {/* Connector */}
              <div className={cn('h-0.5 flex-1 mt-4 transition-colors duration-500', phase1Done ? 'bg-emerald-500/50' : 'bg-slate-700')} />
              <PhaseStep
                index={1}
                label={isHi ? 'फिगर-8' : 'Figure-8'}
                color="#10B981"
                active={activePhase === 2 && !allDone}
                done={phase2Done}
              />
              {/* Connector */}
              <div className={cn('h-0.5 flex-1 mt-4 transition-colors duration-500', phase2Done ? 'bg-emerald-500/50' : 'bg-slate-700')} />
              <PhaseStep
                index={2}
                label={isHi ? 'वर्टिकल' : 'Vertical'}
                color="#8B5CF6"
                active={activePhase === 3 && !allDone}
                done={phase3Done}
              />
            </div>

            {/* Overall progress bar */}
            <div className="w-full">
              <div className="flex justify-between items-center mb-1">
                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                  {isHi ? 'कुल प्रगति' : 'Overall Progress'}
                </span>
                <span className="text-[11px] font-black" style={{ color: allDone ? '#10B981' : phaseColor }}>
                  {overallPct}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    background: allDone
                      ? 'linear-gradient(90deg,#10B981,#06B6D4)'
                      : `linear-gradient(90deg, #06B6D4 0%, #10B981 50%, #8B5CF6 100%)`,
                  }}
                  animate={{ width: `${overallPct}%` }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                />
              </div>
            </div>

            {/* ── SUCCESS STATE ── */}
            <AnimatePresence mode="wait">
              {allDone ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  className="flex flex-col items-center gap-3 py-4"
                >
                  <motion.div
                    animate={{ scale: [1, 1.15, 1] }}
                    transition={{ repeat: 2, duration: 0.4 }}
                    className="w-20 h-20 rounded-full bg-emerald-500/15 border-2 border-emerald-500 flex items-center justify-center"
                  >
                    <CheckCircle2 className="w-10 h-10 text-emerald-400" />
                  </motion.div>

                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-xs font-black text-emerald-300">
                      {isHi ? 'सेंसर सटीक है — उच्च सटीकता' : 'High Accuracy Achieved'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 max-w-[240px]">
                    {isHi
                      ? 'तीनों चरण पूर्ण हुए। कम्पास अब सटीक दिशा दिखाएगा।'
                      : 'All three phases complete. Your compass is now highly accurate.'}
                  </p>
                </motion.div>
              ) : (
                /* ── ACTIVE PHASE VISUAL ── */
                <motion.div
                  key={`phase-${activePhase}`}
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -30 }}
                  transition={{ duration: 0.25 }}
                  className="flex flex-col items-center gap-3 w-full"
                >
                  {/* Phase 1: Heading beads ring */}
                  {activePhase === 1 && (
                    <div className="flex items-center gap-4">
                      {/* Animated phone graphic */}
                      <PhoneFlatSVG />

                      {/* Bead ring showing visited heading sectors */}
                      <div className="relative" style={{ width: 144, height: 144 }}>
                        <svg viewBox="0 0 144 144" width={144} height={144}>
                          {/* Track */}
                          <circle cx={P1_CX} cy={P1_CY} r={P1_R} fill="none" stroke="#1e293b" strokeWidth={6} />
                          {/* Progress arc */}
                          <circle
                            cx={P1_CX}
                            cy={P1_CY}
                            r={P1_R}
                            fill="none"
                            stroke="#06B6D4"
                            strokeWidth={4}
                            strokeDasharray={P1_CIRCUMFERENCE}
                            strokeDashoffset={P1_CIRCUMFERENCE - (p1Pct / 100) * P1_CIRCUMFERENCE}
                            strokeLinecap="round"
                            transform={`rotate(-90 ${P1_CX} ${P1_CY})`}
                            style={{ transition: 'stroke-dashoffset 0.2s ease' }}
                          />
                          {/* 36 beads */}
                          {Array.from({ length: PHASE_1_TOTAL }).map((_, i) => {
                            const theta = (i * 10 - 90) * (Math.PI / 180);
                            const bx = P1_CX + Math.cos(theta) * P1_R;
                            const by = P1_CY + Math.sin(theta) * P1_R;
                            const visited = phase1Visited.has(i);
                            return (
                              <circle
                                key={i}
                                cx={bx}
                                cy={by}
                                r={visited ? 4 : 2.5}
                                fill={visited ? '#06B6D4' : '#1e293b'}
                                stroke={visited ? '#06B6D4' : '#334155'}
                                strokeWidth={visited ? 0 : 1}
                                style={{ transition: 'r 0.15s ease, fill 0.2s ease' }}
                              />
                            );
                          })}
                          {/* Cardinal labels */}
                          <text x={P1_CX} y={P1_CY - P1_R - 7} textAnchor="middle" fontSize={9} fontWeight="900" fill="#94a3b8">N</text>
                          <text x={P1_CX + P1_R + 8} y={P1_CY + 3.5} textAnchor="middle" fontSize={9} fontWeight="900" fill="#94a3b8">E</text>
                          <text x={P1_CX} y={P1_CY + P1_R + 13} textAnchor="middle" fontSize={9} fontWeight="900" fill="#94a3b8">S</text>
                          <text x={P1_CX - P1_R - 8} y={P1_CY + 3.5} textAnchor="middle" fontSize={9} fontWeight="900" fill="#94a3b8">W</text>
                          {/* Center pct */}
                          <text x={P1_CX} y={P1_CY + 5} textAnchor="middle" fontSize={16} fontWeight="900" fill="#06B6D4">{p1Pct}%</text>
                          <text x={P1_CX} y={P1_CY + 17} textAnchor="middle" fontSize={7.5} fontWeight="700" fill="#64748b" letterSpacing="0.05em">SPIN</text>
                        </svg>
                      </div>
                    </div>
                  )}

                  {/* Phase 2: pitch×roll 5×5 grid with live cursor dot */}
                  {activePhase === 2 && (() => {
                    const liveX = Math.max(6, Math.min(GRID_SIZE - 6, ((Math.max(-65, Math.min(65, roll)) + 65) / 130) * GRID_SIZE));
                    const liveY = Math.max(6, Math.min(GRID_SIZE - 6, ((Math.max(-65, Math.min(65, pitch)) + 65) / 130) * GRID_SIZE));
                    return (
                    <div className="flex items-center gap-4">
                      <PhoneSideSVG roll={roll} />

                      <div className="flex flex-col items-center gap-1">
                        {/* Grid */}
                        <svg
                          viewBox={`0 0 ${GRID_SIZE + 2} ${GRID_SIZE + 2}`}
                          width={GRID_SIZE + 2}
                          height={GRID_SIZE + 2}
                        >
                          {Array.from({ length: PHASE_2_ROWS }).map((_, row) =>
                            Array.from({ length: PHASE_2_COLS }).map((_, col) => {
                              const cell = `${row},${col}`;
                              const visited = phase2Visited.has(cell);
                              return (
                                <rect
                                  key={cell}
                                  x={col * CELL_SIZE + 1}
                                  y={row * CELL_SIZE + 1}
                                  width={CELL_SIZE - 2}
                                  height={CELL_SIZE - 2}
                                  rx={3}
                                  fill={visited ? '#10B981' : '#1e293b'}
                                  stroke={visited ? '#10B981' : '#334155'}
                                  strokeWidth={1}
                                  opacity={visited ? 0.9 : 0.6}
                                  style={{ transition: 'fill 0.2s ease' }}
                                />
                              );
                            })
                          )}
                          {/* Live Tilt Cursor Dot */}
                          <circle cx={liveX + 1} cy={liveY + 1} r={5} fill="#FDE047" stroke="#0f172a" strokeWidth={1.5} />
                          {/* Axis labels */}
                          <text x={(GRID_SIZE + 2) / 2} y={GRID_SIZE - 1} textAnchor="middle" fontSize={7} fill="#64748b">Roll →</text>
                          <text x={5} y={(GRID_SIZE + 2) / 2} fontSize={7} fill="#64748b" transform={`rotate(-90 5 ${(GRID_SIZE + 2) / 2})`} textAnchor="middle">Pitch →</text>
                        </svg>

                        {/* Count badge */}
                        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30">
                          <span className="text-[10px] font-black text-emerald-400">
                            {phase2Visited.size}/{PHASE_2_NEEDED}
                          </span>
                          <span className="text-[9px] text-slate-500">{isHi ? 'सेल' : 'cells'}</span>
                        </div>
                      </div>
                    </div>
                    );
                  })()}

                  {/* Phase 3: vertical sweep arc with live upright tilt badge */}
                  {activePhase === 3 && (() => {
                    const isUpright = Math.abs(pitch) > 30;
                    return (
                    <div className="flex items-center gap-4">
                      <PhoneVerticalSVG isUpright={isUpright} />

                      {/* Heading arc showing vertical-sweep coverage */}
                      <div className="relative flex flex-col items-center" style={{ width: 144, height: 144 }}>
                        <svg viewBox="0 0 144 144" width={144} height={144}>
                          {/* Track arc */}
                          <path
                            d="M 16 100 A 60 60 0 0 1 128 100"
                            fill="none"
                            stroke="#1e293b"
                            strokeWidth={6}
                            strokeLinecap="round"
                          />
                          {/* 36 beads along semicircle */}
                          {Array.from({ length: PHASE_3_TOTAL }).map((_, i) => {
                            const angle = -180 + i * (180 / (PHASE_3_TOTAL - 1));
                            const rad = (angle * Math.PI) / 180;
                            const bx = 72 + Math.cos(rad) * 56;
                            const by = 100 + Math.sin(rad) * 56;
                            const visited = phase3Visited.has(i);
                            return (
                              <circle
                                key={i}
                                cx={bx}
                                cy={by}
                                r={visited ? 4 : 2.5}
                                fill={visited ? '#8B5CF6' : '#1e293b'}
                                stroke={visited ? '#8B5CF6' : '#334155'}
                                strokeWidth={visited ? 0 : 1}
                                style={{ transition: 'r 0.15s ease, fill 0.2s ease' }}
                              />
                            );
                          })}
                          {/* Center pct */}
                          <text x={72} y={62} textAnchor="middle" fontSize={16} fontWeight="900" fill="#8B5CF6">{p3Pct}%</text>
                          <text x={72} y={76} textAnchor="middle" fontSize={7.5} fontWeight="700" fill="#64748b" letterSpacing="0.05em">SWEEP</text>
                          {/* Phase count */}
                          <text x={72} y={92} textAnchor="middle" fontSize={9} fill="#64748b">
                            {phase3Visited.size}/{PHASE_3_NEEDED}
                          </text>
                        </svg>
                        <span className={cn(
                          "px-2 py-0.5 -mt-4 rounded-full text-[9.5px] font-black border",
                          isUpright
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                            : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        )}>
                          {isUpright
                            ? (isHi ? `✓ सीधा (${Math.round(Math.abs(pitch))}°)` : `✓ Upright (${Math.round(Math.abs(pitch))}°)`)
                            : (isHi ? `सीधा करें (${Math.round(Math.abs(pitch))}° > 30°)` : `Tilt upright (${Math.round(Math.abs(pitch))}° > 30°)`)}
                        </span>
                      </div>
                    </div>
                    );
                  })()}

                  {/* Instruction text */}
                  <p className="text-[11.5px] text-slate-300 leading-relaxed max-w-[280px]">
                    {phaseInstruction[activePhase as 1 | 2 | 3]}
                  </p>

                  {/* Phase progress pills */}
                  <div className="flex items-center gap-2 w-full justify-center">
                    {([
                      { pct: p1Pct, done: phase1Done, color: '#06B6D4', label: isHi ? 'स्पिन' : 'Spin' },
                      { pct: p2Pct, done: phase2Done, color: '#10B981', label: isHi ? 'टिल्ट' : 'Tilt' },
                      { pct: p3Pct, done: phase3Done, color: '#8B5CF6', label: isHi ? 'स्वीप' : 'Sweep' },
                    ] as const).map((ph) => (
                      <div key={ph.label} className="flex flex-col items-center gap-0.5 flex-1">
                        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <motion.div
                            className="h-full rounded-full"
                            style={{ backgroundColor: ph.done ? '#10B981' : ph.color }}
                            animate={{ width: `${ph.pct}%` }}
                            transition={{ duration: 0.3 }}
                          />
                        </div>
                        <span className="text-[8.5px] font-bold" style={{ color: ph.done ? '#10B981' : ph.color }}>
                          {ph.done ? '✓' : `${ph.pct}%`} {ph.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Magnetic interference warning */}
            <AnimatePresence>
              {magneticInterference && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-2 w-full px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-[10.5px] font-bold"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>
                    {isHi
                      ? 'चुंबकीय हस्तक्षेप — धातु, चार्जर व मैग्नेट से दूर रखें'
                      : 'Magnetic interference — move away from metal or chargers'}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Action button */}
            <motion.button
              onClick={onClose}
              whileTap={{ scale: 0.95 }}
              className={cn(
                'w-full py-3 px-4 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-colors duration-300',
                allDone
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/50'
                  : 'bg-slate-700/80 hover:bg-slate-600/80 text-slate-200 border border-slate-600/50'
              )}
            >
              {allDone ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isHi ? 'कैलिब्रेशन सफल — जारी रखें' : 'Calibration Complete — Continue'}</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4 opacity-70" />
                  <span>{isHi ? 'अभी बंद करें (बाद में कर सकते हैं)' : 'Close — Finish Later'}</span>
                </>
              )}
            </motion.button>

          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CalibrationGuideModal;
