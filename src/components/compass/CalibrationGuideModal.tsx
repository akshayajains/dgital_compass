import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, CheckCircle2, RotateCcw, AlertTriangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface CalibrationGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: string;
  theme: string;
  heading?: number | null;
  pitch?: number;
  roll?: number;
  magneticInterference?: boolean;
  onCalibrationComplete?: () => void;
}

const CX = 125;
const CY = 125;
const RADIUS = 92;
const VIEWBOX_SIZE = 250;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TOTAL_SEGMENTS = 36;
const COMPLETE_THRESHOLD = 80;

export const CalibrationGuideModal: React.FC<CalibrationGuideModalProps> = ({
  isOpen,
  onClose,
  language,
  theme,
  heading = null,
  pitch = 0,
  roll = 0,
  magneticInterference,
  onCalibrationComplete,
}) => {
  const isHi = language === 'hi';

  const [ballAngleDeg, setBallAngleDeg] = useState<number>(0);
  const [visitedSegments, setVisitedSegments] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState<number>(0);
  const [isCalibrated, setIsCalibrated] = useState<boolean>(false);

  const completedRef = useRef<boolean>(false);
  const hasSensorRef = useRef<boolean>(false);
  const visitedRef = useRef<Set<number>>(new Set());

  const angleRad = (ballAngleDeg * Math.PI) / 180;
  const ballX = CX + Math.sin(angleRad) * RADIUS;
  const ballY = CY - Math.cos(angleRad) * RADIUS;

  // Highlight circle — static at top (0°) as a starting guide
  const highlightX = CX;
  const highlightY = CY - RADIUS;

  const progressOffset = CIRCUMFERENCE - (progress / 100) * CIRCUMFERENCE;

  const ingestSample = useCallback(
    (beta: number, gamma: number) => {
      hasSensorRef.current = true;
      const rad = Math.atan2(gamma, -beta);
      const deg = ((rad * 180) / Math.PI + 360) % 360;
      setBallAngleDeg(deg);

      const seg = Math.floor(deg / 10) % TOTAL_SEGMENTS;
      if (!visitedRef.current.has(seg)) {
        const next = new Set(visitedRef.current);
        next.add(seg);
        visitedRef.current = next;
        setVisitedSegments(new Set(next));

        const pct = Math.round((next.size / TOTAL_SEGMENTS) * 100);
        setProgress(pct);

        if (!completedRef.current && pct >= COMPLETE_THRESHOLD) {
          completedRef.current = true;
          setIsCalibrated(true);
          try {
            Haptics.impact({ style: ImpactStyle.Heavy });
          } catch (e) {
            console.error('Calibration haptic feedback failed:', e);
          }
          onCalibrationComplete?.();
        }
      }
    },
    [onCalibrationComplete]
  );

  // Drive from native sensor props (Android/Capacitor)
  useEffect(() => {
    if (!isOpen) return;
    if (heading !== null || pitch !== 0 || roll !== 0) {
      ingestSample(pitch, roll);
    }
  }, [isOpen, heading, pitch, roll, ingestSample]);

  // Reset on close; add deviceorientation listener + desktop simulation fallback
  useEffect(() => {
    if (!isOpen) {
      setBallAngleDeg(0);
      setVisitedSegments(new Set());
      setProgress(0);
      setIsCalibrated(false);
      completedRef.current = false;
      hasSensorRef.current = false;
      visitedRef.current = new Set();
      return;
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      ingestSample(e.beta, e.gamma);
    };
    window.addEventListener('deviceorientation', handleOrientation);

    let simInterval: ReturnType<typeof setInterval> | null = null;
    let simAngle = 0;
    const timeout = setTimeout(() => {
      if (!hasSensorRef.current && !completedRef.current) {
        simInterval = setInterval(() => {
          if (completedRef.current) {
            if (simInterval) clearInterval(simInterval);
            return;
          }
          simAngle = (simAngle + 8) % 360;
          const rad = (simAngle * Math.PI) / 180;
          const simPitch = -Math.cos(rad) * 20;
          const simRoll = Math.sin(rad) * 20;
          ingestSample(simPitch, simRoll);
        }, 100);
      }
    }, 2500);

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      clearTimeout(timeout);
      if (simInterval) clearInterval(simInterval);
    };
  }, [isOpen, ingestSample]);

  if (!isOpen) return null;

  const isLight = theme === 'light';
  const palette = {
    card: isLight
      ? 'bg-gradient-to-b from-amber-50/95 to-amber-100/90 border-amber-500/30 text-amber-950'
      : 'bg-gradient-to-b from-[#1c1917]/95 via-[#181512]/95 to-black/95 border-amber-500/20 text-amber-100',
    closeBtn: isLight
      ? 'text-stone-500 hover:text-stone-900'
      : 'text-stone-300 hover:bg-white/10 hover:text-white',
    subText: isLight ? 'text-stone-500' : 'text-stone-300',
    trackCircle: isLight ? '#d97706' : '#92400e',
    progressRing: isCalibrated ? '#10b981' : '#f59e0b',
    interfereBg: isLight
      ? 'bg-amber-500/10 border-amber-500/40 text-amber-700'
      : 'bg-amber-500/10 border-amber-500/30 text-amber-300',
    interfereIcon: isLight ? 'text-amber-600' : 'text-amber-400',
    centerBg: isLight ? '#fef3c7' : '#1c1917',
    actionBtn: isCalibrated
      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-500/25'
      : 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-amber-500/20',
  };

  const coveredPct = Math.round((visitedSegments.size / TOTAL_SEGMENTS) * 100);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 20 }}
          className={cn(
            'w-full max-w-sm rounded-[2rem] border p-6 shadow-2xl relative overflow-hidden flex flex-col items-center text-center',
            palette.card
          )}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className={cn(
              'absolute top-4 right-4 p-2 rounded-full hover:bg-black/10 active:scale-90 transition-transform',
              palette.closeBtn
            )}
          >
            <X className="w-5 h-5" />
          </button>

          {/* Heading badge */}
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
            <span className="text-[12px] font-black uppercase tracking-[0.2em] text-amber-500">
              {isHi ? 'कम्पास कैलिब्रेशन' : 'Compass Calibration'}
            </span>
          </div>

          <h3
            className={cn(
              'text-lg font-black font-serif mb-1.5',
              isLight ? 'text-amber-950' : 'text-white'
            )}
          >
            {isHi ? 'गेंद को घेरे में घुमाएँ' : 'Roll the Ball Around the Circle'}
          </h3>

          <p className={cn('text-xs max-w-[280px] leading-relaxed mb-3 font-medium', palette.subText)}>
            {isHi
              ? 'फोन को धीरे-धीरे वृत्त (360°) या ∞ (8) के आकार में घुमाएं ताकि गेंद सभी खंडों को पूरा करे।'
              : 'Slowly tilt phone in a full 360° circle or figure-8 motion to roll the ball.'}
          </p>

          {/* Rolling Ball Circle Calibration */}
          <div className="relative mb-3 flex items-center justify-center" style={{ width: 220, height: 220 }}>
            <svg
              viewBox={'0 0 ' + VIEWBOX_SIZE + ' ' + VIEWBOX_SIZE}
              width={220}
              height={220}
              style={{ overflow: 'visible' }}
            >
              <defs>
                {/* 3D Rolling Sphere Gradients */}
                <radialGradient id="amberBall" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="35%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#b45309" />
                </radialGradient>
                <radialGradient id="emeraldBall" cx="35%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#a7f3d0" />
                  <stop offset="35%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#047857" />
                </radialGradient>
                <filter id="ballGlow" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="beadGlow" x="-60%" y="-60%" width="220%" height="220%">
                  <feGaussianBlur stdDeviation="2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Outer Guideline Groove */}
              <circle
                cx={CX}
                cy={CY}
                r={RADIUS}
                fill="none"
                stroke={palette.trackCircle}
                strokeWidth={1.5}
                strokeDasharray="2 4"
                opacity={0.35}
              />

              {/* Cardinal Markers */}
              <text x={CX} y={CY - RADIUS - 8} textAnchor="middle" fontSize={10} fontWeight="900" fill={palette.trackCircle} opacity={0.85}>N</text>
              <text x={CX + RADIUS + 10} y={CY + 3.5} textAnchor="middle" fontSize={9} fontWeight="bold" fill={palette.trackCircle} opacity={0.6}>E</text>
              <text x={CX} y={CY + RADIUS + 14} textAnchor="middle" fontSize={9} fontWeight="bold" fill={palette.trackCircle} opacity={0.6}>S</text>
              <text x={CX - RADIUS - 10} y={CY + 3.5} textAnchor="middle" fontSize={9} fontWeight="bold" fill={palette.trackCircle} opacity={0.6}>W</text>

              {/* Smooth Progress Arc Ring */}
              <circle
                cx={CX}
                cy={CY}
                r={RADIUS}
                fill="none"
                stroke={isCalibrated ? '#10b981' : '#f59e0b'}
                strokeWidth={3.5}
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={progressOffset}
                strokeLinecap="round"
                transform={'rotate(-90 ' + CX + ' ' + CY + ')'}
                opacity={0.7}
                style={{ transition: 'stroke-dashoffset 0.25s ease, stroke 0.3s ease' }}
              />

              {/* 36 Reactive Sector Beads */}
              {Array.from({ length: TOTAL_SEGMENTS }).map((_, i) => {
                const theta = (i * (360 / TOTAL_SEGMENTS) - 90) * (Math.PI / 180);
                const bx = CX + Math.cos(theta) * RADIUS;
                const by = CY + Math.sin(theta) * RADIUS;
                const isVisited = visitedSegments.has(i) || isCalibrated;
                return (
                  <circle
                    key={i}
                    cx={bx}
                    cy={by}
                    r={isVisited ? 4 : 2}
                    fill={isVisited ? (isCalibrated ? '#10b981' : '#f59e0b') : palette.trackCircle}
                    opacity={isVisited ? 1 : 0.25}
                    filter={isVisited ? 'url(#beadGlow)' : undefined}
                    style={{ transition: 'r 0.15s ease, fill 0.3s ease, opacity 0.3s ease' }}
                  />
                );
              })}

              {/* Central Telemetry Hub */}
              <circle
                cx={CX}
                cy={CY}
                r={36}
                fill={palette.centerBg}
                stroke={isCalibrated ? '#10b981' : palette.trackCircle}
                strokeWidth={1.5}
                opacity={0.95}
              />
              <circle
                cx={CX}
                cy={CY}
                r={28}
                fill="none"
                stroke={isCalibrated ? '#10b981' : palette.trackCircle}
                strokeWidth={1}
                strokeDasharray="2 3"
                opacity={0.35}
              />
              <text
                x={CX}
                y={CY + 5}
                textAnchor="middle"
                fontSize={21}
                fontWeight="900"
                fontFamily="monospace"
                fill={isCalibrated ? '#10b981' : (isLight ? '#78350f' : '#fef3c7')}
              >
                {progress}%
              </text>
              <text
                x={CX}
                y={CY + 18}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight="800"
                letterSpacing="0.06em"
                fill={isCalibrated ? '#10b981' : '#d97706'}
              >
                {isCalibrated ? (isHi ? '✓ पूर्ण' : 'DONE') : (isHi ? 'कवर' : 'COVERED')}
              </text>

              {/* Rolling 3D Calibration Sphere */}
              <circle
                cx={ballX}
                cy={ballY}
                r={10}
                fill={isCalibrated ? 'url(#emeraldBall)' : 'url(#amberBall)'}
                filter="url(#ballGlow)"
                style={{ transition: 'cx 0.06s linear, cy 0.06s linear' }}
              />
              {/* Specular Light Reflection on Sphere */}
              <circle
                cx={ballX - 2.8}
                cy={ballY - 2.8}
                r={3}
                fill="rgba(255,255,255,0.7)"
                style={{ transition: 'cx 0.06s linear, cy 0.06s linear' }}
              />
            </svg>
          </div>

          {/* Interference Badge */}
          {magneticInterference && (
            <div
              className={cn(
                'flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11.5px] font-bold mb-2.5',
                palette.interfereBg
              )}
            >
              <AlertTriangle className={cn('w-3.5 h-3.5', palette.interfereIcon)} />
              <span>
                {isHi
                  ? 'चुंबकीय हस्तक्षेप पहचाना गया — धातु से दूर रखें'
                  : 'Interference Detected — Move away from metal'}
              </span>
            </div>
          )}

          {/* Sector Coverage Meter & Status */}
          <div className="w-full max-w-[260px] flex flex-col gap-1.5 mb-4">
            <div className="flex items-center justify-between text-[11px] font-bold font-mono">
              <span className={isCalibrated ? 'text-emerald-500 font-black' : palette.subText}>
                {isCalibrated
                  ? (isHi ? '✓ 36/36 खंड पूर्ण' : '✓ 36/36 Sectors Complete')
                  : (isHi ? `${visitedSegments.size}/36 खंड कवर हुए` : `${visitedSegments.size}/36 Sectors Covered`)}
              </span>
              <span className={cn('font-black', isCalibrated ? 'text-emerald-500' : 'text-amber-500')}>
                {progress}%
              </span>
            </div>
            <div className={cn('w-full h-1.5 rounded-full overflow-hidden', isLight ? 'bg-amber-900/15' : 'bg-white/10')}>
              <div
                className={cn('h-full rounded-full transition-all duration-300', isCalibrated ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-500 to-yellow-400')}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Action button */}
          <button
            onClick={onClose}
            className={cn(
              'w-full py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all',
              palette.actionBtn
            )}
          >
            {isCalibrated ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{isHi ? 'कैलिब्रेशन सफल — जारी रखें' : 'Calibrated Successfully — Continue'}</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                <span>{isHi ? 'पूर्ण / बंद करें' : 'Done / Continue'}</span>
              </>
            )}
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CalibrationGuideModal;
