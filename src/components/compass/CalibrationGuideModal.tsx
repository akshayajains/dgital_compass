import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, CheckCircle2, RotateCcw, AlertTriangle, X, ArrowUp, ArrowRight, ArrowDown, ArrowLeft, RefreshCw, Target } from 'lucide-react';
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

const CX = 130;
const CY = 130;
const RADIUS = 92;
const VIEWBOX_SIZE = 260;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const TOTAL_SEGMENTS = 36;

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
  const isLight = theme === 'light';

  const [activeTab, setActiveTab] = useState<'roll' | 'figure8'>('roll');
  const [visitedSegments, setVisitedSegments] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState<number>(0);
  const [isCalibrated, setIsCalibrated] = useState<boolean>(false);

  // Ball position state (SVG screen coordinates)
  const [ballPos, setBallPos] = useState<{ x: number; y: number }>({ x: CX, y: CY });
  const [targetHint, setTargetHint] = useState<{ dir: string; labelHi: string; labelEn: string }>({
    dir: 'up',
    labelHi: 'फोन आगे / ऊपर झुकाएँ ⬆',
    labelEn: 'Tilt Phone Forward ⬆'
  });

  const completedRef = useRef<boolean>(false);
  const hasSensorRef = useRef<boolean>(false);
  const visitedRef = useRef<Set<number>>(new Set());
  const lastHapticTimeRef = useRef<number>(0);

  // Dynamic baseline holding angle (Tare) so the ball sits centered at user's natural posture
  const baselineRef = useRef<{ pitch: number; roll: number } | null>(null);

  // Reset baseline to current holding angle
  const handleTareCenter = useCallback(() => {
    baselineRef.current = { pitch, roll };
    setBallPos({ x: CX, y: CY });
    try {
      Haptics.impact({ style: ImpactStyle.Light });
    } catch {}
  }, [pitch, roll]);

  // Calculate nearest unvisited sector to guide the user
  const updateGuidance = useCallback((visited: Set<number>) => {
    if (visited.size >= TOTAL_SEGMENTS * 0.75) {
      setTargetHint({ dir: 'done', labelHi: 'कैलिब्रेशन सफल!', labelEn: 'Calibration Complete!' });
      return;
    }

    // Quadrant unvisited counts:
    // Top (32..35, 0..4), Right (5..13), Bottom (14..22), Left (23..31)
    let topCount = 0, rightCount = 0, bottomCount = 0, leftCount = 0;
    for (let i = 0; i < TOTAL_SEGMENTS; i++) {
      if (!visited.has(i)) {
        if (i >= 32 || i <= 4) topCount++;
        else if (i >= 5 && i <= 13) rightCount++;
        else if (i >= 14 && i <= 22) bottomCount++;
        else leftCount++;
      }
    }

    const maxMissing = Math.max(topCount, rightCount, bottomCount, leftCount);
    if (maxMissing === topCount) {
      setTargetHint({ dir: 'up', labelHi: 'फोन आगे / ऊपर झुकाएँ ⬆', labelEn: 'Tilt Phone Forward ⬆' });
    } else if (maxMissing === rightCount) {
      setTargetHint({ dir: 'right', labelHi: 'फोन दाईं ओर झुकाएँ ➔', labelEn: 'Tilt Phone Right ➔' });
    } else if (maxMissing === bottomCount) {
      setTargetHint({ dir: 'down', labelHi: 'फोन अपनी ओर / नीचे झुकाएँ ⬇', labelEn: 'Tilt Phone Toward You ⬇' });
    } else {
      setTargetHint({ dir: 'left', labelHi: 'फोन बाईं ओर झुकाएँ ⬅', labelEn: 'Tilt Phone Left ⬅' });
    }
  }, []);

  // Process sensor tilt sample
  const ingestSample = useCallback(
    (rawPitch: number, rawRoll: number) => {
      hasSensorRef.current = true;

      // Auto-tare baseline on first valid reading
      if (baselineRef.current === null) {
        baselineRef.current = { pitch: rawPitch, roll: rawRoll };
      }

      // Relative tilt from user's resting posture
      const relPitch = rawPitch - baselineRef.current.pitch;
      const relRoll = rawRoll - baselineRef.current.roll;

      // Realistic marble roll mapping:
      // When user tilts phone forward (top edge dips down):
      // In native orientation, pitch decreases relative to baseline -> ball rolls UP towards top (-Y in SVG).
      // When user tilts phone towards them (top edge rises): ball rolls DOWN (+Y in SVG).
      // When user tilts phone right (right edge dips down): roll increases -> ball rolls RIGHT (+X in SVG).
      // When user tilts phone left (left edge dips down): roll decreases -> ball rolls LEFT (-X in SVG).
      const clampedRoll = Math.max(-25, Math.min(25, relRoll));
      const clampedPitch = Math.max(-25, Math.min(25, relPitch));

      const tiltMagnitude = Math.sqrt(clampedRoll * clampedRoll + clampedPitch * clampedPitch);

      let currentX = CX;
      let currentY = CY;

      if (tiltMagnitude > 0.8) {
        // Roll right (+roll) -> +X; Roll left (-roll) -> -X
        const normX = clampedRoll / tiltMagnitude;
        // Tilt forward (-pitch) -> -Y (UP); Tilt back (+pitch) -> +Y (DOWN)
        const normY = clampedPitch / tiltMagnitude;

        // Reach outer track smoothly when tilted >= 10°
        const dist = Math.min(RADIUS, (tiltMagnitude / 10) * RADIUS);
        currentX = CX + normX * dist;
        currentY = CY + normY * dist;
      }

      setBallPos({ x: currentX, y: currentY });

      // Check if ball touches perimeter beads (at least 65% of radius)
      const distFromCenter = Math.sqrt((currentX - CX) * (currentX - CX) + (currentY - CY) * (currentY - CY));
      if (distFromCenter >= RADIUS * 0.65) {
        // 12 o'clock is -90° in standard Cartesian, maps to 0° clockDeg
        const angleRad = Math.atan2(currentY - CY, currentX - CX);
        const clockDeg = ((angleRad * 180) / Math.PI + 90 + 360) % 360;
        const seg = Math.floor(clockDeg / (360 / TOTAL_SEGMENTS)) % TOTAL_SEGMENTS;

        if (!visitedRef.current.has(seg)) {
          const next = new Set(visitedRef.current);
          next.add(seg);
          visitedRef.current = next;
          setVisitedSegments(new Set(next));

          const pct = Math.min(100, Math.round((next.size / (TOTAL_SEGMENTS * 0.75)) * 100));
          setProgress(pct);
          updateGuidance(next);

          // Micro-haptic tick on each newly captured bead
          const now = Date.now();
          if (now - lastHapticTimeRef.current > 60) {
            lastHapticTimeRef.current = now;
            try {
              Haptics.impact({ style: ImpactStyle.Light });
            } catch {}
          }

          if (!completedRef.current && next.size >= TOTAL_SEGMENTS * 0.75) {
            completedRef.current = true;
            setIsCalibrated(true);
            try {
              Haptics.impact({ style: ImpactStyle.Heavy });
            } catch {}
            onCalibrationComplete?.();
          }
        }
      }
    },
    [onCalibrationComplete, updateGuidance]
  );

  // Drive from props (Native Android stream from CompassView)
  useEffect(() => {
    if (!isOpen) return;
    if (heading !== null || pitch !== 0 || roll !== 0) {
      ingestSample(pitch, roll);
    }
  }, [isOpen, heading, pitch, roll, ingestSample]);

  // Fallback orientation listener & browser simulation
  useEffect(() => {
    if (!isOpen) {
      setBallPos({ x: CX, y: CY });
      setVisitedSegments(new Set());
      setProgress(0);
      setIsCalibrated(false);
      completedRef.current = false;
      hasSensorRef.current = false;
      visitedRef.current = new Set();
      baselineRef.current = null;
      return;
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      ingestSample(e.beta, e.gamma);
    };
    window.addEventListener('deviceorientation', handleOrientation);

    // Desktop browser simulation fallback only if no physical sensor events arrive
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
          const simPitch = Math.sin(rad) * 16;
          const simRoll = Math.cos(rad) * 16;
          ingestSample(simPitch, simRoll);
        }, 75);
      }
    }, 1800);

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      clearTimeout(timeout);
      if (simInterval) clearInterval(simInterval);
    };
  }, [isOpen, ingestSample]);

  if (!isOpen) return null;

  const progressOffset = CIRCUMFERENCE - (progress / 100) * CIRCUMFERENCE;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 15 }}
          className={cn(
            'w-full max-w-sm rounded-3xl border p-5 shadow-2xl relative overflow-hidden flex flex-col items-center text-center',
            isLight
              ? 'bg-[#FAF3E8] border-[#C9A67E] text-[#3E2718]'
              : 'bg-[#1C1815] border-[#8B5A2B]/40 text-[#F5EADB]'
          )}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full hover:bg-black/10 active:scale-90 transition-transform text-[#3E2718] dark:text-stone-300"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Heading badge */}
          <div className="flex items-center gap-1.5 mb-1">
            <Sparkles className="w-4 h-4 text-amber-600 animate-pulse" />
            <span className="text-[11.5px] font-black uppercase tracking-[0.2em] text-amber-700 dark:text-amber-400">
              {isHi ? 'सेंसर व कम्पास कैलिब्रेशन' : 'Compass Sensor Calibration'}
            </span>
          </div>

          <h3 className="text-lg font-black font-serif mb-1 text-[#3E2718] dark:text-amber-100">
            {isCalibrated
              ? (isHi ? '✓ कैलिब्रेशन पूर्ण!' : '✓ Calibration Complete!')
              : (isHi ? 'गेंद को घेरे में घुमाएँ' : 'Roll the Ball in the Circle')}
          </h3>

          {/* Mode Tabs: Roll Ball vs Figure-8 */}
          <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-xl border border-[#C9A67E]/40 mb-2">
            <button
              onClick={() => setActiveTab('roll')}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                activeTab === 'roll'
                  ? "bg-[#5C3818] text-amber-100 shadow-sm"
                  : "text-[#6E4828] dark:text-stone-400"
              )}
            >
              {isHi ? '🔘 360° रोल (Roll Disc)' : '🔘 360° Roll Disc'}
            </button>
            <button
              onClick={() => setActiveTab('figure8')}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold transition-all",
                activeTab === 'figure8'
                  ? "bg-[#5C3818] text-amber-100 shadow-sm"
                  : "text-[#6E4828] dark:text-stone-400"
              )}
            >
              {isHi ? '♾️ 8-आकार गति (Figure 8)' : '♾️ Figure 8 Wave'}
            </button>
          </div>

          {/* TAB 1: 360° Interactive Roll Disc */}
          {activeTab === 'roll' ? (
            <div className="flex flex-col items-center w-full">
              {/* Guidance Row: Direction Hint + Tare Center Button */}
              <div className="flex items-center justify-between w-full max-w-[250px] gap-2 mb-1.5">
                <div className={cn(
                  "px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider flex items-center gap-1 border transition-all truncate",
                  isCalibrated
                    ? "bg-emerald-100 text-emerald-900 border-emerald-400 shadow-sm"
                    : "bg-amber-100 text-amber-900 border-amber-300"
                )}>
                  {isCalibrated ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{isHi ? 'सेंसर सटीक' : 'Accurate'}</span>
                    </>
                  ) : (
                    <>
                      {targetHint.dir === 'up' && <ArrowUp className="w-3.5 h-3.5 text-amber-700 animate-bounce shrink-0" />}
                      {targetHint.dir === 'right' && <ArrowRight className="w-3.5 h-3.5 text-amber-700 animate-bounce shrink-0" />}
                      {targetHint.dir === 'down' && <ArrowDown className="w-3.5 h-3.5 text-amber-700 animate-bounce shrink-0" />}
                      {targetHint.dir === 'left' && <ArrowLeft className="w-3.5 h-3.5 text-amber-700 animate-bounce shrink-0" />}
                      <span className="truncate">{isHi ? targetHint.labelHi : targetHint.labelEn}</span>
                    </>
                  )}
                </div>

                {/* 1-Tap Tare / Reset Center */}
                <button
                  onClick={handleTareCenter}
                  title={isHi ? 'गेंद को केंद्र में सेट करें' : 'Tare ball to center at current tilt'}
                  className={cn(
                    "px-2 py-1 rounded-full border text-[10.5px] font-bold flex items-center gap-1 shrink-0 transition-all active:scale-90",
                    isLight ? "bg-[#F0E4D2] text-[#5C3818] border-[#C9A67E]" : "bg-white/10 text-stone-200 border-white/15"
                  )}
                >
                  <Target className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  <span>{isHi ? 'केंद्र' : 'Zero'}</span>
                </button>
              </div>

              {/* Rolling Ball Arena */}
              <div className="relative my-1 flex items-center justify-center" style={{ width: 230, height: 230 }}>
                <svg
                  viewBox={'0 0 ' + VIEWBOX_SIZE + ' ' + VIEWBOX_SIZE}
                  width={230}
                  height={230}
                  style={{ overflow: 'visible' }}
                >
                  <defs>
                    <radialGradient id="marbleBall" cx="35%" cy="35%" r="65%">
                      <stop offset="0%" stopColor="#FFF9E6" />
                      <stop offset="40%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#B45309" />
                    </radialGradient>
                    <radialGradient id="greenBall" cx="35%" cy="35%" r="65%">
                      <stop offset="0%" stopColor="#DCFCE7" />
                      <stop offset="40%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#047857" />
                    </radialGradient>
                    <filter id="ballShadow" x="-40%" y="-40%" width="180%" height="180%">
                      <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="rgba(0,0,0,0.35)" />
                    </filter>
                  </defs>

                  {/* Outer Disc Track Surface */}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={RADIUS + 14}
                    fill={isLight ? '#F5EADB' : '#14110E'}
                    stroke={isLight ? '#C9A67E' : '#8B5A2B'}
                    strokeWidth={2}
                  />

                  {/* Dashed Groove Track */}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={RADIUS}
                    fill="none"
                    stroke={isLight ? '#D2B48C' : '#5C3818'}
                    strokeWidth={1.5}
                    strokeDasharray="2 3"
                    opacity={0.6}
                  />

                  {/* Cardinal Label Markers */}
                  <text x={CX} y={CY - RADIUS - 6} textAnchor="middle" fontSize={10} fontWeight="900" fill="#8B5A2B">N</text>
                  <text x={CX + RADIUS + 8} y={CY + 3.5} textAnchor="middle" fontSize={9} fontWeight="bold" fill="#8B5A2B">E</text>
                  <text x={CX} y={CY + RADIUS + 12} textAnchor="middle" fontSize={9} fontWeight="bold" fill="#8B5A2B">S</text>
                  <text x={CX - RADIUS - 8} y={CY + 3.5} textAnchor="middle" fontSize={9} fontWeight="bold" fill="#8B5A2B">W</text>

                  {/* Progress Arc Ring */}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={RADIUS}
                    fill="none"
                    stroke={isCalibrated ? '#10B981' : '#F59E0B'}
                    strokeWidth={3.5}
                    strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={progressOffset}
                    strokeLinecap="round"
                    transform={'rotate(-90 ' + CX + ' ' + CY + ')'}
                    style={{ transition: 'stroke-dashoffset 0.2s ease, stroke 0.3s ease' }}
                  />

                  {/* 36 Reactive Perimeter Beads */}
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
                        r={isVisited ? 4.5 : 2.5}
                        fill={isVisited ? (isCalibrated ? '#10B981' : '#F59E0B') : (isLight ? '#C9A67E' : '#5C3818')}
                        opacity={isVisited ? 1 : 0.45}
                        style={{ transition: 'r 0.15s ease, fill 0.2s ease' }}
                      />
                    );
                  })}

                  {/* Center Flat Hub */}
                  <circle
                    cx={CX}
                    cy={CY}
                    r={32}
                    fill={isLight ? '#FAF3E8' : '#1C1815'}
                    stroke={isCalibrated ? '#10B981' : '#C9A67E'}
                    strokeWidth={1.5}
                  />
                  <text
                    x={CX}
                    y={CY + 5}
                    textAnchor="middle"
                    fontSize={19}
                    fontWeight="900"
                    fontFamily="monospace"
                    fill={isCalibrated ? '#10B981' : (isLight ? '#3E2718' : '#F5EADB')}
                  >
                    {progress}%
                  </text>
                  <text
                    x={CX}
                    y={CY + 18}
                    textAnchor="middle"
                    fontSize={8.5}
                    fontWeight="800"
                    letterSpacing="0.05em"
                    fill={isCalibrated ? '#10B981' : '#B45309'}
                  >
                    {isCalibrated ? (isHi ? '✓ पूर्ण' : 'DONE') : (isHi ? 'कवर' : 'COVERED')}
                  </text>

                  {/* The Rolling Marble (Physics-Aligned to User Movement) */}
                  <circle
                    cx={ballPos.x}
                    cy={ballPos.y}
                    r={11}
                    fill={isCalibrated ? 'url(#greenBall)' : 'url(#marbleBall)'}
                    filter="url(#ballShadow)"
                    style={{ transition: 'cx 0.08s ease-out, cy 0.08s ease-out' }}
                  />
                  {/* Marble Specular Glint */}
                  <circle
                    cx={ballPos.x - 3}
                    cy={ballPos.y - 3}
                    r={3}
                    fill="rgba(255,255,255,0.75)"
                    style={{ transition: 'cx 0.08s ease-out, cy 0.08s ease-out' }}
                  />
                </svg>
              </div>
            </div>
          ) : (
            /* TAB 2: Figure-8 Motion Guide */
            <div className="flex flex-col items-center py-4 my-2">
              <div className="relative w-48 h-28 flex items-center justify-center">
                {/* Looping Infinity SVG Track */}
                <svg viewBox="0 0 200 100" width={190} height={95}>
                  <path
                    d="M 50 50 C 10 15, 10 85, 50 50 C 90 15, 110 85, 150 50 C 190 15, 190 85, 150 50 C 110 15, 90 85, 50 50"
                    fill="none"
                    stroke="#D4AF37"
                    strokeWidth={3}
                    strokeDasharray="4 4"
                    opacity={0.8}
                  />
                  {/* Animated Phone Dot along Infinity Loop */}
                  <circle r={8} fill="#10B981" filter="drop-shadow(0 0 6px #10B981)">
                    <animateMotion
                      path="M 50 50 C 10 15, 10 85, 50 50 C 90 15, 110 85, 150 50 C 190 15, 190 85, 150 50 C 110 15, 90 85, 50 50"
                      dur="3s"
                      repeatCount="indefinite"
                    />
                  </circle>
                </svg>
              </div>

              <p className="text-xs font-semibold text-[#6E4828] dark:text-stone-300 max-w-[260px] leading-relaxed mt-2">
                {isHi
                  ? 'हाथ में फोन सीधा पकड़ें और हवा में "8" (अनंत ∞) का आकार बनाते हुए 3 बार घुमाएँ।'
                  : 'Hold phone horizontally and wave in a smooth figure-8 (infinity ∞) motion 3 times.'}
              </p>

              <div className="flex items-center gap-2 mt-3 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-xs font-black text-amber-800 dark:text-amber-300">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>{progress}% {isHi ? 'पूर्ण' : 'Calibrated'}</span>
              </div>
            </div>
          )}

          {/* Magnetic Interference Warning pill if active */}
          {magneticInterference && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-rose-400 bg-rose-50 text-rose-800 text-[11px] font-bold mb-2">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>{isHi ? 'चुंबकीय हस्तक्षेप — धातु व चार्जर से दूर रखें' : 'Magnetic Disturbance — Move away from metal'}</span>
            </div>
          )}

          {/* Action / Done Button */}
          <button
            onClick={onClose}
            className={cn(
              'w-full py-3 px-4 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all mt-2',
              isCalibrated
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/30'
                : 'bg-[#5C3818] hover:bg-[#3E2718] text-amber-100'
            )}
          >
            {isCalibrated ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-white" />
                <span>{isHi ? 'कैलिब्रेशन सफल — जारी रखें' : 'Calibration Successful — Continue'}</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                <span>{isHi ? 'पूर्ण / बंद करें' : 'Done / Close'}</span>
              </>
            )}
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default CalibrationGuideModal;
