import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  Target, 
  Layers, 
  RotateCcw, 
  AlertTriangle, 
  CheckCircle2, 
  Lock, 
  Unlock, 
  TrendingUp, 
  Ruler, 
  Volume2, 
  VolumeX, 
  Crosshair, 
  Copy, 
  Check, 
  ArrowLeft, 
  ArrowRight, 
  ArrowUp, 
  ArrowDown, 
  RefreshCw, 
  Hand, 
  History, 
  Plus, 
  Trash2,
  Sliders,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { translations } from '@/lib/translations';
import { getAppThemePalette } from '@/lib/themePalettes';

interface Props {
  pitch: number;
  roll: number;
  tareOffset: { pitch: number; roll: number } | null;
  onToggleTare: () => void;
  theme: string;
  selectedStyle?: string;
  variantId?: string | null;
  triggerHaptic: () => void;
  onCalibrate?: () => void;
  playSound?: (type?: 'bell' | 'chime') => void;
}

interface ReadingEntry {
  id: number;
  time: string;
  pitch: number;
  roll: number;
  total: number;
}

export const AdvancedLevelView: React.FC<Props> = ({
  pitch,
  roll,
  tareOffset,
  onToggleTare,
  theme,
  selectedStyle,
  variantId,
  triggerHaptic,
  onCalibrate,
  playSound
}) => {
  const palette = getAppThemePalette(selectedStyle, variantId);
  const isLight = palette.isLight;
  const { language } = useLanguage();
  const isHi = language === 'hi';
  const t = translations[language] || translations.en;

  // View mode: Bullseye 2D circular surface vs Dual Tubular Spirit Vials vs Edge / Vertical Plumb
  const [subMode, setSubMode] = useState<'bullseye' | 'vials' | 'plumb'>('bullseye');

  // Freeze / Lock reading
  const [isLocked, setIsLocked] = useState(false);
  const [lockedPitch, setLockedPitch] = useState(0);
  const [lockedRoll, setLockedRoll] = useState(0);
  const [lockedTotal, setLockedTotal] = useState(0);

  // Hold to measure (quick toggle)
  const [isHeld, setIsHeld] = useState(false);
  const [heldPitch, setHeldPitch] = useState(0);
  const [heldRoll, setHeldRoll] = useState(0);
  const [heldTotal, setHeldTotal] = useState(0);

  // Surface angle mode: relative (tare-based) vs absolute (device hardware flat)
  const [angleMode, setAngleMode] = useState<'relative' | 'absolute'>('relative');

  // Unit Switcher: Degrees (°) vs Slope % (%) vs Pitch mm/m vs Pitch in/ft
  const [levelUnit, setLevelUnit] = useState<'deg' | 'percent' | 'mmPerM' | 'inPerFt'>(() => {
    try {
      const saved = localStorage.getItem('com.spiritual.compass.app_level_unit');
      if (saved === 'deg' || saved === 'percent' || saved === 'mmPerM' || saved === 'inPerFt') return saved as any;
    } catch (e) {
      console.error('Failed to load level unit preference:', e);
    }
    return 'deg';
  });

  const handleSetUnit = (u: 'deg' | 'percent' | 'mmPerM' | 'inPerFt') => {
    setLevelUnit(u);
    try { localStorage.setItem('com.spiritual.compass.app_level_unit', u); } catch (e) { console.error('Failed to save level unit preference:', e); }
    triggerHaptic();
  };

  const formatAngleUnit = useCallback((valDeg: number, unit: 'deg' | 'percent' | 'mmPerM' | 'inPerFt', includeSign: boolean = true) => {
    const sign = includeSign && valDeg >= 0 ? '+' : '';
    if (unit === 'deg') {
      return `${sign}${valDeg.toFixed(1)}°`;
    }
    if (unit === 'percent') {
      if (Math.abs(valDeg) >= 89.5) return `${sign}999%`;
      const p = Math.tan((valDeg * Math.PI) / 180) * 100;
      return `${sign}${p.toFixed(1)}%`;
    }
    if (unit === 'mmPerM') {
      if (Math.abs(valDeg) >= 89.5) return `${sign}999 mm/m`;
      const mm = Math.tan((valDeg * Math.PI) / 180) * 1000;
      return `${sign}${mm.toFixed(0)} mm/m`;
    }
    if (unit === 'inPerFt') {
      if (Math.abs(valDeg) >= 89.5) return `${sign}99 in/ft`;
      const inches = Math.tan((valDeg * Math.PI) / 180) * 12;
      return `${sign}${inches.toFixed(2)} in/ft`;
    }
    return `${sign}${valDeg.toFixed(1)}°`;
  }, []);

  // Sound toggle on reaching 0° level
  const [soundOnLevel, setSoundOnLevel] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_level_sound') !== 'false'; } catch { return true; }
  });

  // Reference lock: set current as 0°
  const [referenceLock, setReferenceLock] = useState<{ pitch: number; roll: number } | null>(null);

  // Permanent 180° Flip Hardware Bias Calibration (cancels factory accelerometer offset)
  const [hwBias, setHwBias] = useState<{ pitch: number; roll: number }>(() => {
    try {
      const saved = localStorage.getItem('com.spiritual.compass.level_hw_bias');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.pitch === 'number' && typeof parsed.roll === 'number') {
          return parsed;
        }
      }
    } catch {}
    return { pitch: 0, roll: 0 };
  });
  const [flipCalStep, setFlipCalStep] = useState<null | 1 | 2>(null);
  const [flipSample1, setFlipSample1] = useState<{ pitch: number; roll: number } | null>(null);

  // Target angle mode (e.g. 45° miter, 30° plumbing slope, 90° plumb)
  const [targetMode, setTargetMode] = useState(false);
  const [targetAngle, setTargetAngle] = useState(45);

  // Copy feedback
  const [copied, setCopied] = useState(false);

  // Celebration state on dead-center lock
  const [celebrate, setCelebrate] = useState(false);
  const celebrateTimerRef = useRef<number | null>(null);
  const wasLevelRef = useRef(false);

  // ── High-Performance Throttled Analytics State ──
  // Instead of updating React state at 60 Hz, stats are throttled to ~5 Hz (every 180ms)
  const [flatnessScore, setFlatnessScore] = useState(100);
  const [maxTilt, setMaxTilt] = useState(0);
  const [minTilt, setMinTilt] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const historyRef = useRef<number[]>([]);
  const lastStatsUpdateRef = useRef<number>(0);

  // Saved readings log (persisted)
  const [readings, setReadings] = useState<ReadingEntry[]>(() => {
    try { return JSON.parse(localStorage.getItem('com.spiritual.compass.app_readings') || '[]'); } catch { return []; }
  });

  // Web Audio chime generator fallback
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playWebAudioChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {
      console.error('Web audio chime failed in level view:', e);
    }
  }, []);

  // Effective tilt computation (with permanent hardware bias subtracted first)
  const truePitch = pitch - hwBias.pitch;
  const trueRoll = roll - hwBias.roll;
  const tarePitch = tareOffset?.pitch || 0;
  const tareRoll = tareOffset?.roll || 0;
  const refPitch = referenceLock?.pitch || 0;
  const refRoll = referenceLock?.roll || 0;

  const absPitch = truePitch;
  const absRoll = trueRoll;
  const relPitch = truePitch - tarePitch - refPitch;
  const relRoll = trueRoll - tareRoll - refRoll;

  const effPitch = angleMode === 'absolute' ? absPitch : relPitch;
  const effRoll = angleMode === 'absolute' ? absRoll : relRoll;
  const totalTilt = Math.sqrt(effPitch * effPitch + effRoll * effRoll);

  // Edge / Vertical Plumb deviation:
  // When held upright on bottom edge (|pitch| >= 45°), lateral roll is the edge levelness.
  // When held on side edge (|roll| >= 45°), pitch is the edge plumbness.
  const isEdgeUprightPitch = Math.abs(effPitch) >= 45 && Math.abs(effPitch) >= Math.abs(effRoll);
  const isEdgeUprightRoll = Math.abs(effRoll) >= 45 && Math.abs(effRoll) > Math.abs(effPitch);
  const plumbDeviation = isEdgeUprightPitch
    ? Math.abs(effRoll)
    : isEdgeUprightRoll
    ? Math.abs(effPitch)
    : totalTilt;
  const activeTilt = subMode === 'plumb' ? plumbDeviation : totalTilt;

  // Magnetic center snapping (<0.35° snap to 0 for tactile precision feeling)
  const isDeadCenter = activeTilt < 0.4;
  const snappedPitch = isDeadCenter ? effPitch * 0.3 : effPitch;
  const snappedRoll = isDeadCenter ? effRoll * 0.3 : effRoll;

  // Hysteresis on level detection (enter <= 0.8°, exit > 1.3°) to prevent chime/haptic flicker at boundary
  const [isLevelHyst, setIsLevelHyst] = useState<boolean>(() => activeTilt <= 0.8);
  useEffect(() => {
    setIsLevelHyst(prev => {
      if (!prev && activeTilt <= 0.8) return true;
      if (prev && activeTilt > 1.3) return false;
      return prev;
    });
  }, [activeTilt]);

  const isLevel = isLevelHyst;
  const isHighTilt = activeTilt >= 3.0;

  // ── Throttled Stats & Flatness Score Updater (5 Hz) ──
  useEffect(() => {
    const now = performance.now();
    historyRef.current.push(totalTilt);
    if (historyRef.current.length > 50) historyRef.current.shift();

    if (now - lastStatsUpdateRef.current >= 180) {
      lastStatsUpdateRef.current = now;

      // 1. Calculate flatness score from standard deviation
      const samples = historyRef.current;
      if (samples.length >= 5) {
        const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
        const variance = samples.reduce((s, v) => s + (v - avg) ** 2, 0) / samples.length;
        const stdDev = Math.sqrt(variance);
        const score = Math.max(0, Math.min(100, Math.round(100 - stdDev * 22)));
        setFlatnessScore(score);
      }

      // 2. Max/Min tracking
      setMaxTilt(m => Math.max(m, totalTilt));
      setMinTilt(m => (m === 0 ? totalTilt : Math.min(m, totalTilt)));

      // 3. Sparkline history
      setHistory(h => {
        const next = [...h, Math.round(totalTilt * 10) / 10];
        if (next.length > 24) next.shift();
        return next;
      });
    }
  }, [totalTilt]);

  // Haptic + chime audio feedback when entering level
  useEffect(() => {
    if (isLevel && !wasLevelRef.current) {
      triggerHaptic();
      if (soundOnLevel) {
        if (playSound) playSound('chime');
        else playWebAudioChime();
      }
      setCelebrate(true);
      if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = window.setTimeout(() => setCelebrate(false), 1400);
    }
    wasLevelRef.current = isLevel;
  }, [isLevel, soundOnLevel, triggerHaptic, playSound, playWebAudioChime]);

  // Handle freeze / hold
  const handleLock = () => {
    triggerHaptic();
    if (isLocked) {
      setIsLocked(false);
    } else {
      setLockedPitch(effPitch);
      setLockedRoll(effRoll);
      setLockedTotal(totalTilt);
      setIsLocked(true);
    }
  };

  const handleHold = () => {
    triggerHaptic();
    if (isHeld) {
      setIsHeld(false);
    } else {
      setHeldPitch(effPitch);
      setHeldRoll(effRoll);
      setHeldTotal(totalTilt);
      setIsHeld(true);
    }
  };

  const handleReferenceLock = () => {
    triggerHaptic();
    if (referenceLock) {
      setReferenceLock(null);
    } else {
      setReferenceLock({ pitch: truePitch - tarePitch, roll: trueRoll - tareRoll });
    }
  };

  const handleFlipStep = () => {
    triggerHaptic();
    if (flipCalStep === 1) {
      setFlipSample1({ pitch, roll });
      setFlipCalStep(2);
    } else if (flipCalStep === 2 && flipSample1) {
      const biasPitch = Math.round(((flipSample1.pitch + pitch) / 2) * 100) / 100;
      const biasRoll = Math.round(((flipSample1.roll + roll) / 2) * 100) / 100;
      const nextBias = { pitch: biasPitch, roll: biasRoll };
      setHwBias(nextBias);
      try { localStorage.setItem('com.spiritual.compass.level_hw_bias', JSON.stringify(nextBias)); } catch {}
      setFlipCalStep(null);
      setFlipSample1(null);
      if (playSound) playSound('chime');
      else playWebAudioChime();
    }
  };

  const handleResetHwBias = () => {
    triggerHaptic();
    const zeroBias = { pitch: 0, roll: 0 };
    setHwBias(zeroBias);
    setFlipCalStep(null);
    setFlipSample1(null);
    try { localStorage.removeItem('com.spiritual.compass.level_hw_bias'); } catch {}
  };

  const handleResetMaxMin = () => {
    triggerHaptic();
    setMaxTilt(0);
    setMinTilt(0);
  };

  const handleCopy = () => {
    triggerHaptic();
    const text = `Spirit Level: Pitch: ${displayPitch.toFixed(1)}°, Roll: ${displayRoll.toFixed(1)}°, Total Tilt: ${displayTotal.toFixed(1)}°, Grade: ${(Math.tan((displayTotal * Math.PI) / 180) * 100).toFixed(1)}%`;
    try {
      navigator.clipboard?.writeText(text);
    } catch (e) {
      console.error('Failed to copy to clipboard in level view:', e);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogReading = () => {
    triggerHaptic();
    const entry: ReadingEntry = {
      id: Date.now(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      pitch: displayPitch,
      roll: displayRoll,
      total: displayTotal
    };
    const next = [entry, ...readings].slice(0, 20);
    setReadings(next);
    try { localStorage.setItem('com.spiritual.compass.app_readings', JSON.stringify(next)); } catch (e) { console.error('Failed to save readings:', e); }
  };

  const handleClearReadings = () => {
    triggerHaptic();
    setReadings([]);
    try { localStorage.removeItem('com.spiritual.compass.app_readings'); } catch (e) { console.error('Failed to clear readings:', e); }
  };

  // Display values (locked vs held vs live)
  const displayPitch = isLocked ? lockedPitch : isHeld ? heldPitch : effPitch;
  const displayRoll = isLocked ? lockedRoll : isHeld ? heldRoll : effRoll;
  const displayVisualPitch = isLocked ? lockedPitch : isHeld ? heldPitch : snappedPitch;
  const displayVisualRoll = isLocked ? lockedRoll : isHeld ? heldRoll : snappedRoll;
  const displayTotal = isLocked ? lockedTotal : isHeld ? heldTotal : activeTilt;
  const displayLevel = isLocked ? lockedTotal <= 0.8 : isHeld ? heldTotal <= 0.8 : isLevel;
  const displayHigh = isLocked ? lockedTotal >= 3.0 : isHeld ? heldTotal >= 3.0 : isHighTilt;

  // Target angle mode calculations with hysteresis (enter <= 0.8°, exit > 1.3°)
  const targetDelta = Math.abs(displayTotal - targetAngle);
  const [onTargetHyst, setOnTargetHyst] = useState<boolean>(false);
  useEffect(() => {
    if (!targetMode) {
      setOnTargetHyst(false);
      return;
    }
    setOnTargetHyst(prev => {
      if (!prev && targetDelta <= 0.8) return true;
      if (prev && targetDelta > 1.3) return false;
      return prev;
    });
  }, [targetMode, targetDelta]);
  const onTarget = targetMode && onTargetHyst;
  const bannerLevel = targetMode ? onTarget : displayLevel;
  const bannerHigh = targetMode ? false : displayHigh;

  // Directional guidance arrows (assist user in flattening the surface)
  // r > 0 means left edge is UP (right edge is DOWN) -> Raise Right; p > 0 means top edge is UP (bottom edge is DOWN) -> Raise Bottom
  const guidance = useMemo(() => {
    if (displayLevel) return null;
    const p = displayPitch;
    const r = displayRoll;
    const parts: { icon: React.ReactNode; label: string; offset: string }[] = [];
    if (Math.abs(r) > 0.4) {
      parts.push({
        icon: r > 0 ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />,
        label: r > 0 ? (isHi ? 'दाएं उठाएं' : 'Raise Right') : (isHi ? 'बाएं उठाएं' : 'Raise Left'),
        offset: `${Math.abs(r).toFixed(1)}°`
      });
    }
    if (Math.abs(p) > 0.4) {
      parts.push({
        icon: p > 0 ? <ArrowDown className="w-3.5 h-3.5" /> : <ArrowUp className="w-3.5 h-3.5" />,
        label: p > 0 ? (isHi ? 'नीचे उठाएं' : 'Raise Bottom') : (isHi ? 'शीर्ष उठाएं' : 'Raise Top'),
        offset: `${Math.abs(p).toFixed(1)}°`
      });
    }
    return parts;
  }, [displayLevel, displayPitch, displayRoll, isHi]);

  // Derived engineering metrics
  const slopePercent = displayTotal > 89 ? '999+' : (Math.tan((displayTotal * Math.PI) / 180) * 100).toFixed(1);
  const roofRatio = displayTotal > 89 ? '999' : (Math.tan((displayTotal * Math.PI) / 180) * 12).toFixed(1);
  const mmPerMeter = displayTotal > 89 ? '999+' : (Math.tan((displayTotal * Math.PI) / 180) * 1000).toFixed(0);

  const flatnessLabel = flatnessScore >= 90 ? (isHi ? 'अति सपाट' : 'Ultra Flat')
    : flatnessScore >= 70 ? (isHi ? 'सपाट' : 'Flat')
    : flatnessScore >= 40 ? (isHi ? 'थोड़ा टेढ़ा' : 'Uneven')
    : (isHi ? 'अत्यंत टेढ़ा' : 'Very Uneven');

  const flatnessColor = flatnessScore >= 90
    ? (isLight ? 'text-teal-700' : 'text-emerald-400')
    : flatnessScore >= 70
    ? (isLight ? 'text-teal-700' : 'text-teal-400')
    : flatnessScore >= 40
    ? (isLight ? 'text-amber-700' : 'text-amber-400')
    : 'text-red-400';

  return (
    <div className={cn(
      "w-full max-w-xl flex flex-col items-center rounded-[28px] border p-3 select-none transition-all duration-300 shadow-2xl mb-4",
      palette.telemetryCardBg,
      palette.telemetryCardBorder,
      palette.appText
    )}>

      {/* ── Top Header Row ── */}
      <div className="w-full flex items-center justify-between px-1 mb-2">
        <div className="flex items-center gap-1.5">
          <div className={cn("w-2 h-2 rounded-full animate-pulse", bannerLevel ? "bg-emerald-400" : "bg-amber-400")} />
          <span className={cn(
            "text-[11px] font-black uppercase tracking-[0.20em]",
            palette.dirText
          )}>
            {isHi ? 'सटीक स्पिरिट लेवल' : 'Precision Spirit Level'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* 180° Flip Hardware Calibration trigger */}
          <button
            onClick={() => {
              triggerHaptic();
              setFlipCalStep(prev => (prev === null ? 1 : null));
              setFlipSample1(null);
            }}
            title={isHi ? '180° पलटकर हार्डवेयर सेंसर कैलिब्रेट करें' : '180° Flip Hardware Bias Calibration'}
            className={cn(
              "rounded-full border px-2 py-0.5 text-[11px] font-black uppercase tracking-wider flex items-center gap-1 transition-all active:scale-95 shadow-sm",
              flipCalStep !== null || Math.abs(hwBias.pitch) > 0.01 || Math.abs(hwBias.roll) > 0.01
                ? (isLight ? "border-teal-500 bg-teal-100 text-teal-900" : "border-emerald-400/60 bg-emerald-500/20 text-emerald-300")
                : (isLight ? "border-stone-300 bg-white text-stone-600 hover:text-stone-900" : "border-white/10 bg-white/5 text-stone-300 hover:text-white")
            )}
          >
            <RefreshCw className="w-2.5 h-2.5" />
            <span>{isHi ? '180° कैलिब' : '180° Cal'}</span>
          </button>

          {/* Tare Zero active badge */}
          {tareOffset && (
            <span className={cn(
              "px-2 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider border",
              isLight ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-amber-500/20 text-amber-300 border-amber-500/40"
            )}>
              TARED
            </span>
          )}

          {/* Freeze / Lock toggle */}
          <button
            onClick={handleLock}
            className={cn(
              "rounded-full border px-2 py-0.5 text-[12px] font-black uppercase tracking-wider flex items-center gap-1 transition-all active:scale-95 shadow-sm",
              isLocked
                ? (isLight ? "border-amber-500 bg-amber-100 text-amber-900" : "border-amber-400/60 bg-amber-400/20 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.3)]")
                : (isLight ? "border-stone-300 bg-white text-stone-500 hover:text-stone-900" : "border-white/10 bg-white/5 text-stone-300 hover:text-white")
            )}
          >
            {isLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
            {isLocked ? (isHi ? 'लॉक' : 'Locked') : (isHi ? 'लाइव' : 'Live')}
          </button>
        </div>
      </div>

      {/* ── 180° Flip Hardware Bias Calibration Drawer ── */}
      {flipCalStep !== null && (
        <div className={cn(
          "w-full rounded-2xl p-3 mb-2 border flex flex-col gap-2 shadow-md animate-in fade-in",
          isLight ? "bg-amber-50 border-amber-300 text-stone-900" : "bg-stone-900/95 border-amber-500/40 text-stone-100"
        )}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-amber-500">
              {isHi ? `180° हार्डवेयर कैलिब्रेशन (चरण ${flipCalStep}/2)` : `180° Hardware Calibration (Step ${flipCalStep}/2)`}
            </span>
            {(Math.abs(hwBias.pitch) > 0.01 || Math.abs(hwBias.roll) > 0.01) && (
              <button
                onClick={handleResetHwBias}
                className="text-[11px] font-bold underline text-rose-400 hover:text-rose-300"
              >
                {isHi ? 'रीसेट करें' : 'Reset Bias'}
              </button>
            )}
          </div>
          <p className={cn("text-[11.5px] leading-snug", isLight ? "text-stone-700" : "text-stone-300")}>
            {flipCalStep === 1
              ? (isHi
                  ? '1. फ़ोन को किसी भी समतल टेबल पर रखें (हल्का ढलान भी चलेगा) और "मापें" दबाएं।'
                  : '1. Place phone flat on any table (even slightly sloped) and tap Measure.')
              : (isHi
                  ? '2. अब उसी स्थान पर फ़ोन को 180° घुमाकर (उल्टा) रखें और "पूर्ण करें" दबाएं।'
                  : '2. Now rotate the phone 180° on the exact same spot and tap Finish.')}
          </p>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] font-mono opacity-80">
              {isHi ? 'सहेजा गया ऑफसेट:' : 'Saved Bias:'} P {hwBias.pitch.toFixed(2)}° / R {hwBias.roll.toFixed(2)}°
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => { setFlipCalStep(null); setFlipSample1(null); }}
                className={cn("px-2.5 py-1 rounded-xl text-[11px] font-bold border", isLight ? "bg-white border-stone-300 text-stone-700" : "bg-white/5 border-white/15 text-stone-300")}
              >
                {isHi ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                onClick={handleFlipStep}
                className="px-3 py-1 rounded-xl text-[11px] font-black uppercase bg-amber-500 text-stone-950 shadow-sm active:scale-95"
              >
                {flipCalStep === 1 ? (isHi ? 'मापें (1/2)' : 'Measure (1/2)') : (isHi ? 'पूर्ण करें ✓' : 'Finish ✓')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── HERO GLANCEABLE LEVEL STATUS BANNER ── */}
      <div className={cn(
        "w-full rounded-2xl p-3 mb-2 border flex items-center justify-between transition-all duration-300 shadow-lg relative overflow-hidden",
        celebrate && "scale-[1.02]",
        bannerLevel
          ? (isLight
              ? "bg-gradient-to-r from-teal-500 via-teal-600 to-teal-700 text-white border-teal-400 shadow-[0_0_25px_rgba(20,184,166,0.35)]"
              : "bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 text-stone-950 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.5)]")
          : bannerHigh
          ? (isLight
              ? "bg-gradient-to-r from-red-500 to-red-600 text-white border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.35)]"
              : "bg-gradient-to-r from-red-600 to-rose-700 text-white border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.45)]")
          : (isLight
              ? "bg-gradient-to-r from-amber-400 to-yellow-500 text-stone-950 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.3)]"
              : "bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-stone-950 border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.45)]")
      )}>
        <div className="flex items-center gap-2.5 z-10">
          {bannerLevel ? (
            <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0 shadow-inner">
              <CheckCircle2 className="w-5 h-5 text-current animate-pulse" />
            </div>
          ) : (
            <div className="w-8 h-8 rounded-full bg-black/15 flex items-center justify-center shrink-0">
              <AlertTriangle className={cn("w-5 h-5 text-current", bannerHigh && "animate-pulse")} />
            </div>
          )}
          <div className="flex flex-col text-left leading-tight">
            <span className="text-sm font-black uppercase tracking-wider">
              {targetMode
                ? (onTarget ? (isHi ? 'लक्ष्य प्राप्त ✓' : 'ON TARGET ✓') : (isHi ? `लक्ष्य कोण: ${targetAngle}°` : `TARGET: ${targetAngle}°`))
                : (displayLevel ? (isHi ? 'समतल स्तर प्राप्त ✓' : 'PERFECT LEVEL ✓') : displayHigh ? (isHi ? 'अत्यधिक झुकाव' : 'HIGH TILT') : (isHi ? 'झुकाव में' : 'TILTED'))}
            </span>
            <span className="text-[11px] font-extrabold opacity-90 mt-0.5 flex items-center gap-1.5">
              <span>{targetMode ? (isHi ? 'अंतर:' : 'Offset:') : (isHi ? 'कुल झुकाव:' : 'Total Tilt:')}</span>
              <span className="font-mono font-black">{formatAngleUnit(targetMode ? targetDelta : displayTotal, levelUnit, false)}</span>
              {levelUnit !== 'deg' && (
                <span className="text-[11px] opacity-75 font-mono">({(targetMode ? targetDelta : displayTotal).toFixed(1)}°)</span>
              )}
            </span>
          </div>
        </div>

        {/* Directional Guidance Chips */}
        {!bannerLevel && guidance && guidance.length > 0 && (
          <div className="flex flex-col gap-1 items-end z-10">
            {guidance.map((g, i) => (
              <span key={i} className="flex items-center gap-1 text-[12px] font-black uppercase tracking-wider bg-black/20 text-current rounded-md px-1.5 py-0.5 shadow-sm">
                {g.icon}
                <span>{g.label}</span>
                <span className="font-mono text-[11px] opacity-80">{g.offset}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* ── Unit Switcher: Degrees (°) vs Slope % (%) vs Pitch mm/m vs Pitch in/ft ── */}
      <div className={cn(
        "w-full flex items-center justify-between gap-1 p-1 rounded-2xl border mb-2",
        palette.pillBg, palette.pillBorder
      )}>
        <span className={cn(
          "text-[11px] font-black uppercase tracking-wider pl-2 pr-1 shrink-0 flex items-center gap-1",
          isLight ? "text-stone-800 font-bold" : "text-stone-200 font-bold"
        )}>
          <Ruler className="w-3 h-3 text-amber-500" />
          <span>{isHi ? 'इकाई' : 'UNIT'}:</span>
        </span>
        <div className="flex-1 grid grid-cols-4 gap-1">
          {[
            { id: 'deg', label: '° DEG', title: isHi ? 'डिग्री (°)' : 'Degrees (°)' },
            { id: 'percent', label: '% SLOPE', title: isHi ? 'ढलान प्रतिशत (%)' : 'Slope Percent (%)' },
            { id: 'mmPerM', label: 'mm/m', title: isHi ? 'पिच (मिमी/मीटर)' : 'Pitch (mm/m)' },
            { id: 'inPerFt', label: 'in/ft', title: isHi ? 'पिच (इंच/फुट)' : 'Pitch (in/ft)' }
          ].map(u => {
            const isActive = levelUnit === u.id;
            return (
              <button
                key={u.id}
                onClick={() => handleSetUnit(u.id as any)}
                title={u.title}
                className={cn(
                  "py-1 rounded-xl text-[12px] font-black tracking-wider transition-all duration-200 text-center active:scale-95 border",
                  isActive
                    ? "bg-gradient-to-r from-teal-500 to-teal-600 text-stone-950 font-black border-teal-400 shadow-sm scale-[1.02]"
                    : (isLight ? "bg-stone-100 text-stone-800 border-stone-300 hover:text-stone-950 font-bold" : "bg-white/10 text-stone-200 border-white/10 hover:text-white hover:bg-white/15 font-bold")
                )}
              >
                {u.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Mode Switcher & Tare Row ── */}
      <div className={cn(
        "w-full flex items-center justify-between gap-1 p-1 rounded-2xl border mb-2",
        palette.pillBg, palette.pillBorder
      )}>
        <button
          onClick={() => { setSubMode('bullseye'); triggerHaptic(); }}
          className={cn(
            "flex-1 py-1.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-1.5 shadow-sm active:scale-95",
            subMode === 'bullseye'
              ? "bg-amber-500 text-stone-950 font-black shadow-md scale-[1.02]"
              : (isLight ? "text-stone-800 hover:text-stone-950 font-bold" : "text-stone-200 hover:text-white font-bold")
          )}
        >
          <Target className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{isHi ? '2D बुलआई' : '2D Bullseye'}</span>
        </button>

        <button
          onClick={() => { setSubMode('vials'); triggerHaptic(); }}
          className={cn(
            "flex-1 py-1.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-1.5 shadow-sm active:scale-95",
            subMode === 'vials'
              ? "bg-amber-500 text-stone-950 font-black shadow-md scale-[1.02]"
              : (isLight ? "text-stone-800 hover:text-stone-950 font-bold" : "text-stone-200 hover:text-white font-bold")
          )}
        >
          <Layers className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{isHi ? 'ड्यूल वायल' : 'Dual Vials'}</span>
        </button>

        <button
          onClick={() => { setSubMode('plumb'); triggerHaptic(); }}
          className={cn(
            "flex-1 py-1.5 px-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all duration-300 flex items-center justify-center gap-1.5 shadow-sm active:scale-95",
            subMode === 'plumb'
              ? "bg-amber-500 text-stone-950 font-black shadow-md scale-[1.02]"
              : (isLight ? "text-stone-800 hover:text-stone-950 font-bold" : "text-stone-200 hover:text-white font-bold")
          )}
        >
          <Sliders className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>{isHi ? 'किनारा / लंब' : 'Edge / Plumb'}</span>
        </button>

        <button
          onClick={() => { onToggleTare(); triggerHaptic(); }}
          className={cn(
            "py-1.5 px-2.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all border flex items-center justify-center gap-1 active:scale-95 shadow-sm shrink-0",
            tareOffset
              ? (isLight ? "bg-amber-100 text-amber-900 border-amber-400" : "bg-amber-500/25 text-amber-300 border-amber-500/50")
              : (isLight ? "bg-stone-100 text-stone-800 border-stone-300 hover:bg-stone-200 font-bold" : "bg-white/10 text-stone-200 border-white/15 hover:text-white font-bold")
          )}
          title={isHi ? 'शून्य तय करें' : 'Zero Tare'}
        >
          <RotateCcw className="w-3 h-3" />
          <span>{isHi ? 'शून्य' : 'Tare'}</span>
        </button>
      </div>

      {/* ── Quick Tools Grid (Hold, Sound, Mode, Reference) ── */}
      <div className="w-full grid grid-cols-4 gap-1.5 mb-2">
        {/* Hold to Freeze */}
        <button
          onClick={handleHold}
          title={isHi ? 'रीडिंग फ्रीज़ करें' : 'Hold / Freeze Reading'}
          className={cn(
            "flex flex-col items-center justify-center gap-1 py-2 rounded-xl border transition-all active:scale-95 shadow-sm",
            isHeld
              ? "bg-amber-500 text-stone-950 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.4)]"
              : (isLight ? "bg-stone-100/90 border-stone-300 text-stone-800 hover:text-stone-950 font-bold" : "bg-white/10 border-white/15 text-stone-200 hover:text-white hover:bg-white/15 font-bold")
          )}
        >
          <Hand className="w-3.5 h-3.5" />
          <span className="text-[12px] font-black uppercase tracking-wider">{isHeld ? (isHi ? 'फ्रीज़' : 'Held') : (isHi ? 'रोकें' : 'Hold')}</span>
        </button>

        {/* Relative vs Absolute Angle */}
        <button
          onClick={() => { setAngleMode(angleMode === 'relative' ? 'absolute' : 'relative'); triggerHaptic(); }}
          title={isHi ? 'कोण मोड (सापेक्ष / निरपेक्ष)' : 'Angle Mode (Relative / Absolute)'}
          className={cn(
            "flex flex-col items-center justify-center gap-1 py-2 rounded-xl border transition-all active:scale-95 shadow-sm",
            angleMode === 'absolute'
              ? "bg-sky-500 text-white border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.4)]"
              : (isLight ? "bg-stone-100/90 border-stone-300 text-stone-800 hover:text-stone-950 font-bold" : "bg-white/10 border-white/15 text-stone-200 hover:text-white hover:bg-white/15 font-bold")
          )}
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span className="text-[12px] font-black uppercase tracking-wider">{angleMode === 'absolute' ? (isHi ? 'निरपेक्ष' : 'Absolute') : (isHi ? 'सापेक्ष' : 'Relative')}</span>
        </button>

        {/* Audio Chime on Level */}
        <button
          onClick={() => {
            const next = !soundOnLevel;
            setSoundOnLevel(next);
            try { localStorage.setItem('com.spiritual.compass.app_level_sound', next.toString()); } catch (e) { console.error('Failed to save level sound preference:', e); }
            triggerHaptic();
            if (next) playWebAudioChime();
          }}
          title={isHi ? 'समतल पर ध्वनि' : 'Sound Chime on Level'}
          className={cn(
            "flex flex-col items-center justify-center gap-1 py-2 rounded-xl border transition-all active:scale-95 shadow-sm",
            soundOnLevel
              ? (isLight ? "bg-teal-600 text-white border-teal-500 shadow-[0_0_12px_rgba(13,148,136,0.4)]" : "bg-emerald-500 text-white border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.4)]")
              : (isLight ? "bg-stone-100/90 border-stone-300 text-stone-800 hover:text-stone-950 font-bold" : "bg-white/10 border-white/15 text-stone-200 hover:text-white hover:bg-white/15 font-bold")
          )}
        >
          {soundOnLevel ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span className="text-[12px] font-black uppercase tracking-wider">{soundOnLevel ? (isHi ? 'ध्वनि' : 'Sound') : (isHi ? 'मूक' : 'Mute')}</span>
        </button>

        {/* Reference Lock */}
        <button
          onClick={handleReferenceLock}
          title={isHi ? 'वर्तमान कोण को संदर्भ बनाएं' : 'Lock Current Angle as Reference'}
          className={cn(
            "flex flex-col items-center justify-center gap-1 py-2 rounded-xl border transition-all active:scale-95 shadow-sm",
            referenceLock
              ? "bg-purple-500 text-white border-purple-400 shadow-[0_0_12px_rgba(168,85,247,0.4)]"
              : (isLight ? "bg-stone-100/90 border-stone-300 text-stone-800 hover:text-stone-950 font-bold" : "bg-white/10 border-white/15 text-stone-200 hover:text-white hover:bg-white/15 font-bold")
          )}
        >
          <Lock className="w-3.5 h-3.5" />
          <span className="text-[12px] font-black uppercase tracking-wider">{referenceLock ? (isHi ? 'रेफरेंस' : 'Ref Locked') : (isHi ? 'रेफरेंस' : 'Ref Lock')}</span>
        </button>
      </div>

      {/* ── Optional Target Angle Mode Drawer ── */}
      <div className={cn(
        "w-full flex items-center justify-between gap-1 p-1.5 rounded-2xl border mb-2 transition-all",
        targetMode
          ? (isLight ? "bg-sky-50 border-sky-300 shadow-sm" : "bg-sky-500/10 border-sky-500/40")
          : (isLight ? "bg-white border-stone-200 text-stone-900" : "bg-stone-900/80 border-white/15 text-stone-100")
      )}>
        <button
          onClick={() => { setTargetMode(!targetMode); triggerHaptic(); }}
          className={cn(
            "flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all active:scale-95",
            targetMode ? "bg-sky-500 text-white shadow-sm" : (isLight ? "text-stone-800 font-bold" : "text-stone-200 font-bold")
          )}
        >
          <Target className="w-3 h-3" />
          <span>{isHi ? 'लक्ष्य कोण (Target Angle)' : 'Target Angle Mode'}</span>
        </button>

        {targetMode && (
          <div className="flex items-center gap-1.5">
            {[30, 45, 90].map(deg => (
              <button
                key={deg}
                onClick={() => { setTargetAngle(deg); triggerHaptic(); }}
                className={cn(
                  "px-2 py-0.5 rounded-lg text-[12px] font-mono font-black border transition-all",
                  targetAngle === deg
                    ? "bg-sky-500 text-white border-sky-400"
                    : (isLight ? "bg-white text-stone-700 border-stone-300" : "bg-white/5 text-stone-300 border-white/10")
                )}
              >
                {deg}°
              </button>
            ))}
            <div className="flex items-center gap-0.5 ml-1">
              <button
                onClick={() => { setTargetAngle(Math.max(0, targetAngle - 1)); triggerHaptic(); }}
                className={cn("w-6 h-6 rounded-lg border flex items-center justify-center text-sm font-black transition-all active:scale-95", isLight ? "bg-white border-stone-300" : "bg-white/10 border-white/10")}
              >
                -
              </button>
              <span className={cn("px-1.5 py-0.5 rounded-lg text-[11px] font-mono font-black border", isLight ? "bg-white border-sky-300 text-sky-800" : "bg-black/50 border-sky-500/40 text-sky-300")}>
                {targetAngle}°
              </span>
              <button
                onClick={() => { setTargetAngle(Math.min(90, targetAngle + 1)); triggerHaptic(); }}
                className={cn("w-6 h-6 rounded-lg border flex items-center justify-center text-sm font-black transition-all active:scale-95", isLight ? "bg-white border-stone-300" : "bg-white/10 border-white/10")}
              >
                +
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── MAIN VISUALIZATION: BULLSEYE VS DUAL VIALS ── */}
      {subMode === 'bullseye' ? (
        <div className={cn(
          "relative w-64 h-64 sm:w-72 sm:h-72 rounded-full flex items-center justify-center border-2 overflow-hidden my-1 shadow-2xl transition-all",
          isLight
            ? "border-teal-400 bg-[radial-gradient(circle_at_center,#F0FDFA_0%,#CCFBF1_45%,#99F6E4_80%,#5EEAD4_100%)] shadow-[0_0_40px_rgba(20,184,166,0.22),inset_0_0_35px_rgba(20,184,166,0.20)]"
            : "border-emerald-500/40 bg-[radial-gradient(circle_at_center,#0C2E23_0%,#071C15_45%,#030C09_80%,#010504_100%)] shadow-[0_0_40px_rgba(16,185,129,0.35),inset_0_0_35px_rgba(16,185,129,0.22)]"
        )}>
          {/* Calibrated Concentric Degree Rings: 1°, 2°, 3°, 5° */}
          <div className={cn("absolute w-12 h-12 rounded-full border pointer-events-none transition-colors", displayLevel ? "border-teal-500/80 shadow-[0_0_15px_rgba(20,184,166,0.5)]" : (isLight ? "border-teal-700/30" : "border-emerald-300/30"))} />
          <div className={cn("absolute w-24 h-24 rounded-full border pointer-events-none", isLight ? "border-teal-700/25" : "border-emerald-300/25")} />
          <div className={cn("absolute w-36 h-36 rounded-full border border-dashed pointer-events-none", isLight ? "border-teal-700/30" : "border-emerald-300/30")} />
          <div className={cn("absolute w-48 h-48 rounded-full border pointer-events-none", isLight ? "border-teal-700/25" : "border-emerald-300/25")} />

          {/* Precision Crosshairs */}
          <div className={cn("absolute inset-x-0 top-1/2 h-[1px] pointer-events-none", isLight ? "bg-teal-800/30" : "bg-emerald-300/30")} />
          <div className={cn("absolute inset-y-0 left-1/2 w-[1px] pointer-events-none", isLight ? "bg-teal-800/30" : "bg-emerald-300/30")} />

          {/* Micro Degree Calibration Markings */}
          <span className={cn("absolute top-3 left-1/2 -translate-x-1/2 text-[12px] font-black font-mono pointer-events-none", isLight ? "text-teal-800/60" : "text-emerald-300/60")}>5°</span>
          <span className={cn("absolute bottom-3 left-1/2 -translate-x-1/2 text-[12px] font-black font-mono pointer-events-none", isLight ? "text-teal-800/60" : "text-emerald-300/60")}>5°</span>
          <span className={cn("absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-black font-mono pointer-events-none", isLight ? "text-teal-800/60" : "text-emerald-300/60")}>5°</span>
          <span className={cn("absolute right-3 top-1/2 -translate-y-1/2 text-[12px] font-black font-mono pointer-events-none", isLight ? "text-teal-800/60" : "text-emerald-300/60")}>5°</span>

          {/* Center Target Deadzone Square (Green when Level) */}
          <div className={cn(
            "w-10 h-10 rounded-lg border-2 flex items-center justify-center transition-all duration-300 pointer-events-none z-10",
            displayLevel
              ? "border-emerald-400 bg-emerald-500/35 shadow-[0_0_30px_#10B981]"
              : (isLight ? "border-stone-400/70 bg-stone-300/20" : "border-stone-600/70 bg-stone-800/20")
          )}>
            {/* Center alignment pip */}
            <div className={cn(
              "w-2.5 h-2.5 rounded-sm transition-colors",
              displayLevel ? "bg-emerald-400 shadow-[0_0_12px_#10B981]" : "bg-stone-500/50"
            )} />
          </div>

          {/* Dead-Center Celebration Pulse Rings */}
          {celebrate && (
            <div className="absolute inset-0 z-30 pointer-events-none flex items-center justify-center">
              <div className="absolute w-16 h-16 rounded-full border-2 border-teal-400 animate-ping" />
              <div className="absolute w-28 h-28 rounded-full border border-teal-300 animate-ping" style={{ animationDelay: '150ms' }} />
              <div className="absolute w-44 h-44 rounded-full border border-teal-200/60 animate-ping" style={{ animationDelay: '300ms' }} />
              <div className="absolute -top-1 px-3 py-1 rounded-full bg-teal-500 text-stone-950 text-[11px] font-black uppercase tracking-widest animate-bounce shadow-lg flex items-center gap-1">
                <Sparkles className="w-3 h-3 fill-stone-950" />
                <span>{isHi ? 'पूर्ण समतल!' : 'PERFECT LEVEL!'}</span>
              </div>
            </div>
          )}

          {/* High-Precision Fluid Mineral Spirit Level Square (Aligns into center square) */}
          <div
            className={cn(
              "absolute w-10 h-10 rounded-lg transition-transform duration-100 ease-out shadow-2xl border-2 flex items-center justify-center z-20 pointer-events-none",
              displayLevel
                ? "bg-gradient-to-tr from-[#059669] via-[#10B981] to-[#34D399] border-emerald-300 shadow-[0_0_30px_#10B981] scale-105"
                : (isLight
                    ? "bg-gradient-to-tr from-stone-400 via-stone-500 to-stone-600 border-white/90 shadow-[0_0_16px_rgba(0,0,0,0.3)]"
                    : "bg-gradient-to-tr from-stone-700 via-stone-600 to-stone-500 border-white/60 shadow-[0_0_16px_rgba(0,0,0,0.5)]")
            )}
            style={{
              transform: `translate(${Math.max(-82, Math.min(82, -displayVisualRoll * 4.8))}px, ${Math.max(-82, Math.min(82, -displayVisualPitch * 4.8))}px)`
            }}
          >
            {/* Liquid Surface Shine & Specular Highlight */}
            <div className="w-full h-full rounded-lg flex items-center justify-center relative overflow-hidden">
              <div className="absolute top-1 left-1.5 w-3 h-1 rounded-sm bg-white/70 blur-[0.5px]" />
              <div className={cn("w-2 h-2 rounded-sm shadow-sm", displayLevel ? "bg-white" : (isLight ? "bg-white/80" : "bg-stone-950/60"))} />
            </div>
          </div>
        </div>
      ) : subMode === 'vials' ? (
        /* ── DUAL TUBULAR SPIRIT VIALS (HORIZONTAL ROLL & VERTICAL PITCH) ── */
        <div className={cn(
          "w-full flex flex-col gap-3 my-1 p-3 rounded-2xl border shadow-xl",
          isLight ? "bg-white border-stone-200" : "bg-stone-950/90 border-white/10"
        )}>
          {/* Horizontal Roll Vial */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold px-1">
              <span className={isLight ? "text-stone-500" : "text-stone-300"}>
                {isHi ? 'क्षैतिज वायल (रोल / Roll X)' : 'Horizontal Vial (Roll)'}
              </span>
              <span className="font-mono font-black text-teal-400">
                {formatAngleUnit(displayRoll, levelUnit)}
              </span>
            </div>
            <div className="w-full h-11 rounded-2xl bg-gradient-to-b from-[#111827] via-[#0F172A] to-[#030712] border-2 border-stone-700 relative overflow-hidden flex items-center justify-center shadow-inner">
              {/* Tick Graduations */}
              <div className="absolute inset-y-0 left-1/4 w-[1px] bg-white/20" />
              <div className="absolute inset-y-0 right-1/4 w-[1px] bg-white/20" />
              <div className="absolute inset-y-1 left-1/2 w-8 -translate-x-1/2 border-x-2 border-amber-400/90 pointer-events-none" />

              {/* Gliding Bubble */}
              <div
                className="absolute w-9 h-8 rounded-xl bg-gradient-to-tr from-teal-300 via-teal-400 to-cyan-400 border border-white/90 shadow-[0_0_18px_#14B8A6] transition-transform duration-100 ease-out flex items-center justify-center"
                style={{ transform: `translateX(${Math.max(-105, Math.min(105, -displayVisualRoll * 6.5))}px)` }}
              >
                <div className="w-1 h-1 rounded-full bg-stone-950/50" />
              </div>
            </div>
          </div>

          {/* Vertical Pitch Vial */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold px-1">
              <span className={isLight ? "text-stone-500" : "text-stone-300"}>
                {isHi ? 'ऊर्ध्वाधर वायल (पिच / Pitch Y)' : 'Vertical Vial (Pitch)'}
              </span>
              <span className="font-mono font-black text-sky-400">
                {formatAngleUnit(displayPitch, levelUnit)}
              </span>
            </div>
            <div className="w-full h-11 rounded-2xl bg-gradient-to-b from-[#111827] via-[#0F172A] to-[#030712] border-2 border-stone-700 relative overflow-hidden flex items-center justify-center shadow-inner">
              {/* Tick Graduations */}
              <div className="absolute inset-y-0 left-1/4 w-[1px] bg-white/20" />
              <div className="absolute inset-y-0 right-1/4 w-[1px] bg-white/20" />
              <div className="absolute inset-y-1 left-1/2 w-8 -translate-x-1/2 border-x-2 border-amber-400/90 pointer-events-none" />

              {/* Gliding Bubble */}
              <div
                className="absolute w-9 h-8 rounded-xl bg-gradient-to-tr from-sky-300 via-cyan-400 to-blue-500 border border-white/90 shadow-[0_0_18px_#38BDF8] transition-transform duration-100 ease-out flex items-center justify-center"
                style={{ transform: `translateX(${Math.max(-105, Math.min(105, -displayVisualPitch * 6.5))}px)` }}
              >
                <div className="w-1 h-1 rounded-full bg-stone-950/50" />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ── EDGE / VERTICAL PLUMB INCLINOMETER MODE ── */
        (() => {
          const edgeSignedAngle = isEdgeUprightPitch
            ? displayVisualRoll
            : isEdgeUprightRoll
            ? displayVisualPitch
            : displayVisualRoll;
          const uprightTilt = isEdgeUprightPitch
            ? Math.abs(displayPitch)
            : isEdgeUprightRoll
            ? Math.abs(displayRoll)
            : Math.min(90, displayTotal);
          const modeLabel = isEdgeUprightPitch
            ? (isHi ? 'निचला/शीर्ष किनारा (दीवार/फ्रेम)' : 'Bottom/Top Edge (Wall & Frame)')
            : isEdgeUprightRoll
            ? (isHi ? 'बायां/दायां किनारा (ऊर्ध्वाधर लंब)' : 'Side Edge (Vertical Plumb)')
            : (isHi ? 'क्षैतिज किनारा (0°–90° ढलान)' : 'Flat / Slope Inclinometer (0°–90°)');
          const clampedArcDeg = Math.max(-45, Math.min(45, edgeSignedAngle));

          return (
            <div className={cn(
              "w-full flex flex-col items-center gap-3 my-1 p-3.5 rounded-2xl border shadow-xl",
              isLight ? "bg-white border-stone-200" : "bg-stone-950/90 border-white/10"
            )}>
              <div className="w-full flex items-center justify-between text-[11px] font-black uppercase tracking-wider">
                <span className={isLight ? "text-amber-800" : "text-amber-400"}>{modeLabel}</span>
                <span className={cn(
                  "px-2 py-0.5 rounded-full border font-mono text-[10.5px]",
                  displayLevel
                    ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/40"
                    : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                )}>
                  {isEdgeUprightPitch || isEdgeUprightRoll
                    ? `${uprightTilt.toFixed(1)}° PLUMB`
                    : `${uprightTilt.toFixed(1)}° INCLINE`}
                </span>
              </div>

              {/* Precision Carpenter Clinometer Arc */}
              <div className="relative w-full max-w-[290px] h-36 flex items-center justify-center overflow-hidden">
                <svg viewBox="0 0 240 120" className="w-full h-full">
                  {/* Outer protractor arc */}
                  <path
                    d="M 20 105 A 100 100 0 0 1 220 105"
                    fill="none"
                    stroke={isLight ? "#D6D3D1" : "#334155"}
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  {/* Center 0° level zone highlight */}
                  <path
                    d="M 108 6 A 100 100 0 0 1 132 6"
                    fill="none"
                    stroke={displayLevel ? "#10B981" : "#F59E0B"}
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                  {/* Rotating carpenter straight-edge bar */}
                  <g transform={`rotate(${clampedArcDeg}, 120, 105)`}>
                    <line
                      x1="28"
                      y1="105"
                      x2="212"
                      y2="105"
                      stroke={displayLevel ? "#10B981" : "#F59E0B"}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="120"
                      cy="105"
                      r="7"
                      fill={displayLevel ? "#10B981" : "#F59E0B"}
                    />
                    {/* Plumb needle */}
                    <line
                      x1="120"
                      y1="105"
                      x2="120"
                      y2="16"
                      stroke={displayLevel ? "#34D399" : "#FBBF24"}
                      strokeWidth="2.5"
                      strokeDasharray="4 3"
                    />
                  </g>
                </svg>

                {/* Big Digital Angle Readout */}
                <div className="absolute bottom-1 flex flex-col items-center">
                  <span className={cn(
                    "text-2xl font-mono font-black tracking-tight",
                    displayLevel ? "text-emerald-400" : (isLight ? "text-stone-900" : "text-white")
                  )}>
                    {formatAngleUnit(edgeSignedAngle, levelUnit)}
                  </span>
                </div>
              </div>

              {/* Edge Spirit Vial */}
              <div className="w-full h-11 rounded-2xl bg-gradient-to-b from-[#111827] via-[#0F172A] to-[#030712] border-2 border-stone-700 relative overflow-hidden flex items-center justify-center shadow-inner">
                <div className="absolute inset-y-0 left-1/4 w-[1px] bg-white/20" />
                <div className="absolute inset-y-0 right-1/4 w-[1px] bg-white/20" />
                <div className={cn(
                  "absolute inset-y-1 left-1/2 w-9 -translate-x-1/2 border-x-2 pointer-events-none transition-colors",
                  displayLevel ? "border-emerald-400" : "border-amber-400/90"
                )} />
                <div
                  className={cn(
                    "absolute w-9 h-8 rounded-xl border border-white/90 transition-transform duration-100 ease-out flex items-center justify-center",
                    displayLevel
                      ? "bg-gradient-to-tr from-emerald-400 via-teal-400 to-emerald-300 shadow-[0_0_20px_#10B981]"
                      : "bg-gradient-to-tr from-amber-300 via-amber-400 to-orange-400 shadow-[0_0_16px_#F59E0B]"
                  )}
                  style={{ transform: `translateX(${Math.max(-105, Math.min(105, -edgeSignedAngle * 6.5))}px)` }}
                >
                  <div className="w-1 h-1 rounded-full bg-stone-950/50" />
                </div>
              </div>

              <p className={cn("text-[11px] font-semibold text-center leading-tight", isLight ? "text-stone-600" : "text-stone-400")}>
                {isHi
                  ? 'फ़ोन के निचले या साइड किनारे को दीवार, शेल्फ या फोटो फ्रेम पर टिकाएं।'
                  : 'Rest your phone’s bottom or side edge against a wall, shelf, or picture frame.'}
              </p>
            </div>
          );
        })()
      )}

      {/* ── 4-METRIC ROW: PITCH, ROLL, SLOPE, MM/M (THEME HARMONIZED & BALANCED) ── */}
      <div className="w-full grid grid-cols-4 gap-1.5 sm:gap-2 my-2.5">
        {/* Metric 1: Pitch (Y) */}
        <div className={cn(
          "px-1.5 py-2.5 rounded-2xl border flex flex-col justify-between shadow-sm transition-all text-center",
          isLight
            ? "bg-[#FAF3E8]/95 border-[#C9A67E]/60 text-[#3E2718]"
            : "bg-black/35 border-white/15 text-stone-100"
        )}>
          <span className={cn(
            "text-[10.5px] sm:text-xs font-black uppercase tracking-wider truncate",
            isLight ? "text-[#7D5226]" : "text-amber-400"
          )}>
            {isHi ? 'पिच (Y)' : 'Pitch (Y)'}
          </span>
          <div className="my-1">
            <span className={cn(
              "text-sm sm:text-base font-black font-mono tracking-tight flex items-center justify-center gap-0.5",
              Math.abs(displayPitch) <= 0.2 
                ? (isLight ? "text-emerald-800 font-extrabold" : "text-emerald-400 font-extrabold") 
                : (isLight ? "text-[#3E2718]" : "text-stone-100")
            )}>
              <span className="text-[10px] opacity-70">{displayPitch >= 0 ? '▲' : '▼'}</span>
              <span>{formatAngleUnit(displayPitch, levelUnit)}</span>
            </span>
          </div>
          <span className={cn(
            "text-[10px] font-mono font-bold truncate",
            isLight ? "text-[#8C6239]" : "text-stone-400"
          )}>
            {isHi ? 'ऊर्ध्वाधर' : 'Vertical'}
          </span>
        </div>

        {/* Metric 2: Roll (X) */}
        <div className={cn(
          "px-1.5 py-2.5 rounded-2xl border flex flex-col justify-between shadow-sm transition-all text-center",
          isLight
            ? "bg-[#FAF3E8]/95 border-[#C9A67E]/60 text-[#3E2718]"
            : "bg-black/35 border-white/15 text-stone-100"
        )}>
          <span className={cn(
            "text-[10.5px] sm:text-xs font-black uppercase tracking-wider truncate",
            isLight ? "text-[#7D5226]" : "text-amber-400"
          )}>
            {isHi ? 'रोल (X)' : 'Roll (X)'}
          </span>
          <div className="my-1">
            <span className={cn(
              "text-sm sm:text-base font-black font-mono tracking-tight flex items-center justify-center gap-0.5",
              Math.abs(displayRoll) <= 0.2 
                ? (isLight ? "text-emerald-800 font-extrabold" : "text-emerald-400 font-extrabold") 
                : (isLight ? "text-[#3E2718]" : "text-stone-100")
            )}>
              <span className="text-[10px] opacity-70">{displayRoll >= 0 ? '►' : '◄'}</span>
              <span>{formatAngleUnit(displayRoll, levelUnit)}</span>
            </span>
          </div>
          <span className={cn(
            "text-[10px] font-mono font-bold truncate",
            isLight ? "text-[#8C6239]" : "text-stone-400"
          )}>
            {isHi ? 'क्षैतिज' : 'Horizontal'}
          </span>
        </div>

        {/* Metric 3: Slope % */}
        <div className={cn(
          "px-1.5 py-2.5 rounded-2xl border flex flex-col justify-between shadow-sm transition-all text-center",
          isLight
            ? "bg-[#FAF3E8]/95 border-[#C9A67E]/60 text-[#3E2718]"
            : "bg-black/35 border-white/15 text-stone-100"
        )}>
          <span className={cn(
            "text-[10.5px] sm:text-xs font-black uppercase tracking-wider truncate",
            isLight ? "text-[#7D5226]" : "text-amber-400"
          )}>
            {isHi ? 'ढलान %' : 'Slope %'}
          </span>
          <div className="my-1">
            <span className={cn(
              "text-sm sm:text-base font-black font-mono tracking-tight",
              displayTotal <= 0.2
                ? (isLight ? "text-emerald-800 font-extrabold" : "text-emerald-400 font-extrabold")
                : (isLight ? "text-[#3E2718]" : "text-stone-100")
            )}>
              {slopePercent}%
            </span>
          </div>
          <span className={cn(
            "text-[10px] font-mono font-bold truncate",
            isLight ? "text-[#8C6239]" : "text-stone-400"
          )}>
            1:{roofRatio}
          </span>
        </div>

        {/* Metric 4: Rise Rate (mm/m) */}
        <div className={cn(
          "px-1.5 py-2.5 rounded-2xl border flex flex-col justify-between shadow-sm transition-all text-center",
          isLight
            ? "bg-[#FAF3E8]/95 border-[#C9A67E]/60 text-[#3E2718]"
            : "bg-black/35 border-white/15 text-stone-100"
        )}>
          <span className={cn(
            "text-[10.5px] sm:text-xs font-black uppercase tracking-wider truncate",
            isLight ? "text-[#7D5226]" : "text-amber-400"
          )}>
            mm/m
          </span>
          <div className="my-1">
            <span className={cn(
              "text-sm sm:text-base font-black font-mono tracking-tight",
              displayTotal <= 0.2
                ? (isLight ? "text-emerald-800 font-extrabold" : "text-emerald-400 font-extrabold")
                : (isLight ? "text-[#3E2718]" : "text-stone-100")
            )}>
              {mmPerMeter}
            </span>
          </div>
          <span className={cn(
            "text-[10px] font-mono font-bold truncate",
            isLight ? "text-[#8C6239]" : "text-stone-400"
          )}>
            {roofRatio}"/ft
          </span>
        </div>
      </div>

      {/* ── UNIFIED STABILITY & SURFACE FLATNESS CARD ── */}
      <div className={cn(
        "w-full rounded-2xl p-3 border my-1.5 shadow-sm space-y-2.5",
        isLight
          ? "bg-[#FAF3E8]/95 border-[#C9A67E]/60 text-[#3E2718]"
          : "bg-black/35 border-white/15 text-stone-100"
      )}>
        {/* Row 1: Max/Min Tracking Header + Reset & Copy Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={cn(
              "text-[11px] font-black uppercase tracking-wider flex items-center gap-1",
              isLight ? "text-[#5C3818]" : "text-stone-200"
            )}>
              <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
              <span>{isHi ? 'झुकाव सीमा (Max/Min)' : 'Tilt Range'}</span>
            </span>
            <div className="flex items-baseline gap-1 font-mono">
              <span className={cn("text-sm font-black", isLight ? "text-red-700 font-extrabold" : "text-red-400")}>{maxTilt.toFixed(1)}°</span>
              <span className="text-[10px] font-bold opacity-40">/</span>
              <span className={cn("text-sm font-black", isLight ? "text-emerald-800 font-extrabold" : "text-emerald-400")}>{minTilt.toFixed(1)}°</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleResetMaxMin}
              className={cn(
                "text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border transition-all active:scale-95 shadow-xs",
                isLight ? "bg-[#F0E4D2] border-[#C9A67E]/60 text-[#3E2718] hover:bg-[#E8D9C3]" : "bg-white/10 border-white/15 text-stone-200 hover:text-white"
              )}
            >
              <RefreshCw className="w-2.5 h-2.5 inline mr-1" />
              {isHi ? 'रीसेट' : 'Reset'}
            </button>
            <button
              onClick={handleCopy}
              className={cn(
                "text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border transition-all active:scale-95 shadow-xs",
                copied
                  ? (isLight ? "bg-teal-600 text-white border-teal-500" : "bg-emerald-500 text-white border-emerald-400")
                  : (isLight ? "bg-[#F0E4D2] border-[#C9A67E]/60 text-[#3E2718] hover:bg-[#E8D9C3]" : "bg-white/10 border-white/15 text-stone-200 hover:text-white")
              )}
            >
              {copied ? <Check className="w-2.5 h-2.5 inline mr-1" /> : <Copy className="w-2.5 h-2.5 inline mr-1" />}
              {copied ? (isHi ? 'कॉपी हुआ!' : 'Copied!') : (isHi ? 'कॉपी' : 'Copy')}
            </button>
          </div>
        </div>

        {/* Row 2: Stability Sparkline */}
        <div className="w-full flex items-center gap-2">
          <span className={cn(
            "text-[10px] font-mono font-bold uppercase tracking-wider shrink-0",
            isLight ? "text-[#7D5226]" : "text-stone-400"
          )}>
            {isHi ? 'स्थिरता' : 'Stability'}:
          </span>
          <div className="flex-1 flex items-end gap-[2px] h-4">
            {history.map((v, i) => (
              <div
                key={i}
                className={cn(
                  "flex-1 rounded-sm transition-all duration-200",
                  v < 1 ? "bg-teal-500" : v < 3 ? "bg-amber-500" : "bg-red-500"
                )}
                style={{ height: `${Math.max(15, Math.min(100, v * 15))}%` }}
              />
            ))}
          </div>
        </div>

        {/* Row 3: Surface Flatness Score in same card */}
        <div className={cn(
          "pt-2 border-t flex flex-col gap-1",
          isLight ? "border-[#C9A67E]/40" : "border-white/10"
        )}>
          <div className="flex items-center justify-between text-[11px]">
            <span className={cn(
              "font-black uppercase tracking-wider flex items-center gap-1",
              isLight ? "text-[#3E2718]" : "text-stone-200"
            )}>
              <Sliders className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              <span>{isHi ? 'सतह की सपाटता' : 'Surface Flatness'}</span>
            </span>
            <span className={cn("font-black font-mono", flatnessColor)}>{flatnessLabel} • {flatnessScore}%</span>
          </div>
          <div className={cn("w-full h-1.5 rounded-full overflow-hidden", isLight ? "bg-[#C9A67E]/25" : "bg-stone-800")}>
            <div
              className={cn("h-full rounded-full transition-all duration-300", flatnessScore >= 90 ? "bg-teal-500" : flatnessScore >= 70 ? "bg-teal-500" : flatnessScore >= 40 ? "bg-amber-400" : "bg-red-400")}
              style={{ width: `${flatnessScore}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── READING LOG / SAVED MEASUREMENTS ── */}
      <div className={cn(
        "w-full rounded-2xl p-3 border my-1.5 shadow-sm",
        isLight
          ? "bg-[#FAF3E8]/95 border-[#C9A67E]/60 text-[#3E2718]"
          : "bg-black/35 border-white/15 text-stone-100"
      )}>
        <div className="flex items-center justify-between mb-2">
          <span className={cn(
            "text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5",
            isLight ? "text-[#5C3818]" : "text-stone-200"
          )}>
            <History className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            {isHi ? 'रीडिंग इतिहास' : 'Reading Log'} ({readings.length})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleLogReading}
              className={cn(
                "text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border flex items-center gap-1 transition-all active:scale-95 shadow-xs",
                isLight ? "bg-[#F0E4D2] border-[#C9A67E]/60 text-[#3E2718] hover:bg-[#E8D9C3]" : "bg-white/10 border-white/15 text-stone-200 hover:text-white"
              )}
            >
              <Plus className="w-2.5 h-2.5" />
              {isHi ? '+ लॉग' : '+ Log'}
            </button>
            {readings.length > 0 && (
              <button
                onClick={handleClearReadings}
                className={cn(
                  "text-[11px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border flex items-center gap-1 transition-all active:scale-95 shadow-xs",
                  isLight ? "bg-[#F0E4D2] border-[#C9A67E]/60 text-[#3E2718] hover:bg-[#E8D9C3]" : "bg-white/10 border-white/15 text-stone-200 hover:text-white"
                )}
              >
                <Trash2 className="w-2.5 h-2.5" />
                {isHi ? 'साफ़' : 'Clear'}
              </button>
            )}
          </div>
        </div>

        {readings.length > 0 ? (
          <div className="flex flex-col gap-1.5 max-h-28 overflow-y-auto no-scrollbar">
            {readings.map((r) => (
              <div key={r.id} className={cn("flex items-center justify-between text-[11px] font-mono px-2.5 py-1.5 rounded-lg border", isLight ? "bg-stone-50 border-stone-300 text-stone-900" : "bg-white/5 border-white/5")}>
                <span className={cn("font-bold", isLight ? "text-stone-900" : "text-stone-200")}>{r.time}</span>
                <span className={cn("font-medium", isLight ? "text-stone-800" : "text-stone-300")}>P {r.pitch >= 0 ? `+${r.pitch.toFixed(1)}°` : `${r.pitch.toFixed(1)}°`} R {r.roll >= 0 ? `+${r.roll.toFixed(1)}°` : `${r.roll.toFixed(1)}°`}</span>
                <span className={cn("font-black", r.total < 1.0 ? "text-teal-600 dark:text-teal-400" : "text-amber-600 dark:text-amber-400")}>{r.total.toFixed(1)}°</span>
              </div>
            ))}
          </div>
        ) : (
          <p className={cn("text-[12px] font-bold text-center py-1.5", isLight ? "text-stone-700" : "text-stone-300")}>
            {isHi ? 'कोई रीडिंग नहीं — + लॉग दबाएं' : 'No readings yet — tap + Log to record'}
          </p>
        )}
      </div>



    </div>
  );
};
