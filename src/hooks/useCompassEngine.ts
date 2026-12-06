import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Manages device orientation sensors, heading smoothing, and magnetic declination.
 * Extracted from CompassView to separate sensor logic from UI rendering.
 *
 * Smoothing uses a damped spring (Verlet integration) instead of vector LERP:
 *   velocity = (velocity + diff * SPRING_STIFFNESS) * SPRING_DAMPING
 *   next     = current + velocity
 * This eliminates the lag-on-slow-turns flaw in the old factor-clamped LERP.
 */

// Spring constants
const SPRING_STIFFNESS = 0.09;
const SPRING_DAMPING   = 0.78;

/** Wrap an angular difference to the shortest path (-180..+180). */
function wrapDiff(diff: number): number {
  diff = diff % 360;
  if (diff > 180)  diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

export interface CompassEngineState {
  heading: number | null;
  rawHeading: number | null;
  pitch: number;
  roll: number;
  smoothHeading: number;
  renderedHeading: number;
  magneticFlux: number | null;
  isMagneticInterference: boolean;
  compassAccuracy: number | null;
  declination: number;
  velocity: number;
}

export interface CompassEngineOptions {
  onHeadingChange?: (heading: number) => void;
  initialDeclination?: number;
  /** When true, declination is added to the raw heading before storing in state. */
  useTrueNorth?: boolean;
}

export function useCompassEngine(options: CompassEngineOptions = {}) {
  const { onHeadingChange, initialDeclination = -0.2, useTrueNorth = false } = options;

  // `heading` is the (optionally declination-corrected) heading exposed to consumers.
  // `rawHeading` is always the raw magnetic heading from the sensor.
  const [heading, setHeading]           = useState<number | null>(null);
  const [rawHeading, setRawHeading]     = useState<number | null>(null);
  const [pitch, setPitch]               = useState<number>(0);
  const [roll, setRoll]                 = useState<number>(0);
  const [magneticFlux, setMagneticFlux] = useState<number | null>(null);
  const [isMagneticInterference, setIsMagneticInterference] = useState<boolean>(false);
  const [compassAccuracy, setCompassAccuracy] = useState<number | null>(null);
  const [declination, setDeclination]   = useState<number>(initialDeclination);

  const smoothedPitchRef        = useRef<number>(0);
  const smoothedRollRef         = useRef<number>(0);
  const usingAbsoluteRef        = useRef<boolean>(false);
  const usingNativeSensorRef    = useRef<boolean>(false);
  const declinationRef          = useRef<number>(initialDeclination);
  const useTrueNorthRef         = useRef<boolean>(useTrueNorth);

  // Keep refs in sync so sensor callbacks always see the latest values
  // without needing to be re-created.
  useEffect(() => { declinationRef.current = declination; }, [declination]);
  useEffect(() => { useTrueNorthRef.current = useTrueNorth; }, [useTrueNorth]);

  const handleOrientationRef   = useRef<((event: any, isAbsolute: boolean) => void) | null>(null);
  const handleNativeCompassRef = useRef<((h: number, p: number, r: number, flux: number, acc: number) => void) | null>(null);

  // ─── Damped-spring heading animation ─────────────────────────────────────
  const [smoothHeading, setSmoothHeading] = useState<number>(0);
  const [velocity, setVelocity]           = useState<number>(0);
  const smoothHeadingRef  = useRef<number>(0);
  const velocityRef       = useRef<number>(0);
  const targetHeadingRef  = useRef<number>(0);
  const rafRef            = useRef<number | null>(null);

  /**
   * Store an incoming raw magnetic heading in state, applying declination when
   * useTrueNorth is active, and kick off the spring animation toward the new target.
   */
  const applySmoothedHeading = useCallback((incomingRaw: number) => {
    const magnetic = ((incomingRaw % 360) + 360) % 360;
    setRawHeading(magnetic);

    const corrected = useTrueNorthRef.current
      ? ((magnetic + declinationRef.current) % 360 + 360) % 360
      : magnetic;

    setHeading(corrected);
    if (onHeadingChange) onHeadingChange(corrected);

    targetHeadingRef.current = corrected;

    // Start the spring RAF loop if it isn't already running
    if (rafRef.current !== null) return;

    const step = () => {
      const current  = smoothHeadingRef.current;
      const target   = targetHeadingRef.current;
      const diff     = wrapDiff(target - current);

      velocityRef.current = (velocityRef.current + diff * SPRING_STIFFNESS) * SPRING_DAMPING;
      const next = current + velocityRef.current;

      smoothHeadingRef.current = next;
      setSmoothHeading(Math.round(next * 10) / 10);

      if (Math.abs(diff) < 0.05 && Math.abs(velocityRef.current) < 0.05) {
        // Snap exactly to target and stop
        smoothHeadingRef.current = target;
        velocityRef.current      = 0;
        setSmoothHeading(Math.round(target * 10) / 10);
        setVelocity(0);
        rafRef.current = null;
      } else {
        setVelocity(Math.round(velocityRef.current * 1000) / 1000);
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  }, [onHeadingChange]);
  // ─────────────────────────────────────────────────────────────────────────

  // ─── Native Android Hardware Sensor Fusion bridge ────────────────────────
  const handleNativeCompass = useCallback((
    nativeHeading: number,
    nativePitch:   number,
    nativeRoll:    number,
    nativeFlux:    number,
    nativeAcc:     number
  ) => {
    usingNativeSensorRef.current = true;

    if (!isNaN(nativeHeading) && nativeHeading >= 0) {
      applySmoothedHeading(nativeHeading);
    }

    if (!isNaN(nativePitch)) {
      const diffBeta = Math.abs(nativePitch - smoothedPitchRef.current);
      if (diffBeta >= 0.15) {
        smoothedPitchRef.current += (nativePitch - smoothedPitchRef.current) * 0.28;
        const nextPitch = Math.abs(smoothedPitchRef.current) < 0.08
          ? 0
          : Math.round(smoothedPitchRef.current * 10) / 10;
        setPitch(nextPitch);
      }
    }

    if (!isNaN(nativeRoll)) {
      const diffGamma = Math.abs(nativeRoll - smoothedRollRef.current);
      if (diffGamma >= 0.15) {
        smoothedRollRef.current += (nativeRoll - smoothedRollRef.current) * 0.28;
        const nextRoll = Math.abs(smoothedRollRef.current) < 0.08
          ? 0
          : Math.round(smoothedRollRef.current * 10) / 10;
        setRoll(nextRoll);
      }
    }

    if (nativeFlux > 0) {
      const roundedFlux = Math.round(nativeFlux);
      setMagneticFlux(roundedFlux);
      const isAnomalousFlux = roundedFlux > 75 || roundedFlux < 20;
      const isLowAccuracy   = nativeAcc >= 0 && nativeAcc <= 1;
      setIsMagneticInterference(isAnomalousFlux || isLowAccuracy);
    }

    if (nativeAcc >= 0) {
      const mappedAcc = nativeAcc === 3 ? 5 : nativeAcc === 2 ? 15 : 35;
      setCompassAccuracy(mappedAcc);
    }
  }, [applySmoothedHeading]);

  handleNativeCompassRef.current = handleNativeCompass;
  // ─────────────────────────────────────────────────────────────────────────

  // ─── Web DeviceOrientation handler ───────────────────────────────────────
  const handleOrientation = useCallback((event: any, isAbsolute: boolean) => {
    if (usingNativeSensorRef.current) return;

    const hasIOSHeading       = event.webkitCompassHeading !== undefined && event.webkitCompassHeading !== null;
    const isGeomagneticAbsolute = isAbsolute || event.absolute === true;

    if (isAbsolute) {
      usingAbsoluteRef.current = true;
    }

    if (event.webkitCompassAccuracy !== undefined && event.webkitCompassAccuracy !== null) {
      setCompassAccuracy(event.webkitCompassAccuracy);
      if (event.webkitCompassAccuracy < 0 || event.webkitCompassAccuracy > 25) {
        setIsMagneticInterference(true);
      } else if (magneticFlux === null) {
        setIsMagneticInterference(false);
      }
    }

    let compassHeading: number | null = null;

    if (hasIOSHeading) {
      compassHeading = event.webkitCompassHeading;
    } else if (isGeomagneticAbsolute && event.alpha !== null && event.alpha !== undefined) {
      const degToRad = Math.PI / 180;
      const alphaRad = event.alpha * degToRad;
      const betaRad  = (event.beta  ?? 0) * degToRad;
      const gammaRad = (event.gamma ?? 0) * degToRad;

      const cA = Math.cos(alphaRad);
      const sA = Math.sin(alphaRad);
      const cB = Math.cos(betaRad);
      const sB = Math.sin(betaRad);
      const cG = Math.cos(gammaRad);
      const sG = Math.sin(gammaRad);

      const yEast  = -sA * cB;
      const yNorth =  cA * cB;
      const yUp    =  sB;

      const negZEast  = -cA * sG - sA * sB * cG;
      const negZNorth = -sA * sG + cA * sB * cG;
      const zUp       =  cB * cG;

      const wY = Math.max(0, zUp);
      const wZ = Math.max(0, yUp);

      let fEast:  number;
      let fNorth: number;
      if (wY + wZ > 0.1) {
        fEast  = wY * yEast  + wZ * negZEast;
        fNorth = wY * yNorth + wZ * negZNorth;
      } else {
        fEast  = yEast;
        fNorth = yNorth;
      }

      if (fEast * fEast + fNorth * fNorth > 1e-6) {
        compassHeading = ((Math.atan2(fEast, fNorth) * (180 / Math.PI)) + 360) % 360;
      } else {
        compassHeading = (360 - event.alpha + 360) % 360;
      }

      const screenAngle = (typeof window !== 'undefined' && window.screen?.orientation?.angle !== undefined)
        ? window.screen.orientation.angle
        : (typeof (window as any)?.orientation === 'number' ? (window as any).orientation : 0);

      if (screenAngle !== 0) {
        compassHeading = (compassHeading + screenAngle + 360) % 360;
      }
    }

    if (compassHeading !== null) {
      applySmoothedHeading(compassHeading);
    }

    if (!isAbsolute && usingAbsoluteRef.current) return;

    if (event.beta !== null && event.beta !== undefined) {
      const diffBeta = Math.abs(event.beta - smoothedPitchRef.current);
      if (diffBeta >= 0.15) {
        smoothedPitchRef.current += (event.beta - smoothedPitchRef.current) * 0.25;
        setPitch(Math.abs(smoothedPitchRef.current) < 0.08
          ? 0
          : Math.round(smoothedPitchRef.current * 10) / 10);
      }
    }
    if (event.gamma !== null && event.gamma !== undefined) {
      const diffGamma = Math.abs(event.gamma - smoothedRollRef.current);
      if (diffGamma >= 0.15) {
        smoothedRollRef.current += (event.gamma - smoothedRollRef.current) * 0.25;
        setRoll(Math.abs(smoothedRollRef.current) < 0.08
          ? 0
          : Math.round(smoothedRollRef.current * 10) / 10);
      }
    }
  }, [applySmoothedHeading, magneticFlux]);

  handleOrientationRef.current = handleOrientation;
  // ─────────────────────────────────────────────────────────────────────────

  // ─── Sensor setup / teardown ─────────────────────────────────────────────
  useEffect(() => {
    let removeListener: (() => void) | null = null;

    // Register Native Android Hardware Sensor Fusion bridge
    (window as any).__onNativeCompassUpdate = (
      h: number, p: number, r: number, flux: number, acc: number
    ) => {
      handleNativeCompassRef.current?.(h, p, r, flux, acc);
    };

    const setupSensors = async () => {
      if (typeof (DeviceOrientationEvent as any)?.requestPermission === 'function') {
        try {
          const res = await (DeviceOrientationEvent as any).requestPermission();
          if (res !== 'granted') return;
        } catch (e) {
          console.error('Device orientation permission denied:', e);
        }
      }

      const onAbsolute = (e: any) => handleOrientationRef.current?.(e, true);
      const onStandard = (e: any) => handleOrientationRef.current?.(e, false);

      window.addEventListener('deviceorientationabsolute' as any, onAbsolute, true);
      window.addEventListener('deviceorientation', onStandard, true);

      // Raw Magnetometer API (25 Hz)
      let magSensor: any = null;
      if (typeof window !== 'undefined' && 'Magnetometer' in window) {
        try {
          magSensor = new (window as any).Magnetometer({ frequency: 25 });
          magSensor.addEventListener('reading', () => {
            if (usingNativeSensorRef.current) return;
            const { x, y, z } = magSensor;
            if (x !== undefined && y !== undefined && z !== undefined) {
              const flux = Math.round(Math.sqrt(x * x + y * y + z * z));
              setMagneticFlux(flux);
              setIsMagneticInterference(flux > 75 || (flux < 20 && flux > 0));
            }
          });
          magSensor.addEventListener('error', (e: any) => console.error('Magnetometer error:', e));
          magSensor.start();
        } catch (e) {
          console.error('Failed to start magnetometer:', e);
        }
      }

      removeListener = () => {
        window.removeEventListener('deviceorientationabsolute' as any, onAbsolute, true);
        window.removeEventListener('deviceorientation', onStandard, true);
        if (magSensor) {
          try { magSensor.stop(); } catch (e) { console.error('Failed to stop magnetometer:', e); }
        }
      };
    };

    setupSensors();

    return () => {
      delete (window as any).__onNativeCompassUpdate;
      if (removeListener) removeListener();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);
  // ─────────────────────────────────────────────────────────────────────────

  const renderedHeading = ((smoothHeading % 360) + 360) % 360;

  // Recenter: zero out spring state so the dial snaps to the current target
  const handleRecenter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    smoothHeadingRef.current = targetHeadingRef.current;
    velocityRef.current      = 0;
    setSmoothHeading(Math.round(targetHeadingRef.current * 10) / 10);
    setVelocity(0);
  }, []);

  return {
    heading,
    rawHeading,
    pitch,
    roll,
    smoothHeading,
    renderedHeading,
    magneticFlux,
    isMagneticInterference,
    compassAccuracy,
    declination,
    setDeclination,
    handleRecenter,
    setPitch,
    setRoll,
    velocity,
  };
}
