import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Compass, 
  RotateCcw,
  CircleDot,
  Settings,
  Zap,
  Flashlight as FlashlightIcon,
  Sparkles,
  Camera,
  Target,
  Copy,
  Lock,
  Unlock,
  Bookmark,
  Globe,
  Mountain,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  MoreHorizontal,
  MapPin,
  Navigation,
  Sun,
  SunMedium,
  Sunset,
  Sunrise,
  Droplets,
  Wind,
  Gauge,
  Crosshair,
  X,
  Languages,
  Grid,
  Palette,
  Pin,
  Check,
  Share2,
  Clock,
  Thermometer,
  Timer,
  Vibrate,
  MoonStar,
  AlertTriangle,
  Volume2,
  VolumeX,
  ShieldCheck,
  Heart,
  Smartphone,
} from 'lucide-react';
import { useSunTimes } from '@/hooks/useSunTimes';
import SunCalc from 'suncalc';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { toast } from 'sonner';
import { ThemeToggle } from '@/components/ThemeToggle';
import { useTheme } from '@/contexts/ThemeContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { CompassDialRenderer } from '@/components/compass/CompassDialRenderer';
import { COMPASS_STYLES, getDefaultVariantId } from '@/components/compass/CompassStyles';
import { CompassStyleId } from '@/types/compass';
import { getVastuDetails, getWeatherDescription, translations } from '@/lib/translations';
import { getAppThemePalette } from '@/lib/themePalettes';
import { CreatorBanner } from '@/components/CreatorBanner';
import { get32Pada, VastuPada32 } from '@/lib/vastu32Devta';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Share } from '@capacitor/share';
import { DevtaPadaModal } from '@/components/compass/DevtaPadaModal';
import { calculateMagneticDeclination } from '@/lib/wmmDeclination';

// Lazy-loaded heavy views (only fetched when their tab is first opened)
const AdvancedLevelView = React.lazy(() => import('@/components/level/AdvancedLevelView').then(m => ({ default: m.AdvancedLevelView })));
const VastuOthersView = React.lazy(() => import('@/components/vastu/VastuOthersView').then(m => ({ default: m.VastuOthersView })));
const SatelliteCompassView = React.lazy(() => import('@/components/compass/SatelliteCompassView').then(m => ({ default: m.SatelliteCompassView })));
const TelescopeCameraCompass = React.lazy(() => import('@/components/compass/TelescopeCameraCompass1').then(m => ({ default: m.TelescopeCameraCompass })));

// Lazy-loaded heavy modals (only fetched when first opened)
const CalibrationGuideModal = React.lazy(() => import('@/components/compass/CalibrationGuideModal').then(m => ({ default: m.CalibrationGuideModal })));
const SensorsInspectorModal = React.lazy(() => import('@/components/compass/SensorsInspectorModal').then(m => ({ default: m.SensorsInspectorModal })));
const StyleSelectorModal = React.lazy(() => import('@/components/compass/StyleSelectorModal').then(m => ({ default: m.StyleSelectorModal })));
const WeatherModal = React.lazy(() => import('@/components/compass/WeatherModal').then(m => ({ default: m.WeatherModal })));
const FeatureExplorerModal = React.lazy(() => import('@/components/compass/FeatureExplorerModal').then(m => ({ default: m.FeatureExplorerModal })));
const PersonalLuckyDirectionModal = React.lazy(() => import('@/components/vastu/PersonalLuckyDirectionModal').then(m => ({ default: m.PersonalLuckyDirectionModal })));
const SmartReviewModal = React.lazy(() => import('@/components/common/SmartReviewModal').then(m => ({ default: m.SmartReviewModal })));
const PrivacyPromiseModal = React.lazy(() => import('@/components/common/PrivacyPromiseModal').then(m => ({ default: m.PrivacyPromiseModal })));
const WidgetGuideModal = React.lazy(() => import('@/components/common/WidgetGuideModal').then(m => ({ default: m.WidgetGuideModal })));
const SavedBearingsModal = React.lazy(() => import('@/components/compass/SavedBearingsModal').then(m => ({ default: m.SavedBearingsModal })));
const SolarVerifyModal = React.lazy(() => import('@/components/compass/SolarVerifyModal').then(m => ({ default: m.SolarVerifyModal })));
const OnboardingModal = React.lazy(() => import('@/components/onboarding/OnboardingModal').then(m => ({ default: m.OnboardingModal })));
import type { SavedBearing } from '@/components/compass/SavedBearingsModal';
import { DailyMuhuratCard } from '@/components/compass/DailyMuhuratCard';
import type { WeatherData } from '@/components/compass/WeatherModal';

const STYLE_STORAGE_KEY = 'com.spiritual.compass.app_style';
const VASTU_ZONES_16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'] as const;
const QUICK_VASTU_ROOMS: { id: 'entrance' | 'pooja' | 'kitchen' | 'bedroom' | 'locker'; hi: string; en: string; good: string[]; bad: string[] }[] = [
  { id: 'entrance', hi: 'मुख्य द्वार', en: 'Door', good: ['N', 'NNE', 'NE', 'ENE', 'E', 'W', 'WNW', 'NNW'], bad: ['S', 'SSW', 'SW', 'WSW', 'SE', 'SSE', 'ESE'] },
  { id: 'pooja', hi: 'पूजा घर', en: 'Pooja', good: ['NE', 'NNE', 'ENE', 'E', 'N', 'W'], bad: ['S', 'SSW', 'SW', 'SE', 'SSE', 'WNW'] },
  { id: 'kitchen', hi: 'रसोई', en: 'Kitchen', good: ['SE', 'SSE', 'NW'], bad: ['NE', 'NNE', 'SW', 'SSW', 'N'] },
  { id: 'bedroom', hi: 'बेडरूम', en: 'Bedroom', good: ['SW', 'S', 'W', 'WSW'], bad: ['NE', 'SE', 'SSW', 'ESE', 'WNW'] },
  { id: 'locker', hi: 'तिजोरी', en: 'Locker', good: ['N', 'NNE', 'SW', 'W'], bad: ['SSW', 'SE', 'ESE', 'WNW'] }
];
const CARDINAL_SNAP_ANGLES = [0, 90, 180, 270];

// DMS coordinate conversion helper
function toDMS(deg: number): string {
  const d = Math.floor(Math.abs(deg));
  const minFull = (Math.abs(deg) - d) * 60;
  const m = Math.floor(minFull);
  const s = Math.round((minFull - m) * 60);
  return `${d}°${m}'${s}"`;
}

export const CompassView = () => {
  const { location, times, liveTracking, toggleLiveTracking, loading: locationLoading, error: locationError } = useSunTimes();
  const { theme } = useTheme();
  const { language, toggleLanguage, setLanguage } = useLanguage();
  const t = translations[language];

  const [heading, setHeading] = useState<number | null>(null);
  const [pitch, setPitch] = useState<number>(0);
  const [roll, setRoll] = useState<number>(0);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showCalibrationModal, setShowCalibrationModal] = useState<boolean>(false);
  const [showSensorsModal, setShowSensorsModal] = useState<boolean>(false);
  const [showStyleModal, setShowStyleModal] = useState<boolean>(false);
  const [showWeatherModal, setShowWeatherModal] = useState<boolean>(false);
  const [showFeatureExplorer, setShowFeatureExplorer] = useState<boolean>(false);
  const [activeVastuSubTab, setActiveVastuSubTab] = useState<'vastu' | 'jyotish' | 'numerology' | 'sadhana' | 'feng_shui' | 'qibla'>('vastu');
  const [openARSignal, setOpenARSignal] = useState<number>(0);
  const [openFloorPlanSignal, setOpenFloorPlanSignal] = useState<number>(0);
  const [satelliteMode, setSatelliteMode] = useState<'standard' | 'telescope' | 'satellite' | 'map'>('satellite');
  const [selectedPadaModal, setSelectedPadaModal] = useState<VastuPada32 | null>(null);
  const [mainTab, setMainTab] = useState<'compass' | 'level' | 'vastu'>('compass');
  const [tareOffset, setTareOffset] = useState<{ pitch: number; roll: number } | null>(() => {
    try {
      const raw = localStorage.getItem('com.spiritual.compass.app_tare_offset');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.pitch === 'number' && typeof parsed?.roll === 'number') {
          return parsed;
        }
      }
    } catch {}
    return null;
  });
  const [isHeadingLocked, setIsHeadingLocked] = useState<boolean>(false);
  const [targetHeading, setTargetHeading] = useState<number | null>(null);
  const [magneticFlux, setMagneticFlux] = useState<number | null>(null);
  const [isMagneticInterference, setIsMagneticInterference] = useState<boolean>(false);
  const [isSimpleMode, setIsSimpleMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('com.spiritual.compass.simple_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [showTelemetryDetails, setShowTelemetryDetails] = useState<boolean>(false);
  const [showMoreTools, setShowMoreTools] = useState<boolean>(false);
  const [showBackAzimuth, setShowBackAzimuth] = useState<boolean>(false);
  const [isScrolledDown, setIsScrolledDown] = useState<boolean>(false);

  useEffect(() => {
    const onScroll = () => {
      const scrolled = window.scrollY > 360;
      setIsScrolledDown(prev => (prev === scrolled ? prev : scrolled));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [smoothingMode, setSmoothingMode] = useState<'fast' | 'balanced' | 'steady'>(() => {
    try {
      return (localStorage.getItem('com.spiritual.compass.smoothing_mode') as any) || 'balanced';
    } catch {
      return 'balanced';
    }
  });
  const [showLuckyDirectionModal, setShowLuckyDirectionModal] = useState<boolean>(false);
  const [luckyDirection, setLuckyDirection] = useState<{ angle: number; label: string; rashi: string } | null>(() => {
    try {
      const active = localStorage.getItem('com.spiritual.compass.lucky_direction_active') === 'true';
      const angle = parseFloat(localStorage.getItem('com.spiritual.compass.lucky_direction_angle') || '');
      const label = localStorage.getItem('com.spiritual.compass.lucky_direction_label') || '';
      if (active && !isNaN(angle) && label) {
        return { angle, label, rashi: localStorage.getItem('com.spiritual.compass.user_rashi') || 'मेष' };
      }
    } catch {}
    return null;
  });
  const [showReviewModal, setShowReviewModal] = useState<boolean>(false);
  const [reviewModalMode, setReviewModalMode] = useState<'rate' | 'feedback'>('rate');
  const [showOfflinePrivacyModal, setShowOfflinePrivacyModal] = useState<boolean>(false);
  const [showWidgetGuideModal, setShowWidgetGuideModal] = useState<boolean>(false);
  const [showSavedBearingsModal, setShowSavedBearingsModal] = useState<boolean>(false);
  const [showSolarVerifyModal, setShowSolarVerifyModal] = useState<boolean>(false);
  const [showOnboardingModal, setShowOnboardingModal] = useState<boolean>(() => {
    try {
      return localStorage.getItem('com.spiritual.compass.onboarding_completed') !== 'true';
    } catch {
      return false;
    }
  });
  const [savedBearings, setSavedBearings] = useState<SavedBearing[]>(() => {
    try {
      const raw = localStorage.getItem('com.spiritual.compass.saved_bearings');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const lastCardinalSoundTimeRef = useRef<number>(0);
  const lastCardinalSnapTimeRef = useRef<number>(0);
  const lastCardinalSnapAngleRef = useRef<number | null>(null);
  const wasOnCourseRef = useRef<boolean>(false);
  const userInteractedRef = useRef<boolean>(false);
  const [quickVastuRoom, setQuickVastuRoom] = useState<'entrance' | 'pooja' | 'kitchen' | 'bedroom' | 'locker'>('entrance');

  // Screen Keep-Awake WakeLock Integration
  useEffect(() => {
    let wakeLockSentinel: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && (navigator as any).wakeLock) {
          wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
        }
      } catch {}
    };

    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (wakeLockSentinel && typeof wakeLockSentinel.release === 'function') {
        wakeLockSentinel.release().catch(() => {});
      }
    };
  }, []);

  // Android Hardware Back Button Handler
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let cleanupPromise: Promise<any> | null = null;
    try {
      cleanupPromise = App.addListener('backButton', ({ canGoBack }) => {
        if (selectedPadaModal !== null) {
          setSelectedPadaModal(null);
          return;
        }
        if (showSavedBearingsModal) {
          setShowSavedBearingsModal(false);
          return;
        }
        if (showSolarVerifyModal) {
          setShowSolarVerifyModal(false);
          return;
        }
        if (showWidgetGuideModal) {
          setShowWidgetGuideModal(false);
          return;
        }
        if (showOfflinePrivacyModal) {
          setShowOfflinePrivacyModal(false);
          return;
        }
        if (showReviewModal) {
          setShowReviewModal(false);
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (showFeatureExplorer) {
          setShowFeatureExplorer(false);
          return;
        }
        if (showWeatherModal) {
          setShowWeatherModal(false);
          return;
        }
        if (showSensorsModal) {
          setShowSensorsModal(false);
          return;
        }
        if (showCalibrationModal) {
          setShowCalibrationModal(false);
          return;
        }
        if (showStyleModal) {
          setShowStyleModal(false);
          return;
        }
        if (satelliteMode === 'telescope') {
          setSatelliteMode('satellite');
          return;
        }
        if (mainTab !== 'compass') {
          setMainTab('compass');
          return;
        }
        if (canGoBack) {
          window.history.back();
        } else {
          App.exitApp();
        }
      });
    } catch (e) {
      // Not supported
    }

    return () => {
      if (cleanupPromise) {
        cleanupPromise.then((handle) => {
          if (handle && typeof handle.remove === 'function') {
            handle.remove();
          }
        }).catch(() => {});
      }
    };
  }, [
    selectedPadaModal,
    showSavedBearingsModal,
    showSolarVerifyModal,
    showWidgetGuideModal,
    showOfflinePrivacyModal,
    showReviewModal,
    showSettings,
    showFeatureExplorer,
    showWeatherModal,
    showSensorsModal,
    showCalibrationModal,
    showStyleModal,
    satelliteMode,
    mainTab
  ]);

  useEffect(() => {
    const markInteracted = () => {
      userInteractedRef.current = true;
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
            audioCtxRef.current = new AudioContextClass();
          }
          if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
            audioCtxRef.current.resume().catch(() => {});
          }
        }
      } catch {}
    };
    // Attach to real user click/tap gestures to comply with browser autoplay policy
    window.addEventListener('click', markInteracted, { passive: true, once: true });
    window.addEventListener('touchend', markInteracted, { passive: true, once: true });
    return () => {
      window.removeEventListener('click', markInteracted);
      window.removeEventListener('touchend', markInteracted);
    };
  }, []);

  // Weather state (initialized from persistent cache for zero-latency instant display)
  const [weather, setWeather] = useState<WeatherData | null>(() => {
    try {
      const stored = localStorage.getItem('com.spiritual.compass.weather_cache');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.data) return parsed.data;
      }
    } catch {}
    return null;
  });

  // 12 Trending Styles
  const [selectedStyle, setSelectedStyle] = useState<CompassStyleId>(() => {
    try {
      const saved = localStorage.getItem(STYLE_STORAGE_KEY) as CompassStyleId;
      if (saved && COMPASS_STYLES.some(s => s.id === saved)) return saved;
    } catch {}
    return 'color_palette';
  });

  // Variant state for grouped themes (color_palette -> ios_nautical default)
  const VARIANT_STORAGE_KEY = 'com.spiritual.compass.app_variant';
  const [selectedVariant, setSelectedVariant] = useState<string | null>(() => {
    try {
      const v589Migrated = localStorage.getItem('com.spiritual.compass.default_nautical_v589');
      if (!v589Migrated) {
        localStorage.setItem('com.spiritual.compass.default_nautical_v589', 'true');
        localStorage.setItem(VARIANT_STORAGE_KEY, 'ios_nautical');
        return 'ios_nautical';
      }
      const saved = localStorage.getItem(VARIANT_STORAGE_KEY);
      if (saved) return saved;
    } catch {}
    return getDefaultVariantId(selectedStyle) || 'ios_nautical';
  });

  const handleSelectStyle = (id: CompassStyleId) => {
    setSelectedStyle(id);
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, id);
    } catch {}
    // Auto-select default variant for grouped themes
    const defaultVar = getDefaultVariantId(id);
    if (defaultVar) {
      setSelectedVariant(defaultVar);
      try { localStorage.setItem(VARIANT_STORAGE_KEY, defaultVar); } catch {}
    } else {
      setSelectedVariant(null);
      try { localStorage.removeItem(VARIANT_STORAGE_KEY); } catch {}
    }
    triggerHapticFeedback(ImpactStyle.Light);
  };

  const handleSelectVariant = (styleId: CompassStyleId, variantId: string) => {
    setSelectedStyle(styleId);
    setSelectedVariant(variantId);
    try {
      localStorage.setItem(STYLE_STORAGE_KEY, styleId);
      localStorage.setItem(VARIANT_STORAGE_KEY, variantId);
    } catch {}
    triggerHapticFeedback(ImpactStyle.Light);
  };

  // Theme-aware palette for dashboard card (single source of truth)
  const palette = getAppThemePalette(selectedStyle, selectedVariant);

  // Persisted Preferences
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_sound') !== 'false'; } catch { return true; }
  });
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastTickSoundTimeRef = useRef<number>(0);
  const lastSpokenCardinalIndexRef = useRef<number>(-1);

  const [useTrueNorth, setUseTrueNorth] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_true_north') !== 'false'; } catch { return true; }
  });

  const [needleTracksNorth, setNeedleTracksNorth] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.needle_tracks_north') === 'true'; } catch { return false; }
  });

  const [hapticEnabled, setHapticEnabled] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_haptic') !== 'false'; } catch { return true; }
  });

  // ── Settings: units, haptics, keep-awake (feature 12) ──
  const [tempUnit, setTempUnit] = useState<'c' | 'f'>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_temp_unit') === 'f' ? 'f' : 'c'; } catch { return 'c'; }
  });
  const [speedUnit, setSpeedUnit] = useState<'kmh' | 'mph'>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_speed_unit') === 'mph' ? 'mph' : 'kmh'; } catch { return 'kmh'; }
  });
  const [altUnit, setAltUnit] = useState<'ft' | 'm'>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_alt_unit') === 'm' ? 'm' : 'ft'; } catch { return 'ft'; }
  });
  const toggleAltUnit = useCallback(() => {
    setAltUnit(prev => {
      const next = prev === 'ft' ? 'm' : 'ft';
      try { localStorage.setItem('com.spiritual.compass.app_alt_unit', next); } catch {}
      return next;
    });
    triggerHapticFeedback(ImpactStyle.Light);
  }, []);
  const [timeFormat, setTimeFormat] = useState<'12' | '24'>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_time_format') === '24' ? '24' : '12'; } catch { return '12'; }
  });
  const [keepAwake, setKeepAwake] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_keep_awake') === 'true'; } catch { return false; }
  });

  // Keep screen awake while app is open (Web Wake Lock API — works in Android WebView)
  useEffect(() => {
    let wakeLock: any = null;
    const request = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
        }
      } catch {}
    };
    if (keepAwake) request();
    const onVis = () => {
      if (keepAwake && document.visibilityState === 'visible') request();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      try { wakeLock?.release?.(); } catch {}
    };
  }, [keepAwake]);

  // Always-visible (pin compass) preference
  const [alwaysVisible, setAlwaysVisible] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.always_visible') === 'true'; } catch { return false; }
  });

  // Vastu Grid Overlay State
  const [vastuGridEnabled, setVastuGridEnabled] = useState<boolean>(() => {
    try { return localStorage.getItem('com.spiritual.compass.app_vastu') !== 'false'; } catch { return true; }
  });

  // Flashlight / Torch State
  const [isFlashlightOn, setIsFlashlightOn] = useState<boolean>(false);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Qibla (Kaaba) Direction Mode State
  const [isQiblaMode, setIsQiblaMode] = useState<boolean>(false);

  // Inline Vastu Suggestions Panel State
  const [showVastuPanel, setShowVastuPanel] = useState<boolean>(false);

  // Geodesic Qibla Angle Calculation to Makkah (21.4225° N, 39.8262° E)
  const qiblaBearing = useMemo(() => {
    if (!location) return 268;
    const lat1 = (location.latitude * Math.PI) / 180;
    const lon1 = (location.longitude * Math.PI) / 180;
    const lat2 = (21.4225 * Math.PI) / 180;
    const lon2 = (39.8262 * Math.PI) / 180;
    const dLon = lon2 - lon1;
    const y = Math.sin(dLon);
    const x = Math.cos(lat1) * Math.tan(lat2) - Math.sin(lat1) * Math.cos(dLon);
    let qibla = (Math.atan2(y, x) * 180) / Math.PI;
    return Math.round((qibla + 360) % 360);
  }, [location]);

  // Exact Distance to Holy Kaaba (Makkah) in Kilometers
  const qiblaDistanceKm = useMemo(() => {
    if (!location) return 3850;
    const R = 6371;
    const dLat = ((21.4225 - location.latitude) * Math.PI) / 180;
    const dLon = ((39.8262 - location.longitude) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((location.latitude * Math.PI) / 180) *
        Math.cos((21.4225 * Math.PI) / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  }, [location]);

  // Fetch real-time Weather with 20km spatial grid quantization & 20-min persistent caching
  useEffect(() => {
    if (!location) return;
    const lat = location.latitude;
    const lon = location.longitude;
    if (isNaN(lat) || isNaN(lon)) return;

    // Quantize location to a 0.2° grid (~22 km) to avoid spamming the weather API on GPS jitter
    const gridKey = `${(Math.round(lat * 5) / 5).toFixed(2)},${(Math.round(lon * 5) / 5).toFixed(2)}`;
    const nowMs = Date.now();
    const CACHE_KEY = `com.spiritual.compass.app_weather_${gridKey}`;
    const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes

    // 1. Instantly restore from localStorage if fresh
    try {
      const stored = localStorage.getItem(CACHE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (nowMs - parsed.timestamp < CACHE_TTL_MS && parsed.data) {
          setWeather(parsed.data);
          lastWeatherGridRef.current = gridKey;
          lastWeatherFetchTimeRef.current = parsed.timestamp;
          return;
        }
      }
    } catch {}

    // 2. Throttle network requests: avoid re-fetching the same grid within 15 minutes or during backoff
    if (lastWeatherGridRef.current === gridKey && nowMs - lastWeatherFetchTimeRef.current < 15 * 60 * 1000) {
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        lastWeatherGridRef.current = gridKey;
        lastWeatherFetchTimeRef.current = Date.now();

        // 2-decimal rounded coordinates (~1 km precision) prevent unique URL cache misses on upstream CDN
        const latQ = (Math.round(lat * 100) / 100).toFixed(2);
        const lonQ = (Math.round(lon * 100) / 100).toFixed(2);
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${latQ}&longitude=${lonQ}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,uv_index,visibility&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_hours=6`;

        const res = await fetch(url);
        if (!res.ok) {
          // If Open-Meteo returns 503 or 429, back off for 15 minutes to prevent spamming
          lastWeatherFetchTimeRef.current = Date.now();
          return;
        }

        const data = await res.json();
        if (data && data.current) {
          const c = data.current;
          const code = c.weather_code;
          const icon = code === 0 || code === 1 ? 'sun' : (code === 2 ? 'cloud-sun' : (code === 3 ? 'cloud' : (code >= 51 && code <= 67 ? 'rain' : (code >= 95 ? 'thunder' : 'cloud')))) as 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'thunder';
          const condition = getWeatherDescription(code, language);
          const now = new Date();
          const hourly = (data.hourly && data.hourly.time && data.hourly.temperature_2m)
            ? data.hourly.time.slice(0, 6).map((t: string, i: number) => {
                const hc = data.hourly.weather_code?.[i] ?? 0;
                const hIcon = (hc === 0 || hc === 1 ? 'sun' : (hc === 2 ? 'cloud-sun' : (hc === 3 ? 'cloud' : (hc >= 51 && hc <= 67 ? 'rain' : (hc >= 95 ? 'thunder' : 'cloud'))))) as 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'thunder';
                return {
                  time: new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  tempC: Math.round(data.hourly.temperature_2m[i]),
                  condition: getWeatherDescription(hc, language),
                  icon: hIcon
                };
              })
            : [];

          const newWeather: WeatherData = {
            tempC: Math.round(c.temperature_2m),
            tempF: Math.round(c.temperature_2m * 9 / 5 + 32),
            tempMinC: data.daily ? Math.round(data.daily.temperature_2m_min[0]) : Math.round(c.temperature_2m),
            tempMaxC: data.daily ? Math.round(data.daily.temperature_2m_max[0]) : Math.round(c.temperature_2m),
            apparentTempC: Math.round(c.apparent_temperature ?? c.temperature_2m),
            humidity: c.relative_humidity_2m,
            windSpeedKmh: Math.round(c.wind_speed_10m),
            windDirectionDeg: c.wind_direction_10m ?? 0,
            pressureHpa: Math.round(c.surface_pressure),
            precipitationMm: c.precipitation ?? 0,
            cloudCoverPct: c.cloud_cover ?? 0,
            condition,
            conditionIcon: icon,
            uvIndex: c.uv_index ?? 0,
            visibilityKm: c.visibility ? Math.round(c.visibility / 1000) : 10,
            lastUpdated: `${now.toLocaleDateString('en-GB')}, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            hourly
          };

          setWeather(newWeather);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: newWeather }));
          } catch {}
        }
      } catch (e) {
        // Silent backoff on transient network error: throttle retry
        lastWeatherFetchTimeRef.current = Date.now();
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [location?.latitude, location?.longitude, language]);

  // Toggle Hardware Flashlight
  const toggleFlashlight = async () => {
    triggerHapticFeedback(ImpactStyle.Medium);
    if (isFlashlightOn) {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => {
          try {
            (track as any).applyConstraints?.({ advanced: [{ torch: false }] });
          } catch {}
          track.stop();
        });
        mediaStreamRef.current = null;
      }
      setIsFlashlightOn(false);
      return;
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } }
        });
        const track = stream.getVideoTracks()[0];
        if (track) {
          const capabilities = typeof (track as any).getCapabilities === 'function' ? (track as any).getCapabilities() : null;
          if (capabilities && capabilities.torch) {
            try {
              await (track as any).applyConstraints({
                advanced: [{ torch: true }]
              });
              mediaStreamRef.current = stream;
            } catch (torchErr) {
              track.stop();
            }
          } else {
            track.stop();
          }
        }
      }
    } catch (err) {
      console.info("Visual torch mode.");
    }

    setIsFlashlightOn(true);
  };

  useEffect(() => {
    return () => {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const dialRef = useRef<HTMLDivElement>(null);
  const smoothedVectorRef = useRef<{ x: number; y: number } | null>(null);
  const smoothedPitchRef = useRef<number>(0);
  const smoothedRollRef = useRef<number>(0);
  const usingAbsoluteRef = useRef<boolean>(false);
  const usingNativeSensorRef = useRef<boolean>(false);
  // Ref-based callbacks for sensor handlers — avoids stale closure re-registration on every render
  const handleOrientationRef = useRef<((event: any, isAbsolute: boolean) => void) | null>(null);
  const handleNativeCompassRef = useRef<((h: number, p: number, r: number, flux: number, acc: number) => void) | null>(null);
  // iOS / Android compass accuracy (degrees of uncertainty; >25 means figure-8 calibration needed)
  const [compassAccuracy, setCompassAccuracy] = useState<number | null>(null);
  // NOAA throttle: track last fetch location to avoid redundant API calls
  const lastDeclinationFetchRef = useRef<{ lat: number; lon: number; time: number } | null>(null);
  const lastWeatherFetchTimeRef = useRef<number>(0);
  const lastWeatherGridRef = useRef<string>('');

  // Live clock tick so the sun/moon position and solar countdown stay fresh (pauses when backgrounded)
  const [nowTick, setNowTick] = useState<number>(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) setNowTick(Date.now());
    }, 30000);
    const onVisChange = () => {
      if (!document.hidden) setNowTick(Date.now());
    };
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, []);

  // Magnetic declination — offline WMM calculation with optional manual user override
  const [declination, setDeclination] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('com.spiritual.compass.app_declination');
      if (saved !== null && !isNaN(parseFloat(saved))) return parseFloat(saved);
    } catch {}
    return -0.2;
  });
  const [customDeclination, setCustomDeclination] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('com.spiritual.compass.custom_declination');
      if (saved !== null && !isNaN(parseFloat(saved))) return parseFloat(saved);
    } catch {}
    return null;
  });
  const effectiveDeclination = customDeclination !== null ? customDeclination : declination;

  useEffect(() => {
    if (!location) return;
    const lat = location.latitude;
    const lon = location.longitude;

    // High-precision offline World Magnetic Model (WMM) calculation
    const wmmDec = calculateMagneticDeclination(lat, lon);
    setDeclination(wmmDec);
    try { localStorage.setItem('com.spiritual.compass.app_declination', wmmDec.toString()); } catch {}
  }, [location?.latitude, location?.longitude]);

  const triggerHapticFeedback = async (style = ImpactStyle.Light) => {
    if (!hapticEnabled) return;
    // Chromium User Activation guard: prevent "[Intervention] Blocked call to navigator.vibrate"
    const hasActivation = typeof navigator !== 'undefined' && (
      Boolean((navigator as any).userActivation?.hasBeenActive) ||
      userInteractedRef.current
    );
    if (!hasActivation) return;

    try {
      await Haptics.impact({ style });
    } catch {
      try {
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(style === ImpactStyle.Medium ? 50 : 25);
        }
      } catch {}
    }
  };

  const playBellSound = (type: 'tick' | 'bell' | 'chime' | 'singingBowl' = 'bell', forcePlay = false) => {
    if (!forcePlay && !soundEnabledRef.current) return;
    const hasActivation = forcePlay || (typeof navigator !== 'undefined' && (
      Boolean((navigator as any).userActivation?.hasBeenActive) ||
      userInteractedRef.current
    ));
    if (!hasActivation) return;

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioContextClass();
      }
      const audioCtx = audioCtxRef.current;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }

      if (type === 'tick') {
        // Crisp horological mechanical tick when dial rotates across 5° marks
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1150, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(420, audioCtx.currentTime + 0.018);
        gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.018);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.02);
        return;
      }

      if (type === 'singingBowl') {
        // Tibetan Singing Bowl Harmonic Tone: 432 Hz root, 864 Hz harmonic octave, 1296 Hz shimmer
        const harmonics = [
          { freq: 432.0, gain: 0.24, decay: 2.6, delay: 0 },
          { freq: 433.2, gain: 0.18, decay: 2.4, delay: 0.01 },
          { freq: 864.0, gain: 0.12, decay: 1.9, delay: 0.02 },
          { freq: 1296.0, gain: 0.06, decay: 1.4, delay: 0.03 },
        ];
        harmonics.forEach(h => {
          const osc = audioCtx.createOscillator();
          const gainNode = audioCtx.createGain();
          osc.connect(gainNode);
          gainNode.connect(audioCtx.destination);
          osc.frequency.value = h.freq;
          osc.type = 'sine';
          const startTime = audioCtx.currentTime + h.delay;
          gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
          gainNode.gain.linearRampToValueAtTime(h.gain, startTime + 0.03);
          gainNode.gain.exponentialRampToValueAtTime(0.0005, startTime + h.decay);
          osc.start(startTime);
          osc.stop(startTime + h.decay + 0.1);
        });
        return;
      }

      const frequencies = type === 'bell' ? [523.25, 659.25, 783.99] : [587.33, 739.99, 880.00];
      frequencies.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.frequency.value = freq;
        osc.type = 'sine';
        const startTime = audioCtx.currentTime + idx * 0.07;
        const duration = 1.4;
        gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.18, startTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.1);
      });
    } catch {}
  };

  const sunPos = useMemo(() => {
    if (!location) return null;
    try {
      const pos = SunCalc.getPosition(new Date(), location.latitude, location.longitude);
      // Only display the Sun badge on the compass dial when the Sun is above the horizon
      if (pos.altitude < -0.02) return null;
      return (pos.azimuth * 180 / Math.PI) + 180;
    } catch {
      return null;
    }
  }, [location, nowTick]);

  const moonPos = useMemo(() => {
    if (!location) return null;
    try {
      const pos = SunCalc.getMoonPosition(new Date(), location.latitude, location.longitude);
      if (pos.altitude < -0.02) return null;
      return (pos.azimuth * 180 / Math.PI) + 180;
    } catch {
      return null;
    }
  }, [location, nowTick]);

  const applySmoothedHeading = (rawHeading: number) => {
    const compassHeading = ((rawHeading % 360) + 360) % 360;
    const targetRad = compassHeading * (Math.PI / 180);
    const targetVec = { x: Math.sin(targetRad), y: Math.cos(targetRad) };

    if (!smoothedVectorRef.current || smoothingMode === 'fast') {
      smoothedVectorRef.current = targetVec;
      const roundedFast = Math.round(compassHeading) % 360;
      setHeading(prev => (prev !== null && Math.round(prev) % 360 === roundedFast ? prev : compassHeading));
      return;
    }

    const prevHeading = ((Math.atan2(smoothedVectorRef.current.x, smoothedVectorRef.current.y) * (180 / Math.PI)) + 360) % 360;
    const deltaDeg = Math.abs(((compassHeading - prevHeading + 540) % 360) - 180);

    if (deltaDeg < 0.05) return;

    const factor = smoothingMode === 'steady'
      ? Math.min(0.32, Math.max(0.14, deltaDeg * 0.03))
      : Math.min(0.55, Math.max(0.25, deltaDeg * 0.06));

    let nx = smoothedVectorRef.current.x + (targetVec.x - smoothedVectorRef.current.x) * factor;
    let ny = smoothedVectorRef.current.y + (targetVec.y - smoothedVectorRef.current.y) * factor;
    const len = Math.hypot(nx, ny);
    if (len > 1e-6) {
      nx /= len;
      ny /= len;
    }
    smoothedVectorRef.current = { x: nx, y: ny };

    const smoothedRad = Math.atan2(nx, ny);
    const finalHeading = (smoothedRad * (180 / Math.PI) + 360) % 360;
    const roundedFinal = Math.round(finalHeading) % 360;
    setHeading(prev => (prev !== null && Math.round(prev) % 360 === roundedFinal ? prev : finalHeading));
  };

  // Native Android Hardware Sensor Fusion Callback (from MainActivity.java SensorManager)
  const handleNativeCompass = (
    nativeHeading: number,
    nativePitch: number,
    nativeRoll: number,
    nativeFlux: number,
    nativeAcc: number
  ) => {
    usingNativeSensorRef.current = true;
    if (isHeadingLocked) return;

    if (!isNaN(nativeHeading) && nativeHeading >= 0) {
      applySmoothedHeading(nativeHeading);
    }

    const needsFineTilt = mainTab === 'level' || showCalibrationModal;
    if (!isNaN(nativePitch)) {
      smoothedPitchRef.current += (nativePitch - smoothedPitchRef.current) * 0.28;
      const nextPitch = Math.abs(smoothedPitchRef.current) < 0.05
        ? 0
        : needsFineTilt
          ? Math.round(smoothedPitchRef.current * 10) / 10
          : Math.round(smoothedPitchRef.current * 2) / 2;
      setPitch(prev => (prev === nextPitch ? prev : nextPitch));
    }

    if (!isNaN(nativeRoll)) {
      smoothedRollRef.current += (nativeRoll - smoothedRollRef.current) * 0.28;
      const nextRoll = Math.abs(smoothedRollRef.current) < 0.05
        ? 0
        : needsFineTilt
          ? Math.round(smoothedRollRef.current * 10) / 10
          : Math.round(smoothedRollRef.current * 2) / 2;
      setRoll(prev => (prev === nextRoll ? prev : nextRoll));
    }

    if (nativeFlux > 0) {
      const roundedFlux = Math.round(nativeFlux);
      setMagneticFlux(prev => (prev === roundedFlux ? prev : roundedFlux));
      const isAnomalousFlux = roundedFlux > 75 || roundedFlux < 20;
      const isLowAccuracy = nativeAcc >= 0 && nativeAcc <= 1; // SENSOR_STATUS_UNRELIABLE (0) or LOW (1)
      const nextInterference = isAnomalousFlux || isLowAccuracy;
      setIsMagneticInterference(prev => (prev === nextInterference ? prev : nextInterference));
    }

    // Map Android SensorManager accuracy (3=HIGH, 2=MEDIUM, 1=LOW, 0=UNRELIABLE) to degree uncertainty
    if (nativeAcc >= 0) {
      const mappedAcc = nativeAcc === 3 ? 5 : nativeAcc === 2 ? 15 : 35;
      setCompassAccuracy(prev => (prev === mappedAcc ? prev : mappedAcc));
    }
  };
  handleNativeCompassRef.current = handleNativeCompass;

  const handleOrientation = (event: any, isAbsolute: boolean) => {
    // If native Android hardware sensor fusion is active, ignore WebView orientation events completely
    if (usingNativeSensorRef.current) return;
    if (isHeadingLocked) return;

    const hasIOSHeading = event.webkitCompassHeading !== undefined && event.webkitCompassHeading !== null;
    // Only trust geomagnetic absolute orientation events (deviceorientationabsolute or explicit event.absolute === true)
    // NEVER use non-absolute gyroscope-only alpha for compass heading — its 0° is an arbitrary startup direction!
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
      // iOS: webkitCompassHeading is already tilt-compensated magnetic north (0–360°, CW)
      compassHeading = event.webkitCompassHeading;
    } else if (isGeomagneticAbsolute && event.alpha !== null && event.alpha !== undefined) {
      // W3C DeviceOrientation 3D Rotation Matrix R = Z(alpha) * X'(beta) * Y''(gamma)
      // Computes true 3D tilt- & gimbal-lock-compensated compass heading without 180° flips when held upright
      const degToRad = Math.PI / 180;
      const alphaRad = event.alpha * degToRad;
      const betaRad = (event.beta ?? 0) * degToRad;
      const gammaRad = (event.gamma ?? 0) * degToRad;

      const cA = Math.cos(alphaRad);
      const sA = Math.sin(alphaRad);
      const cB = Math.cos(betaRad);
      const sB = Math.sin(betaRad);
      const cG = Math.cos(gammaRad);
      const sG = Math.sin(gammaRad);

      // Device +Y axis (screen top edge) in Earth frame (X=East, Y=North, Z=Up)
      const yEast = -sA * cB;
      const yNorth = cA * cB;
      const yUp = sB;

      // Device -Z axis (back of phone / camera forward vector) in Earth frame
      const negZEast = -cA * sG - sA * sB * cG;
      const negZNorth = -sA * sG + cA * sB * cG;
      const zUp = cB * cG;

      // Smoothly blend +Y (when phone is flat) and -Z (when phone is held upright / tilted past 90°)
      const wY = Math.max(0, zUp);
      const wZ = Math.max(0, yUp);

      let fEast: number;
      let fNorth: number;
      if (wY + wZ > 0.1) {
        fEast = wY * yEast + wZ * negZEast;
        fNorth = wY * yNorth + wZ * negZNorth;
      } else {
        fEast = yEast;
        fNorth = yNorth;
      }

      if (fEast * fEast + fNorth * fNorth > 1e-6) {
        compassHeading = ((Math.atan2(fEast, fNorth) * (180 / Math.PI)) + 360) % 360;
      } else {
        compassHeading = (360 - event.alpha + 360) % 360;
      }

      // Screen orientation compensation (portrait=0, landscape-right=90, etc.)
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

    // Pitch & roll can safely update from either absolute or standard event (skip standard if absolute is active)
    if (!isAbsolute && usingAbsoluteRef.current) return;

    if (event.beta !== null && event.beta !== undefined) {
      smoothedPitchRef.current += (event.beta - smoothedPitchRef.current) * 0.25;
      const nextPitch = Math.abs(smoothedPitchRef.current) < 0.05 ? 0 : Math.round(smoothedPitchRef.current * 10) / 10;
      setPitch(prev => (prev === nextPitch ? prev : nextPitch));
    }
    if (event.gamma !== null && event.gamma !== undefined) {
      smoothedRollRef.current += (event.gamma - smoothedRollRef.current) * 0.25;
      const nextRoll = Math.abs(smoothedRollRef.current) < 0.05 ? 0 : Math.round(smoothedRollRef.current * 10) / 10;
      setRoll(prev => (prev === nextRoll ? prev : nextRoll));
    }
  };
  handleOrientationRef.current = handleOrientation;

  useEffect(() => {
    let removeListener: (() => void) | null = null;

    // Register Native Android Hardware Sensor Fusion bridge on window
    (window as any).__onNativeCompassUpdate = (
      h: number,
      p: number,
      r: number,
      flux: number,
      acc: number
    ) => {
      handleNativeCompassRef.current?.(h, p, r, flux, acc);
    };

    const setupSensors = async () => {
      if (typeof (DeviceOrientationEvent as any)?.requestPermission === 'function') {
        try {
          const res = await (DeviceOrientationEvent as any).requestPermission();
          if (res !== 'granted') return;
        } catch {}
      }

      const onAbsolute = (e: any) => handleOrientationRef.current?.(e, true);
      const onStandard = (e: any) => handleOrientationRef.current?.(e, false);

      // Register absolute FIRST so it takes priority over standard events
      window.addEventListener('deviceorientationabsolute' as any, onAbsolute, true);
      window.addEventListener('deviceorientation', onStandard, true);

      // Raw Magnetometer API for direct metal / magnetic interference detection (Web fallback)
      let magSensor: any = null;
      if (typeof window !== 'undefined' && 'Magnetometer' in window) {
        try {
          magSensor = new (window as any).Magnetometer({ frequency: 10 });
          magSensor.addEventListener('reading', () => {
            if (usingNativeSensorRef.current) return;
            const { x, y, z } = magSensor;
            if (x !== undefined && y !== undefined && z !== undefined) {
              const flux = Math.round(Math.sqrt(x * x + y * y + z * z));
              setMagneticFlux(flux);
              // Earth natural magnetic flux is 30 - 65 uT. Strong local metal / EMI causes > 75 uT or near-zero collapse
              setIsMagneticInterference(flux > 75 || (flux < 20 && flux > 0));
            }
          });
          magSensor.addEventListener('error', () => {});
          magSensor.start();
        } catch {}
      }

      removeListener = () => {
        window.removeEventListener('deviceorientationabsolute' as any, onAbsolute, true);
        window.removeEventListener('deviceorientation', onStandard, true);
        if (magSensor) {
          try { magSensor.stop(); } catch {}
        }
      };
    };

    setupSensors();
    return () => {
      delete (window as any).__onNativeCompassUpdate;
      if (removeListener) removeListener();
    };
  }, []);

  // Dial is read-only — pointer events are intentionally no-ops
  const handlePointerDown = useCallback((_e: React.PointerEvent) => {}, []);
  const handlePointerMove = useCallback((_e: React.PointerEvent) => {}, []);
  const handlePointerUp = useCallback((_e: React.PointerEvent) => {}, []);

  // Re-center: clear smoothed vector so next sensor event snaps to true current heading.
  // Also unlocks heading if it was locked. Like Google Maps' re-center button.
  const handleRecenter = useCallback(() => {
    smoothedVectorRef.current = null;
    if (isHeadingLocked) setIsHeadingLocked(false);
    triggerHapticFeedback(ImpactStyle.Medium);
    toast.success(language === 'hi' ? 'कंपास पुनः केंद्रित हुआ ✓' : 'Compass Re-centered ✓');
  }, [isHeadingLocked, language]);

  const handleSelectPada = useCallback((pada: VastuPada32) => {
    triggerHapticFeedback(ImpactStyle.Light);
    setSelectedPadaModal(pada);
  }, []);

  const displayHeading = useMemo(() => {
    if (heading === null) return 0;
    if (!useTrueNorth) return heading;
    return ((heading + effectiveDeclination) % 360 + 360) % 360;
  }, [heading, useTrueNorth, effectiveDeclination]);

  // ── Smooth dial rotation: ease the rendered heading toward the live heading ──
  const [smoothHeading, setSmoothHeading] = useState<number>(displayHeading);
  const smoothHeadingRef = useRef<number>(displayHeading);
  const targetHeadingRef = useRef<number>(displayHeading);
  const rafRef = useRef<number | null>(null);
  const lastCardinalRef = useRef<number>(-1);

  useEffect(() => {
    targetHeadingRef.current = displayHeading;
    if (rafRef.current !== null) return; // animation already running
    const step = () => {
      const current = smoothHeadingRef.current;
      const target = targetHeadingRef.current;
      // Shortest angular path
      let diff = (target - current) % 360;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      // Premium fluid damping — 0.16 ease factor delivers luxurious fluid-damped compass motion without nervous jitter
      const easeFactor = 0.16;
      const next = current + diff * easeFactor;
      smoothHeadingRef.current = next;
      // Drive dial GPU rotation directly at 60fps without re-rendering CompassView on fractional degrees
      if (dialRef.current) {
        dialRef.current.style.transform = `translate3d(0, 0, 0) rotate(${-next}deg)`;
      }
      const intRounded = Math.round(next);
      setSmoothHeading(prev => (prev === intRounded ? prev : intRounded));

      // Track 5° crossing for mechanical watchmaker tick sound (only on deliberate turning, diff > 1.2°)
      const norm = ((next % 360) + 360) % 360;
      const cardinal = Math.round(norm / 5);
      if (cardinal !== lastCardinalRef.current && Math.abs(diff) > 1.2) {
        lastCardinalRef.current = cardinal;
        const nowMs = Date.now();
        if (nowMs - lastTickSoundTimeRef.current >= 90) {
          lastTickSoundTimeRef.current = nowMs;
          playBellSound('tick');
        }
      }

      // 8-Direction Audio & Haptic Feedback: N (0°), NE (45°), E (90°), SE (135°), S (180°), SW (225°), W (270°), NW (315°)
      const nearestOctant = Math.round(norm / 45) % 8;
      const octantAngle = nearestOctant * 45;
      let distToOctant = Math.abs(norm - octantAngle);
      if (distToOctant > 180) distToOctant = 360 - distToOctant;

      if (distToOctant <= 2.2) {
        if (lastSpokenCardinalIndexRef.current !== nearestOctant && Date.now() - lastCardinalSoundTimeRef.current > 900) {
          lastSpokenCardinalIndexRef.current = nearestOctant;
          lastCardinalSoundTimeRef.current = Date.now();
          if (nearestOctant === 0) {
            // Pure North (0°): Sacred Tibetan Singing Bowl
            playBellSound('singingBowl');
            triggerHapticFeedback(ImpactStyle.Medium);
          } else if (nearestOctant % 2 === 0) {
            // Principal Cardinals: East (90°), South (180°), West (270°)
            playBellSound('bell');
            triggerHapticFeedback(ImpactStyle.Medium);
          } else {
            // Intercardinals: NE (45°), SE (135°), SW (225°), NW (315°)
            playBellSound('chime');
            triggerHapticFeedback(ImpactStyle.Light);
          }
        }
      } else if (distToOctant > 4.5) {
        lastSpokenCardinalIndexRef.current = -1;
      }

      // Micro Cardinal Snap Haptic on exact North (0°), East (90°), South (180°), West (270°) with hysteresis (enter <= 0.6°, exit > 1.8°)
      const matchedSnapAngle = CARDINAL_SNAP_ANGLES.find(a => {
        const d = Math.abs(norm - a);
        return d <= 0.6 || Math.abs(d - 360) <= 0.6;
      });
      if (matchedSnapAngle !== undefined) {
        if (lastCardinalSnapAngleRef.current !== matchedSnapAngle && Date.now() - lastCardinalSnapTimeRef.current > 1200) {
          lastCardinalSnapAngleRef.current = matchedSnapAngle;
          lastCardinalSnapTimeRef.current = Date.now();
          triggerHapticFeedback(ImpactStyle.Light);
        }
      } else if (lastCardinalSnapAngleRef.current !== null) {
        const exitDist = Math.abs(norm - lastCardinalSnapAngleRef.current);
        const wrappedExitDist = Math.min(exitDist, Math.abs(exitDist - 360));
        if (wrappedExitDist > 1.8) {
          lastCardinalSnapAngleRef.current = null;
        }
      }

      // Settle deadband at 0.22° to prevent spinning continuous 60fps rAF loop when phone is stationary
      if (Math.abs(diff) > 0.22) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        smoothHeadingRef.current = target;
        setSmoothHeading(Math.round(target * 10) / 10);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [displayHeading]);

  // renderedHeading is purely sensor-driven (no drag offset)
  const renderedHeading = ((smoothHeading % 360) + 360) % 360;

  const courseDeviation = useMemo(() => {
    if (targetHeading === null) return 0;
    return ((renderedHeading - targetHeading + 540) % 360) - 180;
  }, [renderedHeading, targetHeading]);

  const handleSatelliteModeChange = useCallback((m: 'satellite' | 'telescope' | 'map' | 'standard') => {
    setSatelliteMode(m);
  }, []);

  const handleOpenLevel = useCallback(() => {
    setMainTab('level');
    triggerHapticFeedback();
  }, [triggerHapticFeedback]);

  const handleOpenSatelliteAR = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      mediaStreamRef.current = null;
      setIsFlashlightOn(false);
    }
    setSatelliteMode('telescope');
    triggerHapticFeedback();
  }, [triggerHapticFeedback]);

  const handleOpenSatelliteMap = useCallback(() => {
    setSatelliteMode('map');
    triggerHapticFeedback();
  }, [triggerHapticFeedback]);

  const handleVastuHaptic = useCallback(() => {
    triggerHapticFeedback(ImpactStyle.Light);
  }, [triggerHapticFeedback]);

  const handleToggleHeadingLock = useCallback(() => {
    setIsHeadingLocked(prev => !prev);
    triggerHapticFeedback(ImpactStyle.Medium);
  }, [triggerHapticFeedback]);

  const isOnCourse = useMemo(() => {
    return targetHeading !== null && Math.abs(courseDeviation) <= 3;
  }, [targetHeading, courseDeviation]);

  // Audio-Haptic Confirmation Chime when locking onto Target Course / Saved Bearing (with hysteresis)
  useEffect(() => {
    if (targetHeading === null) {
      wasOnCourseRef.current = false;
      return;
    }
    const dev = Math.abs(courseDeviation);
    if (dev <= 2.5 && !wasOnCourseRef.current) {
      wasOnCourseRef.current = true;
      playBellSound('bell');
      triggerHapticFeedback(ImpactStyle.Medium);
    } else if (dev > 4.5) {
      wasOnCourseRef.current = false;
    }
  }, [targetHeading, courseDeviation]);

  const isFacingQibla = useMemo(() => {
    if (heading === null) return false;
    // Qibla bearing is a true geographic bearing, so compare against true heading regardless of display toggle
    const trueHeading = ((heading + effectiveDeclination) % 360 + 360) % 360;
    let diff = Math.abs(trueHeading - qiblaBearing);
    if (diff > 180) diff = 360 - diff;
    return diff <= 3.5;
  }, [heading, effectiveDeclination, qiblaBearing]);

  const effectivePitch = pitch - (tareOffset?.pitch ?? 0);
  const effectiveRoll = roll - (tareOffset?.roll ?? 0);
  const totalTilt = Math.sqrt(effectivePitch * effectivePitch + effectiveRoll * effectiveRoll);
  const isLevel = totalTilt <= 1.5;
  const isLocationLive = Boolean(
    location &&
    !location.isOffline &&
    location.source === 'gps' &&
    !locationError
  );

  const roundedHeading = useMemo(() => {
    return heading !== null ? Math.round(((renderedHeading % 360) + 360) % 360) % 360 : null;
  }, [heading, renderedHeading]);

  const vastuInfo = useMemo(() => getVastuDetails(roundedHeading ?? 0, language), [roundedHeading, language]);
  const currentPada = useMemo(() => get32Pada(roundedHeading ?? 0), [roundedHeading]);

  const copyCoordinates = async () => {
    triggerHapticFeedback();
    const lat = location ? location.latitude.toFixed(6) : '—';
    const lng = location ? location.longitude.toFixed(6) : '—';
    const deg = roundedHeading ?? 0;
    const vastu = getVastuDetails(displayHeading, language);
    const text = language === 'hi'
      ? `🧭 डिजिटल कंपास 360°:\nदिशा: ${deg}° (${vastu.name})\nअक्षांश/देशांतर: ${lat}°, ${lng}°\nऊंचाई: ${location?.altitude ? Math.round(location.altitude * 3.28084) : '—'} FT`
      : `🧭 Digital Compass 360°:\nHeading: ${deg}° (${vastu.name})\nCoordinates: ${lat}°, ${lng}°\nSea Level: ${location?.altitude ? Math.round(location.altitude * 3.28084) : '—'} FT`;
    
    try {
      if (navigator.share) {
        await navigator.share({ title: t.appTitle, text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success(t.copiedToast);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(t.copiedToast);
      } catch {}
    }
  };

  // 1-Tap WhatsApp Direct Share for House Directions & Padas
  const handleWhatsAppShareDirection = async () => {
    triggerHapticFeedback(ImpactStyle.Medium);
    const deg = roundedHeading ?? 0;
    const vastu = getVastuDetails(displayHeading, language);
    const currentPadaInfo = currentPada ? `${language === 'hi' ? currentPada.nameHi : currentPada.nameEn} (${currentPada.code})` : '';

    const text = [
      `🧭 *${language === 'hi' ? 'डिजिटल कंपास व वैदिक वास्तु' : 'Digital Compass & Vastu'}*`,
      `📍 *${language === 'hi' ? 'दिशा (Direction)' : 'Direction'}:* ${deg}° ${vastu.name} (${vastu.code})`,
      currentPadaInfo ? `🌟 *${language === 'hi' ? '32 देवता पद' : '32 Devta Pada'}:* ${currentPadaInfo}` : '',
      location?.city ? `🗺️ *${language === 'hi' ? 'स्थान' : 'Location'}:* ${location.city}${location.state ? `, ${location.state}` : ''}` : '',
      `━━━━━━━━━━━━━━━━━━`,
      `📲 ${language === 'hi' ? 'अपने घर का वास्तु व मुख्य द्वार अभी चेक करें:' : 'Check your home Vastu & main door here:'}`,
      `https://play.google.com/store/apps/details?id=com.spiritual.compass`
    ].filter(Boolean).join('\n');

    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: language === 'hi' ? 'कंपास दिशा व वास्तु' : 'Compass Direction & Vastu',
          text,
          url: 'https://play.google.com/store/apps/details?id=com.spiritual.compass',
          dialogTitle: language === 'hi' ? 'व्हाट्सएप पर शेयर करें' : 'Share via WhatsApp'
        });
        return;
      } catch {}
    }

    try {
      window.open(whatsappUrl, '_blank');
      toast.success(language === 'hi' ? 'व्हाट्सएप खोला जा रहा है!' : 'Opening WhatsApp!');
    } catch {
      await navigator.clipboard.writeText(text);
      toast.success(language === 'hi' ? 'दिशा कॉपी हो गई!' : 'Direction copied to clipboard!');
    }
  };

  // 1-Tap App Referral Share for WhatsApp & Social
  const handleShareApp = async () => {
    triggerHapticFeedback(ImpactStyle.Medium);
    const shareText = language === 'hi'
      ? `🧭 *डिजिटल कंपास व वैदिक वास्तु (Digital Compass & Vastu Suite)*\n\n✅ 100% ऑफ़लाइन — बिना इंटरनेट चलता है\n✅ 16 दिशाएं, 32 देवता पद व वैदिक वास्तु चक्र\n✅ दैनिक शुभ चौघड़िया व राहु काल समय\n✅ घर / ऑफिस वास्तु ऑडिट व सर्टिफिकेट\n\n📥 अभी गूगल प्ले स्टोर से डाउनलोड करें:\nhttps://play.google.com/store/apps/details?id=com.spiritual.compass`
      : `🧭 *Digital Compass & Vedic Vastu Suite*\n\n✅ 100% Offline — Works without Internet\n✅ 16 Vastu Zones, 32 Devta Padas & Mandala\n✅ Daily Auspicious Choghadiya & Rahu Kaal\n✅ Complete Home Vastu Audit & Certificate\n\n📥 Download now on Google Play Store:\nhttps://play.google.com/store/apps/details?id=com.spiritual.compass`;

    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: 'Digital Compass & Vastu Suite',
          text: shareText,
          url: 'https://play.google.com/store/apps/details?id=com.spiritual.compass',
          dialogTitle: language === 'hi' ? 'ऐप साझा करें' : 'Share App'
        });
      } else if (navigator.share) {
        await navigator.share({
          title: 'Digital Compass & Vastu Suite',
          text: shareText
        });
      } else {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`, '_blank');
      }
    } catch {
      try {
        await navigator.clipboard.writeText(shareText);
        toast.success(language === 'hi' ? 'ऐप लिंक कॉपी हो गया!' : 'App link copied to clipboard!');
      } catch {}
    }
  };

  // Dedicated share button — always prefers the native share sheet
  const shareCoordinates = async () => {
    triggerHapticFeedback();
    const lat = location ? location.latitude.toFixed(6) : '—';
    const lng = location ? location.longitude.toFixed(6) : '—';
    const text = language === 'hi'
      ? `📍 मेरा स्थान: ${lat}°, ${lng}°`
      : `📍 My location: ${lat}°, ${lng}°`;
    try {
      if (navigator.share) {
        await navigator.share({ title: t.appTitle, text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success(t.copiedToast);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(t.copiedToast);
      } catch {}
    }
  };

  const formatTime = (date: Date | null, fallback: string) => {
    if (!date) return fallback;
    return date.toLocaleTimeString(language === 'hi' ? 'hi-IN' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: timeFormat === '12' });
  };

  // Sun countdown: sunrise / sunset / next sunrise (feature 3)
  const sunCountdown = useMemo(() => {
    const now = new Date(nowTick);
    const fmtDur = (ms: number) => {
      const mins = Math.max(0, Math.round(ms / 60000));
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return h > 0 ? `${h}h ${m}m` : `${m}m`;
    };
    if (times.sunrise && now < times.sunrise) {
      return { label: language === 'hi' ? 'सूर्योदय में' : 'Sunrise in', ms: times.sunrise.getTime() - now.getTime() };
    }
    if (times.sunset && now < times.sunset) {
      return { label: language === 'hi' ? 'सूर्यास्त में' : 'Sunset in', ms: times.sunset.getTime() - now.getTime() };
    }
    if (times.sunrise) {
      const tomorrow = new Date(times.sunrise);
      tomorrow.setDate(tomorrow.getDate() + 1);
      return { label: language === 'hi' ? 'कल सूर्योदय में' : 'Sunrise tomorrow in', ms: tomorrow.getTime() - now.getTime() };
    }
    return null;
  }, [times, nowTick, language]);

  return (
    <div
      className={cn(
        "w-full min-h-screen flex flex-col items-center pb-28 px-2.5 sm:px-4 select-none relative overflow-x-hidden transition-colors duration-500",
        palette.appBg,
        palette.appText
      )}
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 5.5rem)'
      }}
    >
      {/* Dynamic ambient color glows tailored to the active dial palette (lightweight GPU blur) */}
      <div className={cn("absolute -top-16 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full blur-xl opacity-45 pointer-events-none", palette.ambientBlobs.top)} />
      <div className={cn("absolute top-[32rem] -left-24 h-52 w-52 rounded-full blur-xl opacity-40 pointer-events-none", palette.ambientBlobs.left)} />
      <div className={cn("absolute top-[48rem] -right-24 h-52 w-52 rounded-full blur-xl opacity-40 pointer-events-none", palette.ambientBlobs.right)} />

      {/* Top Header — Cohesive with active dialer palette */}
      <header className={cn(
        "w-full max-w-xl flex flex-col items-center justify-between py-2 px-3 mb-2 relative z-50 rounded-2xl transition-all duration-300 shrink-0 gap-1.5",
        palette.headerBg,
        palette.headerBorder
      )}>
        {/* Line 1: Logo + Title */}
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={cn(
              "w-9 h-9 rounded-full shrink-0 overflow-hidden ring-2 transition-all duration-300",
              palette.headerRing
            )}>
              <img 
                src="/icon-192.png?v=2" 
                alt={t.appTitle} 
                className="w-full h-full rounded-full object-cover scale-[1.02]" 
              />
            </div>
            <h1 className="text-base sm:text-lg font-black tracking-tight leading-snug pt-0.5 pb-0 truncate">
              <span className={cn(
                "bg-clip-text text-transparent",
                palette.isLight
                  ? "bg-gradient-to-r from-amber-800 via-amber-700 to-amber-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]"
                  : "bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 drop-shadow-[0_1px_2px_rgba(217,119,6,0.3)]"
              )}>
                DIGITAL{' '}
              </span>
              <span className={cn(
                "bg-clip-text text-transparent",
                palette.isLight
                  ? "bg-gradient-to-r from-rose-700 via-red-700 to-rose-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.7)]"
                  : "bg-gradient-to-r from-rose-400 via-red-500 to-rose-600 drop-shadow-[0_1px_2px_rgba(220,38,38,0.3)]"
              )}>
                COMPASS
              </span>
            </h1>
          </div>

          {/* Line 1 Right: Subtle Offline Privacy Shield + Settings */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => {
                setShowOfflinePrivacyModal(true);
                triggerHapticFeedback(ImpactStyle.Light);
              }}
              className={cn(
                "p-1 rounded-lg active:scale-95 transition-all shadow-sm border",
                palette.headerBtnBg,
                palette.headerBtnBorder,
                "text-emerald-500"
              )}
              title={language === 'hi' ? '100% ऑफ़लाइन व पूर्ण सुरक्षित' : '100% Offline & Private Promise'}
              aria-label="100% Offline & Private Promise"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                setShowSettings(true);
                triggerHapticFeedback();
              }}
              className={cn(
                "p-1 rounded-lg active:scale-95 transition-all shadow-sm border",
                palette.headerBtnBg,
                palette.headerBtnBorder,
                palette.headerBtnText
              )}
              title={t.settings}
            >
              <Settings className={cn("w-3.5 h-3.5", palette.headerBtnIcon)} />
            </button>
          </div>
        </div>
        {/* Line 2: Subtitle + All Tools */}
        <div className="w-full flex items-center justify-between">
          <span className={cn(
            "text-[12px] sm:text-[11px] font-bold tracking-widest uppercase leading-tight transition-colors",
            palette.headerSubtext
          )}>
            {language === 'hi' ? 'सटीक 360° एवं सैटलाइट सूट' : 'PRECISION 360° & SATELLITE SUITE'}
          </span>
          <button
            onClick={() => {
              setShowFeatureExplorer(true);
              triggerHapticFeedback();
            }}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-lg border active:scale-95 transition-all shadow-sm",
              palette.headerBtnBg,
              palette.headerBtnBorder,
              palette.headerBtnText
            )}
            title={language === 'hi' ? 'सभी 13+ टूल्स एवं फीचर्स (टूलबॉक्स)' : 'All 13+ Tools & Features (Toolbox)'}
          >
            <Sparkles className={cn("w-3 h-3", palette.headerBtnIcon)} />
            <span className="text-[11px] font-black uppercase tracking-wider whitespace-nowrap">
              {language === 'hi' ? 'सभी टूल्स' : 'All Tools'}
            </span>
          </button>
        </div>
      </header>



      {/* Tab 1: COMPASS VIEW */}
      {mainTab === 'compass' && (
        <>
          {/* Theme Header Strip */}
          <div className={cn(
            "w-full max-w-xl flex items-center justify-between text-[11px] font-black uppercase tracking-widest px-1 mb-1.5",
            palette.isLight ? 'text-stone-700' : 'text-stone-300'
          )}>
            <span className="flex items-center gap-1.5">
              <Palette className="w-3 h-3" />
              {language === 'hi' ? 'कंपास थीम' : 'COMPASS THEME'}
            </span>

            {/* Quick Calibrate Badge with 3-Bar Visual Sensor Accuracy Meter */}
            {(() => {
              const accLevel =
                isMagneticInterference || (compassAccuracy != null && compassAccuracy > 25)
                  ? 1
                  : compassAccuracy != null && compassAccuracy > 10
                  ? 2
                  : 3;
              return (
                <button
                  onClick={() => {
                    setShowCalibrationModal(true);
                    triggerHapticFeedback(ImpactStyle.Light);
                  }}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-0.5 rounded-xl text-[11px] font-black uppercase tracking-wider border shadow-xs transition-all active:scale-95",
                    accLevel === 1
                      ? "bg-rose-500 text-white border-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.6)]"
                      : palette.isLight
                      ? "bg-gradient-to-r from-amber-100 to-amber-200/90 text-amber-950 border-amber-400/80 hover:bg-amber-200"
                      : "bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30"
                  )}
                  title={language === 'hi' ? 'सेंसर कैलिब्रेशन (8-आकार गति)' : 'Sensor Calibration'}
                >
                  {/* 3-Bar Signal Strength / Accuracy Meter */}
                  <span className="flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                    <span className={cn("w-[3px] h-1.5 rounded-xs", accLevel === 1 ? "bg-white" : accLevel === 2 ? "bg-amber-500" : "bg-emerald-500")} />
                    <span className={cn("w-[3px] h-2 rounded-xs", accLevel >= 2 ? (accLevel === 2 ? "bg-amber-500" : "bg-emerald-500") : "bg-white/30")} />
                    <span className={cn("w-[3px] h-3 rounded-xs", accLevel === 3 ? "bg-emerald-500" : (accLevel === 1 ? "bg-white/30" : "bg-stone-400/40"))} />
                  </span>
                  <span>{language === 'hi' ? 'कैलिब्रेट' : 'CALIBRATE'}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {compassAccuracy != null ? `±${Math.round(compassAccuracy)}°` : 'OK'}
                  </span>
                </button>
              );
            })()}
          </div>

          {/* Horizontal Theme Pill Chips */}
          <div
            className="w-full max-w-xl flex items-center gap-2 mb-1.5 overflow-x-auto no-scrollbar py-1.5 px-2 touch-pan-x overscroll-contain"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {COMPASS_STYLES.map((st) => (
              <button
                key={st.id}
                onClick={() => handleSelectStyle(st.id)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-[12px] uppercase font-black tracking-wider whitespace-nowrap transition-all duration-200 shrink-0 border flex items-center gap-1.5",
                  selectedStyle === st.id
                    ? st.id === 'satellite_earth'
                      ? "bg-gradient-to-r from-rose-500 to-red-600 text-white border-red-400 shadow-[0_0_15px_rgba(239,68,68,0.8)] scale-[1.02]"
                      : st.id === 'vedic_mandala'
                      ? theme === 'light'
                        ? "bg-teal-400/90 text-teal-950 border-teal-600 shadow-[0_0_15px_rgba(20,184,166,0.5)] scale-[1.02]"
                        : "bg-[#00F0FF]/30 text-teal-200 border-teal-400 shadow-[0_0_15px_rgba(0,240,255,0.6)] scale-[1.02]"
                      : st.id === 'royal_gold'
                      ? "bg-gradient-to-r from-[#B8860B] via-[#F1C40F] to-[#FDE047] text-[#1A1300] border-[#FDE047] shadow-[0_0_20px_rgba(241,196,15,0.75)] scale-[1.03] font-black"
                      : st.id === 'sandalwood'
                      ? "bg-gradient-to-r from-[#D2B48C] via-[#E8D7C2] to-[#C9A67E] text-[#4A2E16] border-[#8C6239] shadow-[0_0_16px_rgba(140,98,57,0.5)] scale-[1.03] font-black"
                      : st.id === 'color_palette'
                      ? "bg-gradient-to-r from-[#374151] via-[#4B5563] to-[#1F2937] text-white border-slate-300 shadow-[0_0_16px_rgba(255,255,255,0.4)] scale-[1.02] font-black"
                      : "bg-gradient-to-r from-amber-300 to-yellow-400 text-stone-950 border-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.45)] scale-[1.02]"
                    : theme === 'light'
                      ? "bg-white text-stone-900 border-stone-300 shadow-sm hover:border-stone-500 font-bold"
                      : "bg-stone-900/90 text-stone-300 border-white/10 hover:text-white hover:border-white/25"
                )}
              >
                <span>
                  {(language === 'hi' ? st.nameHi : st.nameEn).toUpperCase()}
                </span>
              </button>
            ))}
          </div>

          {/* Variant Color Swatches — shown below theme trigger when active style has color variants */}
          {(() => {
            const activeStyle = COMPASS_STYLES.find(s => s.id === selectedStyle);
            if (!activeStyle?.variants || activeStyle.variants.length === 0) return null;
            return (
              <div className="w-full max-w-xl flex items-center justify-center mb-1.5">
                <div className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-full border backdrop-blur-md shadow-lg",
                  theme === 'light'
                    ? "bg-white/85 border-stone-300"
                    : "bg-[#1e1e1e]/90 border-white/10"
                )}>
                  <span className={cn(
                    "text-[12px] font-black uppercase tracking-widest shrink-0",
                    theme === 'light' ? "text-stone-500" : "text-stone-300"
                  )}>
                    {language === 'hi' ? 'रंग' : 'COLOR'}
                  </span>
                  {activeStyle.variants.map((v) => {
                    const isActive = selectedVariant === v.id;
                    return (
                      <button
                        key={v.id}
                        onClick={() => handleSelectVariant(activeStyle.id, v.id)}
                        className={cn(
                          "w-6 h-6 rounded-full border-2 transition-all duration-200 flex items-center justify-center shrink-0 active:scale-90",
                          isActive
                            ? "border-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.6)] scale-110"
                            : theme === 'light'
                              ? "border-stone-400 hover:border-stone-600 hover:scale-105"
                              : "border-white/20 hover:border-white/50 hover:scale-105"
                        )}
                        style={{ backgroundColor: v.colorSwatch }}
                        title={language === 'hi' ? v.nameHi : v.nameEn}
                      >
                        {isActive && (
                          <Check className="w-3 h-3 text-stone-950 stroke-[3]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Satellite Earth Suite Container (NEW SatelliteCompassView) */}
          <div className={cn(alwaysVisible ? 'fixed bottom-6 left-1/2 transform -translate-x-1/2 z-60' : 'relative w-full') }>
          {selectedStyle === 'satellite_earth' ? (
            satelliteMode === 'telescope' ? (
              <div className="w-full flex flex-col items-center">
                <React.Suspense fallback={null}>
                  <TelescopeCameraCompass
                    heading={renderedHeading}
                    pitch={effectivePitch}
                    roll={effectiveRoll}
                    location={location}
                    language={language}
                    onClose={() => {
                      setSatelliteMode('satellite');
                      triggerHapticFeedback();
                    }}
                  />
                </React.Suspense>
              </div>
            ) : (
              <React.Suspense fallback={null}>
                <SatelliteCompassView
                  heading={renderedHeading}
                  pitch={effectivePitch}
                  roll={effectiveRoll}
                  location={location}
                  language={language}
                  theme={palette.isLight ? "light" : "dark"}
                  magneticField={magneticFlux ?? 66}
                  mode={satelliteMode}
                  onModeChange={handleSatelliteModeChange}
                  onOpenLevel={handleOpenLevel}
                  onOpenAR={handleOpenSatelliteAR}
                  onOpenMap={handleOpenSatelliteMap}
                />
              </React.Suspense>
            )
            ) : (
            /* Regular Dial for Other Styles */
            <CompassDialRenderer
              styleId={selectedStyle}
              language={language}
              displayHeading={renderedHeading}
              sunPos={sunPos}
              moonPos={moonPos}
              isQiblaMode={isQiblaMode}
              qiblaBearing={qiblaBearing}
              qiblaDistanceKm={qiblaDistanceKm}
              isFacingQibla={isFacingQibla}
              vastuGridEnabled={vastuGridEnabled}
              dialRef={dialRef}
              customAccentColor="#EF4444"
              declination={effectiveDeclination}
              useTrueNorth={useTrueNorth}
              targetBearing={targetHeading}
              variantId={selectedVariant}
              pitch={effectivePitch}
              roll={effectiveRoll}
              isLevel={isLevel}
              onSelectPada={handleSelectPada}
              onRecenter={handleRecenter}
              needleTracksNorth={needleTracksNorth}
              isFrozen={isHeadingLocked}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
            />
          )}
          </div>

          {/* 1-Tap Vastu Room Quick-Check Strip (Shown in Pro Mode or when Vastu panel is open) */}
          {vastuGridEnabled && (!isSimpleMode || showVastuPanel) && (() => {
            const deg = roundedHeading ?? 0;
            const zone16 = VASTU_ZONES_16[Math.floor((((deg % 360) + 360) % 360 + 11.25) / 22.5) % 16];
            const activeRoom = QUICK_VASTU_ROOMS.find(r => r.id === quickVastuRoom) || QUICK_VASTU_ROOMS[0];
            const isGood = activeRoom.good.includes(zone16);
            const isBad = activeRoom.bad.includes(zone16);

            return (
              <div className={cn(
                "w-full max-w-xl rounded-2xl border px-2.5 py-2 my-1 flex flex-col gap-1.5 shadow-2xs",
                palette.telemetryCardBg,
                palette.telemetryCardBorder
              )}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
                    {QUICK_VASTU_ROOMS.map(r => (
                      <button
                        key={r.id}
                        onClick={() => { setQuickVastuRoom(r.id); triggerHapticFeedback(ImpactStyle.Light); }}
                        className={cn(
                          "px-2 py-0.5 rounded-lg text-[10.5px] font-black uppercase tracking-wider whitespace-nowrap border transition-all",
                          quickVastuRoom === r.id
                            ? "bg-amber-500 text-stone-950 border-amber-400 shadow-2xs"
                            : (palette.isLight ? "bg-white/70 border-stone-300 text-stone-700" : "bg-white/5 border-white/10 text-stone-300")
                        )}
                      >
                        {language === 'hi' ? r.hi : r.en}
                      </button>
                    ))}
                  </div>
                  <span className={cn(
                    "px-2 py-0.5 rounded-lg text-[10.5px] font-black uppercase border shrink-0",
                    isGood
                      ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/40"
                      : isBad
                      ? "bg-rose-500/20 text-rose-400 border-rose-500/40"
                      : "bg-amber-500/20 text-amber-500 border-amber-500/40"
                  )}>
                    {zone16} • {isGood ? (language === 'hi' ? '✓ शुभ' : '✓ Good') : isBad ? (language === 'hi' ? '⚠ दोष' : '⚠ Dosha') : (language === 'hi' ? 'सामान्य' : 'Neutral')}
                  </span>
                </div>
              </div>
            );
          })()}

          {/* Critical Calibration Warning — Shown ONLY when magnetic interference or low accuracy is detected (Quick Calibrate pill above dial handles normal calibration) */}
          {(isMagneticInterference || (compassAccuracy !== null && compassAccuracy > 25)) && (
            <button
              onClick={() => {
                triggerHapticFeedback();
                setShowCalibrationModal(true);
              }}
              className="w-full max-w-xl flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl border text-xs sm:text-[13px] font-black uppercase tracking-wider transition-all active:scale-[0.98] my-1 bg-rose-600 text-white border-rose-400 shadow-[0_0_30px_rgba(244,63,94,0.6)] animate-pulse"
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-white shrink-0" />
                <span className="font-black text-white">
                  {language === 'hi' ? '⚠ चुंबकीय हस्तक्षेप — 8-आकार कैलिब्रेट करें' : '⚠ MAGNETIC INTERFERENCE — TAP TO CALIBRATE'}
                </span>
              </span>
              <span className="text-[11px] font-mono font-black text-rose-100">
                {magneticFlux ? `${magneticFlux} μT` : (language === 'hi' ? 'कैलिब्रेट' : 'CALIBRATE')}
              </span>
            </button>
          )}

          {/* Main Dashboard Card — theme-aware colors from palette */}
          <div className={cn(
            "w-full max-w-xl rounded-[28px] px-2.5 py-3 sm:px-4 sm:py-3.5 border flex flex-col gap-2.5 my-1.5",
            palette.telemetryCardBg,
            palette.telemetryCardBorder,
            palette.appText
          )}>
            
            {/* Top Quick Actions Row: 4 Primary Actions + More Tools + Simple/Pro Toggle */}
            <div className="w-full flex flex-col gap-1.5">
              <div className="w-full flex items-center justify-between gap-1.5">
                {/* Primary 4 Tools: Hold, Target, Saved, Share + More Tools */}
                <div className="flex items-center gap-1.5 py-0.5">
                  {/* 1. Lock / Freeze Heading */}
                  <button
                    onClick={() => {
                      const next = !isHeadingLocked;
                      setIsHeadingLocked(next);
                      triggerHapticFeedback(ImpactStyle.Medium);
                      toast.info(
                        next
                          ? (language === 'hi' ? `❄ रीडिंग लॉक: ${roundedHeading ?? 0}° पर स्थिर` : `❄ Frozen at ${roundedHeading ?? 0}°`)
                          : (language === 'hi' ? 'लाइव कंपास चालू' : 'Live Resumed')
                      );
                    }}
                    className={cn(
                      "w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center active:scale-95 transition-all duration-200 shrink-0",
                      isHeadingLocked
                        ? "bg-amber-500 text-stone-950 border-amber-400 shadow-[0_0_12px_#f59e0b]"
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText, palette.actionBtnHover)
                    )}
                    title={language === 'hi' ? 'रीडिंग होल्ड / लॉक करें' : 'Hold / Freeze Heading'}
                  >
                    {isHeadingLocked ? <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" /> : <Unlock className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4", palette.headerBtnIcon)} />}
                  </button>

                  {/* 2. Target Course */}
                  <button
                    onClick={() => {
                      if (targetHeading !== null) {
                        setTargetHeading(null);
                        toast.info(language === 'hi' ? 'लक्ष्य हटाया गया' : 'Target Cleared');
                      } else {
                        const tgt = Math.round(renderedHeading);
                        setTargetHeading(tgt);
                        toast.success(language === 'hi' ? `लक्ष्य ${tgt}° पर सेट` : `Target ${tgt}° Locked`);
                      }
                      triggerHapticFeedback(ImpactStyle.Medium);
                    }}
                    className={cn(
                      "w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center active:scale-95 transition-all duration-200 shrink-0",
                      targetHeading !== null
                        ? "bg-amber-500 text-stone-950 border-amber-400 shadow-[0_0_12px_#f59e0b]"
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText, palette.actionBtnHover)
                    )}
                    title={language === 'hi' ? 'लक्ष्य (Target Course)' : 'Set Target Course'}
                  >
                    <Target className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4", targetHeading === null && palette.headerBtnIcon)} />
                  </button>

                  {/* 3. Saved Bearings */}
                  <button
                    onClick={() => {
                      setShowSavedBearingsModal(true);
                      triggerHapticFeedback(ImpactStyle.Light);
                    }}
                    className={cn(
                      "relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center active:scale-95 transition-all duration-200 shrink-0",
                      savedBearings.length > 0
                        ? (palette.isLight ? "bg-amber-100 border-amber-400 text-amber-950" : "bg-amber-500/20 border-amber-500/40 text-amber-300")
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText, palette.actionBtnHover)
                    )}
                    title={language === 'hi' ? 'सहेजें (Saved Bearings)' : 'Saved Bearings & Landmarks'}
                  >
                    <Bookmark className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4", savedBearings.length === 0 && palette.headerBtnIcon)} />
                    {savedBearings.length > 0 && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-500 text-stone-950 text-[8.5px] font-black flex items-center justify-center shadow">
                        {savedBearings.length}
                      </span>
                    )}
                  </button>

                  {/* 4. WhatsApp / Direct Share */}
                  <button
                    onClick={handleWhatsAppShareDirection}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center active:scale-95 transition-all duration-200 bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500 shadow-sm shrink-0"
                    title={language === 'hi' ? 'दिशा व वास्तु शेयर करें' : 'Share Direction & Vastu'}
                  >
                    <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                  </button>

                  {/* 5. + Tools Toggle (Torch, Awake, Sound, Qibla) */}
                  <button
                    onClick={() => {
                      setShowMoreTools(prev => !prev);
                      triggerHapticFeedback(ImpactStyle.Light);
                    }}
                    className={cn(
                      "h-8 sm:h-9 px-2 rounded-xl border flex items-center gap-1 active:scale-95 transition-all duration-200 shrink-0 text-[10.5px] font-black uppercase tracking-wider",
                      showMoreTools || isFlashlightOn || isQiblaMode
                        ? (palette.isLight ? "bg-amber-100 border-amber-400 text-amber-950" : "bg-amber-500/20 border-amber-500/40 text-amber-300")
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText, palette.actionBtnHover)
                    )}
                    title={language === 'hi' ? 'अन्य टूल्स (टॉर्च, ध्वनि, किबला)' : 'More Tools (Torch, Awake, Sound, Qibla)'}
                  >
                    <MoreHorizontal className="w-3.5 h-3.5 shrink-0" />
                    <span>{language === 'hi' ? 'टूल्स' : 'Tools'}</span>
                  </button>
                </div>

                {/* Simple vs Pro Mode Toggle */}
                <div className="flex items-center shrink-0">
                  <button
                    onClick={() => {
                      const next = !isSimpleMode;
                      setIsSimpleMode(next);
                      try { localStorage.setItem('com.spiritual.compass.simple_mode', next.toString()); } catch {}
                      triggerHapticFeedback(ImpactStyle.Light);
                      toast.info(next ? (language === 'hi' ? '🌿 सरल दृश्य सक्रिय' : 'Simple View Active') : (language === 'hi' ? '🔬 विशेषज्ञ (Pro) दृश्य सक्रिय' : 'Expert Pro View Active'));
                    }}
                    className={cn(
                      "h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border flex items-center gap-1 active:scale-95 transition-all duration-200 text-[11px] font-black uppercase tracking-wider",
                      isSimpleMode
                        ? "bg-emerald-600 text-white border-emerald-400 shadow-sm"
                        : "bg-amber-500 text-stone-950 border-amber-400 shadow-sm"
                    )}
                    title={isSimpleMode ? (language === 'hi' ? 'विशेषज्ञ दृश्य पर स्विच करें' : 'Switch to Pro View') : (language === 'hi' ? 'सरल दृश्य पर स्विच करें' : 'Switch to Simple View')}
                  >
                    <span>{isSimpleMode ? (language === 'hi' ? 'सरल' : 'Simple') : (language === 'hi' ? 'प्रो' : 'Pro')}</span>
                  </button>
                </div>
              </div>

              {/* Expandable Secondary Utility Tools Tray */}
              {showMoreTools && (
                <div className={cn(
                  "w-full flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-2xl border animate-in fade-in",
                  palette.isLight ? "bg-[#FAF3E8]/90 border-[#C9A67E]/60" : "bg-black/30 border-white/10"
                )}>
                  {/* Flashlight Torch */}
                  <button
                    onClick={toggleFlashlight}
                    className={cn(
                      "flex-1 py-1.5 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-[10.5px] font-black uppercase active:scale-95 transition-all",
                      isFlashlightOn
                        ? "bg-emerald-500 text-white border-emerald-400"
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText)
                    )}
                  >
                    <FlashlightIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{language === 'hi' ? 'टॉर्च' : 'Torch'}</span>
                  </button>

                  {/* Always On / Keep Screen Awake */}
                  <button
                    onClick={() => {
                      const next = !keepAwake;
                      setKeepAwake(next);
                      try { localStorage.setItem('com.spiritual.compass.app_keep_awake', next.toString()); } catch {}
                      triggerHapticFeedback(ImpactStyle.Light);
                      toast.info(next ? (language === 'hi' ? 'स्क्रीन हमेशा चालू' : 'Screen Always On') : (language === 'hi' ? 'सामान्य टाइमआउट' : 'Normal Screen Timeout'));
                    }}
                    className={cn(
                      "flex-1 py-1.5 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-[10.5px] font-black uppercase active:scale-95 transition-all",
                      keepAwake
                        ? "bg-amber-500 text-stone-950 border-amber-400"
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText)
                    )}
                  >
                    <SunMedium className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{language === 'hi' ? 'जाग्रत' : 'Awake'}</span>
                  </button>

                  {/* Sound Effects */}
                  <button
                    onClick={() => {
                      const next = !soundEnabled;
                      soundEnabledRef.current = next;
                      setSoundEnabled(next);
                      try { localStorage.setItem('com.spiritual.compass.app_sound', next.toString()); } catch {}
                      triggerHapticFeedback(ImpactStyle.Light);
                      if (next) playBellSound('bell', true);
                    }}
                    className={cn(
                      "flex-1 py-1.5 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-[10.5px] font-black uppercase active:scale-95 transition-all",
                      soundEnabled
                        ? "bg-amber-500 text-stone-950 border-amber-400"
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText)
                    )}
                  >
                    {soundEnabled ? <Volume2 className="w-3.5 h-3.5 shrink-0" /> : <VolumeX className="w-3.5 h-3.5 shrink-0" />}
                    <span className="truncate">{language === 'hi' ? 'ध्वनि' : 'Sound'}</span>
                  </button>

                  {/* Qibla Mode */}
                  <button
                    onClick={() => {
                      setIsQiblaMode(!isQiblaMode);
                      triggerHapticFeedback(ImpactStyle.Light);
                      toast.info(isQiblaMode ? (language === 'hi' ? 'किबला बंद' : 'Qibla Off') : (language === 'hi' ? `किबला ${qiblaBearing}°` : `Qibla ${qiblaBearing}°`));
                    }}
                    className={cn(
                      "flex-1 py-1.5 px-2 rounded-xl border flex items-center justify-center gap-1.5 text-[10.5px] font-black uppercase active:scale-95 transition-all",
                      isQiblaMode
                        ? "bg-emerald-500 text-white border-emerald-400"
                        : cn(palette.actionBtnBg, palette.actionBtnBorder, palette.actionBtnText)
                    )}
                  >
                    <Navigation className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{language === 'hi' ? 'किबला' : 'Qibla'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Lucky Direction Pill + 1-Tap Solar Verification (Pro Mode or Vastu Panel) */}
            {(!isSimpleMode || showVastuPanel) && (
              <div className="w-full flex items-center gap-1.5 my-0.5">
              <button
                onClick={() => {
                  triggerHapticFeedback(ImpactStyle.Light);
                  setShowLuckyDirectionModal(true);
                }}
                className={cn(
                  "flex-1 min-w-0 px-3 py-1.5 rounded-xl border flex items-center justify-between text-xs font-bold transition-all shadow-2xs",
                  luckyDirection
                    ? "bg-amber-500/15 border-amber-500/50 text-amber-900 dark:text-amber-200"
                    : palette.isLight ? "bg-[#FAF3E8] border-[#C9A67E]/70 text-[#5C3818]" : "bg-white/5 border-white/10 text-stone-300"
                )}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span className="truncate">
                    {luckyDirection 
                      ? (language === 'hi' ? `शुभ दिशा: ${luckyDirection.label} [${luckyDirection.rashi}]` : `Lucky: ${luckyDirection.label}`)
                      : (language === 'hi' ? '✨ राशि अनुसार शुभ दिशा' : '✨ Find Lucky Direction')}
                  </span>
                </span>
                <span className="text-[11px] font-black uppercase text-amber-600 dark:text-amber-400 shrink-0 ml-1">
                  {luckyDirection ? (language === 'hi' ? 'बदलें' : 'EDIT') : (language === 'hi' ? 'देखें' : 'FIND')}
                </span>
              </button>

              <button
                onClick={() => {
                  triggerHapticFeedback(ImpactStyle.Light);
                  setShowSolarVerifyModal(true);
                }}
                className={cn(
                  "px-2.5 py-1.5 rounded-xl border flex items-center gap-1 text-[11px] font-black uppercase tracking-wider shrink-0 transition-all active:scale-95 shadow-2xs",
                  sunPos !== null
                    ? (palette.isLight ? "bg-amber-100 border-amber-400 text-amber-950" : "bg-amber-500/20 border-amber-500/40 text-amber-300")
                    : (palette.isLight ? "bg-stone-100 border-stone-300 text-stone-600" : "bg-white/5 border-white/10 text-stone-400")
                )}
                title={language === 'hi' ? 'सूर्य द्वारा कंपास शुद्धता जांचें' : 'Verify Compass with Sun'}
              >
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span>{language === 'hi' ? 'सूर्य जांच' : 'Sun Check'}</span>
              </button>
            </div>
            )}

            {/* Center Heading Readout */}
            {selectedStyle === 'vedic_mandala' ? (
              (() => {
                return (
                  <div 
                    onClick={() => {
                      triggerHapticFeedback(ImpactStyle.Light);
                      setSelectedPadaModal(currentPada);
                    }}
                    className={cn(
                      "w-full p-3 sm:p-3.5 rounded-2xl border flex flex-col gap-2.5 shadow-[0_6px_24px_rgba(0,0,0,0.7)] my-1 transition-all duration-300 cursor-pointer hover:scale-[1.01] active:scale-[0.99]",
                      theme === 'light'
                        ? "bg-gradient-to-br from-amber-50/95 via-orange-50/80 to-amber-100/70 border-amber-300 text-stone-900"
                        : "bg-gradient-to-br from-[#1C1408] via-[#140E05] to-[#0A0702] border-amber-500/50 text-white"
                    )}
                  >
                    {/* Top Row: Pada Code, Deity Name, Degree Span, and Auspicious Badge */}
                    <div className="flex items-center justify-between gap-1.5 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={cn(
                          "px-2.5 py-1 rounded-xl font-mono font-black text-xs sm:text-sm border flex items-center gap-1.5 shadow-sm",
                          currentPada.isAuspicious
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-[0_0_8px_rgba(16,185,129,0.3)]"
                            : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        )}>
                          <span>{currentPada.code}</span>
                          <span className="opacity-40">•</span>
                          <span>{language === 'hi' ? currentPada.nameHi : `${currentPada.nameHi} (${currentPada.nameEn})`}</span>
                        </span>
                        <span className={cn(
                          "text-xs font-mono font-bold px-2 py-0.5 rounded-lg border",
                          theme === 'light' ? "bg-amber-100/80 border-amber-200 text-stone-700" : "bg-white/5 border-white/10 text-stone-300"
                        )}>
                          {currentPada.startDeg.toFixed(1)}° - {currentPada.endDeg.toFixed(1)}°
                        </span>
                      </div>

                      {/* Auspicious Gate Status Badge */}
                      <span className={cn(
                        "px-2.5 py-1 rounded-full text-[12px] sm:text-[11px] font-black tracking-wide border flex items-center gap-1",
                        currentPada.isAuspicious
                          ? "bg-emerald-500/25 text-emerald-300 border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.4)]"
                          : "bg-rose-950/60 text-rose-300 border-rose-500/30"
                      )}>
                        {currentPada.isAuspicious ? (
                          <>
                            <span className="text-amber-400 text-xs">★</span>
                            <span>{language === 'hi' ? 'श्रेष्ठ मुख्य द्वार' : 'AUSPICIOUS ENTRANCE'}</span>
                          </>
                        ) : (
                          <span>{language === 'hi' ? 'सामान्य / वर्जित द्वार' : 'NON-GATE ZONE'}</span>
                        )}
                      </span>
                    </div>

                    {/* Vedic Shastra Result & Recommended Usage */}
                    <div className={cn(
                      "p-2.5 rounded-xl text-xs sm:text-[13px] flex flex-col gap-1.5 border",
                      theme === 'light' ? "bg-white/85 border-amber-200" : "bg-black/40 border-amber-500/20"
                    )}>
                      <div className="flex items-start gap-1.5">
                        <span className="font-bold text-amber-500 shrink-0 text-xs sm:text-[13px]">
                          {language === 'hi' ? 'फल:' : 'Vedic Effect:'}
                        </span>
                        <span className={cn(
                          "leading-relaxed font-medium text-xs sm:text-[13px]",
                          currentPada.isAuspicious
                            ? (theme === 'light' ? "text-emerald-800 font-semibold" : "text-emerald-300 font-semibold")
                            : (theme === 'light' ? "text-stone-700" : "text-stone-300")
                        )}>
                          {language === 'hi' ? currentPada.resultHi : currentPada.resultEn}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold shrink-0 text-xs">
                          {language === 'hi' ? currentPada.elementNameHi : `${currentPada.element} Element`}
                        </span>
                        <span className="text-xs text-amber-400 font-bold flex items-center gap-1 opacity-90">
                          <span>{language === 'hi' ? 'विवरण देखें' : 'Tap for details'}</span>
                          <Sparkles className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              (() => {
                // Direction name (localized)
                const dirName = language === 'hi'
                  ? vastuInfo.name
                  : (
                      vastuInfo.code === 'N' ? 'NORTH' :
                      vastuInfo.code === 'NE' ? 'NORTH-EAST' :
                      vastuInfo.code === 'E' ? 'EAST' :
                      vastuInfo.code === 'SE' ? 'SOUTH-EAST' :
                      vastuInfo.code === 'S' ? 'SOUTH' :
                      vastuInfo.code === 'SW' ? 'SOUTH-WEST' :
                      vastuInfo.code === 'W' ? 'WEST' :
                      vastuInfo.code === 'NW' ? 'NORTH-WEST' :
                      vastuInfo.name.toUpperCase()
                    );

                return (
                  <div className={cn("w-full px-4 py-3 rounded-2xl border flex flex-col gap-2 shadow-md my-0.5", palette.telemetryCardBg, palette.telemetryCardBorder)}>
                    {/* Line 1: Angle + Direction Name on Left, Back-Azimuth + Vastu Element Badge on Right */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className={cn("text-3xl sm:text-4xl font-black font-serif leading-none animate-heading-glow shrink-0", palette.headingText)}>
                          {showBackAzimuth ? ((roundedHeading ?? 0) + 180) % 360 : (roundedHeading ?? 0)}°
                        </span>
                        <span className={cn("text-base sm:text-lg font-black font-serif leading-none tracking-wide whitespace-nowrap truncate", palette.dirText)}>
                          {dirName} ({vastuInfo.code})
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* 1-Tap Back-Azimuth (180° Reverse Bearing) Toggle */}
                        <button
                          type="button"
                          onClick={() => {
                            setShowBackAzimuth(prev => !prev);
                            triggerHapticFeedback(ImpactStyle.Light);
                          }}
                          className={cn(
                            "px-2 py-1 rounded-full border text-[10.5px] font-mono font-black transition-all active:scale-95",
                            showBackAzimuth
                              ? "bg-amber-500 text-stone-950 border-amber-400 shadow-xs"
                              : (palette.isLight ? "bg-white/80 border-stone-300 text-stone-700" : "bg-white/5 border-white/15 text-stone-300")
                          )}
                          title={language === 'hi' ? '180° विपरीत दिशा (Back-Azimuth)' : 'Toggle 180° Back-Azimuth'}
                        >
                          ⇄ {((roundedHeading ?? 0) + 180) % 360}°
                        </button>

                        {/* Element Badge */}
                        <span className={cn(
                          "text-[11.5px] sm:text-[13px] font-bold px-3 py-1.5 rounded-full border flex items-center gap-1.5 shrink-0 leading-none shadow-sm",
                          palette.elementBadge
                        )}>
                          <span>{vastuInfo.element === 'Fire' ? '🔥' : vastuInfo.element === 'Water' ? '💧' : vastuInfo.element === 'Air' ? '💨' : vastuInfo.element === 'Earth' ? '🌍' : '✨'}</span>
                          <span>{language === 'hi' ? vastuInfo.element : vastuInfo.element}</span>
                        </span>
                      </div>
                    </div>

                    {/* Line 2: Sea Level (no icon) + μ Declination on Left (Shown in Pro Mode) */}
                    {!isSimpleMode && (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Sea Level / Altitude */}
                          <div
                            className={cn(
                              "h-[27px] sm:h-7 inline-flex items-center gap-1.5 px-2.5 sm:px-3 rounded-full border backdrop-blur-sm leading-none shrink-0",
                              palette.isLight
                                ? "bg-stone-900/10 border-stone-300 text-stone-900"
                                : "bg-white/5 border-white/12 text-stone-100"
                            )}
                          >
                            <span className={cn("text-[12px] uppercase font-bold tracking-wider leading-none", palette.isLight ? "text-stone-700" : "text-stone-300")}>
                              {language === 'hi' ? 'समुद्र तल' : 'ALT'}
                            </span>
                            <span className="text-xs sm:text-[13px] font-mono font-black leading-none inline-flex items-center">
                              {location?.altitude
                                ? Math.round(location.altitude * 3.28084)
                                : '—'}{' '}
                              <span className={cn("text-[11px] font-bold uppercase leading-none ml-0.5", palette.isLight ? "text-amber-800" : "text-amber-400")}>FT</span>
                            </span>
                          </div>

                          {/* μT Magnetic Field Strength Badge (Always Visible, matching competitor 45μT) */}
                          <div className={cn(
                            "h-[27px] sm:h-7 inline-flex items-center gap-1 px-2.5 sm:px-3 rounded-full border backdrop-blur-sm leading-none shrink-0 text-xs font-mono font-black",
                            isMagneticInterference
                              ? (palette.isLight ? "bg-rose-100 border-rose-400 text-rose-800" : "bg-rose-500/15 border-rose-400/40 text-rose-300")
                              : (palette.isLight ? "bg-violet-100 border-violet-400/60 text-violet-900" : "bg-violet-500/10 border-violet-400/30 text-violet-300")
                          )}>
                            <span className="leading-none inline-flex items-center font-black">{magneticFlux ?? 46}</span>
                            <span className="text-[11px] font-bold opacity-90 leading-none inline-flex items-center">μT</span>
                            {isMagneticInterference && <span className="text-[11px] font-black leading-none ml-0.5 text-rose-500">⚠</span>}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )}

            {/* Target Bearing & Course Deviation Indicator (CDI) HUD */}
            {targetHeading !== null && (
              <div className={cn(
                "w-full p-2.5 rounded-2xl border flex flex-col gap-2 transition-all duration-300 my-1 shadow-md",
                isOnCourse
                  ? "bg-emerald-950/80 border-emerald-500/70 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.35)]"
                  : "bg-amber-950/70 border-amber-500/60 text-amber-200 shadow-[0_0_15px_rgba(245,158,11,0.25)]"
              )}>
                <div className="w-full flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={cn(
                      "w-8 h-8 rounded-xl flex items-center justify-center border shrink-0",
                      isOnCourse
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 animate-pulse"
                        : "bg-amber-500/20 border-amber-400 text-amber-300"
                    )}>
                      <Target className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[12px] font-black uppercase tracking-wider text-stone-300">
                          {language === 'hi' ? 'लक्ष्य कोर्स:' : 'Target Course:'}
                        </span>
                        <span className="text-xs font-mono font-black text-amber-300">
                          {Math.round(targetHeading)}°
                        </span>
                      </div>
                      <div className="text-xs font-black tracking-tight mt-0.5">
                        {isOnCourse ? (
                          <span className="text-emerald-400 font-black flex items-center gap-1">
                            ✓ {language === 'hi' ? 'कोर्स पर हैं (0° विचलन)' : 'ON COURSE (0° DEVIATION)'}
                          </span>
                        ) : courseDeviation > 0 ? (
                          <span className="text-amber-300 font-bold">
                            ↶ {language === 'hi' ? `बाएं घूमें ${Math.abs(Math.round(courseDeviation))}°` : `TURN LEFT ${Math.abs(Math.round(courseDeviation))}°`}
                          </span>
                        ) : (
                          <span className="text-amber-300 font-bold">
                            {language === 'hi' ? `दाएं घूमें ${Math.abs(Math.round(courseDeviation))}° ↷` : `TURN RIGHT ${Math.abs(Math.round(courseDeviation))}° ↷`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setTargetHeading(null);
                      triggerHapticFeedback();
                      toast.info(language === 'hi' ? 'लक्ष्य हटाया गया' : 'Target Cleared');
                    }}
                    className="p-1.5 rounded-xl hover:bg-white/10 text-stone-300 hover:text-white transition-colors border border-white/10"
                    title={language === 'hi' ? 'लक्ष्य हटाएं' : 'Clear Target'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Avionics Course Deviation Bar */}
                <div className="w-full flex items-center gap-1.5 px-1 pt-1 border-t border-white/10">
                  <span className="text-[12px] font-mono text-stone-300 shrink-0">L 30°</span>
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden flex justify-end">
                    {courseDeviation > 1 && (
                      <div 
                        className="h-full bg-amber-400 rounded-full transition-all" 
                        style={{ width: `${Math.min(100, (Math.abs(courseDeviation) / 30) * 100)}%` }} 
                      />
                    )}
                  </div>
                  <div className={cn(
                    "w-2.5 h-2.5 rounded-full border shrink-0 transition-all",
                    isOnCourse 
                      ? "bg-emerald-400 border-white shadow-[0_0_8px_#10b981] scale-125" 
                      : "bg-white/30 border-white/50"
                  )} />
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    {courseDeviation < -1 && (
                      <div 
                        className="h-full bg-amber-400 rounded-full transition-all" 
                        style={{ width: `${Math.min(100, (Math.abs(courseDeviation) / 30) * 100)}%` }} 
                      />
                    )}
                  </div>
                  <span className="text-[12px] font-mono text-stone-300 shrink-0">30° R</span>
                </div>
              </div>
            )}

            {/* Compact Environment & GPS Summary Bar (Expands on tap) */}
            <div className={cn("w-full flex flex-col gap-2 text-sm pt-2 border-t", palette.pillBorder)}>
              <div className="w-full flex items-center justify-between gap-2 min-w-0">
                <button
                  onClick={() => {
                    setShowTelemetryDetails(prev => !prev);
                    triggerHapticFeedback(ImpactStyle.Light);
                  }}
                  className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left hover:opacity-85 transition-opacity"
                  title={language === 'hi' ? 'स्थान, मौसम व सूर्य विवरण देखें' : 'Expand GPS, Solar & Weather details'}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Globe className={cn("w-3.5 h-3.5 shrink-0", palette.headerBtnIcon)} />
                    {location?.city ? (
                      <span className={cn("text-[11.5px] sm:text-xs font-black uppercase tracking-wider truncate", palette.gpsCityText)}>
                        {`${language === 'hi' ? location.city : (location.cityEn || location.city)}${location.state ? `, ${language === 'hi' ? location.state : (location.stateEn || location.state)}` : ''}`}
                      </span>
                    ) : locationLoading ? (
                      <span className="inline-block w-24 h-3 rounded-full bg-current/15 animate-pulse" aria-label="Locating" />
                    ) : (
                      <span className={cn("text-[11.5px] sm:text-xs font-black uppercase tracking-wider truncate opacity-75", palette.gpsCityText)}>
                        {language === 'hi' ? 'ऑफ़लाइन स्थान' : 'Offline Location'}
                      </span>
                    )}
                    <span className={cn(
                      "text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md border flex items-center gap-1 shrink-0 leading-none",
                      isLocationLive
                        ? (palette.isLight ? "bg-emerald-100 text-emerald-900 border-emerald-300" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40")
                        : (palette.isLight ? "bg-amber-100 text-amber-900 border-amber-300" : "bg-amber-500/15 text-amber-300 border-amber-500/30")
                    )}>
                      <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", isLocationLive ? "bg-emerald-400" : "bg-amber-400")} />
                      <span>{isLocationLive ? (language === 'hi' ? 'लाइव' : 'LIVE') : (language === 'hi' ? 'ऑफ़लाइन' : 'OFFLINE')}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {weather ? (
                      <span className={cn("text-[11.5px] font-mono font-black flex items-center gap-1", palette.isLight ? "text-stone-800" : "text-stone-200")}>
                        <span>{weather.conditionIcon === 'sun' ? '☀️' : weather.conditionIcon === 'cloud-sun' ? '🌤️' : weather.conditionIcon === 'cloud' ? '☁️' : weather.conditionIcon === 'rain' ? '🌧️' : '⛈️'}</span>
                        <span>{tempUnit === 'f' ? weather.tempF : weather.tempC}°{tempUnit === 'f' ? 'F' : 'C'}</span>
                      </span>
                    ) : locationLoading ? (
                      <span className="inline-block w-10 h-3 rounded-full bg-current/15 animate-pulse" aria-label="Loading weather" />
                    ) : null}
                    {showTelemetryDetails ? (
                      <ChevronUp className="w-4 h-4 opacity-70 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 opacity-70 shrink-0" />
                    )}
                  </div>
                </button>
              </div>

              {/* Expanded Telemetry Drawer: DMS Coordinates, Accuracy/COG/Speed, Solar Times & Weather */}
              {showTelemetryDetails && (
                <div className="w-full flex flex-col gap-2 pt-1 animate-in fade-in">
                  {/* Dedicated Full-Width DMS Coordinates with 1-Tap Copy */}
                  <button
                    onClick={copyCoordinates}
                    className={cn(
                      "w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border font-mono font-bold hover:opacity-85 transition-all text-left shadow-2xs",
                      palette.isLight ? "bg-[#FAF3E8]/80 border-[#C9A67E]/50 text-[#3E2718]" : "bg-white/5 border-white/10 text-stone-200"
                    )}
                    title={language === 'hi' ? 'निर्देशांक कॉपी करें' : 'Tap to copy coordinates'}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 shrink-0">
                        GPS
                      </span>
                      <span className="text-[11.5px] sm:text-xs font-mono font-black tracking-tight whitespace-nowrap">
                        {location
                          ? `N ${toDMS(location.latitude)}   E ${toDMS(location.longitude)}`
                          : locationLoading
                            ? (language === 'hi' ? 'खोज रहे हैं…' : 'Locating…')
                            : locationError === 'ip'
                              ? 'IP LOC'
                              : (language === 'hi' ? 'अनुपलब्ध' : 'N/A')}
                      </span>
                    </div>
                    <Copy className="w-3.5 h-3.5 opacity-60 shrink-0 ml-2" />
                  </button>

                  {/* GPS Accuracy on Left + COG & Speed readout on Right */}
                  <div className="w-full flex items-center justify-between gap-1.5 min-w-0">
                    {location?.accuracy != null ? (
                      <span className={cn(
                        "text-[10.5px] sm:text-[11px] font-mono font-black px-1.5 py-0.5 rounded-lg border shrink-0 leading-none shadow-xs",
                        location.accuracy <= 25
                          ? (palette.isLight ? "bg-emerald-100 text-emerald-900 border-emerald-300 font-bold" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40")
                          : (palette.isLight ? "bg-amber-100 text-amber-900 border-amber-300 font-bold" : "bg-amber-500/20 text-amber-300 border-amber-500/40")
                      )}>
                        ±{Math.round(location.accuracy)}m
                      </span>
                    ) : <div />}

                    <div className="flex items-center gap-1.5 shrink-0">
                      {location?.gpsHeading != null && (
                        <button
                          onClick={() => {
                            const cog = Math.round(((location.gpsHeading! % 360) + 360) % 360) % 360;
                            setTargetHeading(cog);
                            triggerHapticFeedback(ImpactStyle.Light);
                            toast.success(
                              language === 'hi'
                                ? `जीपीएस कोर्स ${cog}° लक्ष्य के रूप में सेट किया गया`
                                : `GPS Course (${cog}°) locked as target bearing`
                            );
                          }}
                          title={language === 'hi' ? 'जीपीएस गति की दिशा (टैप कर लक्ष्य लॉक करें)' : 'GPS Course-Over-Ground (Tap to lock as target course)'}
                          className={cn(
                            "text-[12px] sm:text-[11px] font-black uppercase tracking-wider flex items-center gap-1 px-2 py-1 rounded-xl border shadow-sm active:scale-95 transition-all leading-none",
                            palette.isLight
                              ? "bg-sky-100 text-sky-950 border-sky-300 font-bold"
                              : "bg-sky-950/60 text-sky-300 border-sky-500/40"
                          )}
                        >
                          <Navigation className="w-3 h-3 shrink-0" />
                          <span>COG {Math.round(((location.gpsHeading % 360) + 360) % 360) % 360}°</span>
                        </button>
                      )}

                      <button
                        onClick={() => { toggleLiveTracking(); triggerHapticFeedback(ImpactStyle.Light); }}
                        title={liveTracking
                          ? (language === 'hi' ? 'लाइव ट्रैकिंग चालू — बंद करने के लिए टैप करें' : 'Live tracking ON — tap to stop')
                          : (language === 'hi' ? 'लाइव ट्रैकिंग बंद — चालू करने के लिए टैप करें' : 'Live tracking OFF — tap to start')}
                        className={cn(
                          "px-2 sm:px-2.5 py-1 rounded-xl border text-xs sm:text-[12.5px] font-black flex items-center gap-1.5 shrink-0 active:scale-95 transition-all whitespace-nowrap leading-none",
                          liveTracking
                            ? (palette.isLight ? "bg-emerald-600 text-white border-emerald-700 shadow-md" : "bg-emerald-500 text-stone-950 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]")
                            : (palette.isLight ? "bg-emerald-100 border-emerald-300 text-emerald-950 hover:bg-emerald-200" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20")
                        )}
                      >
                        <Gauge className="w-3.5 h-3.5" />
                        <span className="font-mono">
                          {liveTracking
                            ? (location?.speed != null ? Math.round(location.speed * (speedUnit === 'mph' ? 2.23694 : 3.6)) : 0)
                            : '—'}{' '}
                          <span className="text-[11px] font-bold uppercase tracking-wider">{speedUnit === 'mph' ? 'mph' : 'km/h'}</span>
                        </span>
                        <span className={cn(
                          "text-[12px] font-black uppercase tracking-wider px-1 py-0.2 rounded border",
                          liveTracking
                            ? (palette.isLight ? "bg-white/30 text-white border-white/50" : "bg-stone-950/20 text-stone-950 border-stone-950/30")
                            : (palette.isLight ? "bg-amber-100 text-amber-950 border-amber-400 font-bold" : "bg-amber-500/20 text-amber-300 border-amber-500/40")
                        )}>
                          {liveTracking ? (language === 'hi' ? 'लाइव' : 'LIVE') : (language === 'hi' ? 'चालू' : 'TAP')}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Solar Cycle Times */}
                  <div className={cn("w-full flex items-center justify-between text-[11px] sm:text-xs font-bold px-1 sm:px-2 pt-2 border-t font-mono gap-1.5", palette.pillBorder, palette.pillLabelText)}>
                    <div className={cn("flex items-center gap-1 shrink-0 -ml-0.5", palette.isLight ? "text-amber-900 font-bold" : palette.headerBtnIcon)}>
                      <Sunrise className="w-3.5 h-3.5 shrink-0" />
                      <span className="whitespace-nowrap">{t.rise}: {formatTime(times.sunrise, '06:21 AM')}</span>
                    </div>

                    {sunCountdown && (
                      <div className={cn("flex items-center gap-1 text-[11px] sm:text-[12px] font-black uppercase tracking-tight shrink-0", palette.isLight ? "text-stone-800" : palette.pillUnitText)}>
                        <Clock className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[85px] sm:max-w-none">{sunCountdown.label}</span>
                        <span className="font-mono whitespace-nowrap">{sunCountdown.ms > 0 ? `${Math.floor(sunCountdown.ms / 3600000)}h ${Math.round((sunCountdown.ms % 3600000) / 60000)}m` : '—'}</span>
                      </div>
                    )}

                    <div className={cn("flex items-center gap-1 shrink-0 justify-end pr-0.5", palette.isLight ? "text-amber-900 font-bold" : palette.headerBtnIcon)}>
                      <Sunset className="w-3.5 h-3.5 shrink-0" />
                      <span className="whitespace-nowrap">{t.set}: {formatTime(times.sunset, '—')}</span>
                    </div>
                  </div>

                  {/* Weather Telemetry Row */}
                  <button
                    onClick={() => { setShowWeatherModal(true); triggerHapticFeedback(); }}
                    className={cn(
                      "w-full flex items-center justify-between text-[11px] sm:text-xs font-bold pt-2 border-t rounded-lg transition-colors gap-2",
                      palette.pillBorder, palette.pillText, palette.actionBtnHover
                    )}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 text-left">
                      <span className="text-sm sm:text-base leading-none shrink-0">
                        {weather ? (weather.conditionIcon === 'sun' ? '☀️' : weather.conditionIcon === 'cloud-sun' ? '🌤️' : weather.conditionIcon === 'cloud' ? '☁️' : weather.conditionIcon === 'rain' ? '🌧️' : '⛈️') : '—'}
                      </span>
                      <span className={cn("font-mono font-black text-xs sm:text-[13px] shrink-0", palette.isLight ? "text-stone-900" : "text-stone-100")}>
                        {weather ? `${tempUnit === 'f' ? weather.tempF : weather.tempC}°${tempUnit === 'f' ? 'F' : 'C'}` : '—'}
                      </span>
                      <span className={cn("text-[12px] shrink-0", palette.isLight ? "text-stone-300 font-bold" : "opacity-40")}>•</span>
                      <span className={cn("text-[11.5px] sm:text-xs font-bold truncate", palette.isLight ? "text-stone-800" : "text-stone-200")}>
                        {weather ? weather.condition : (language === 'hi' ? 'मौसम उपलब्ध नहीं' : 'Weather Unavailable')}
                      </span>
                    </div>

                    <div className={cn("flex items-center gap-2.5 sm:gap-3 font-mono text-[11px] sm:text-xs font-bold shrink-0 justify-end", palette.isLight ? "text-stone-800" : palette.pillLabelText)}>
                      <span className="flex items-center gap-1 whitespace-nowrap">
                        <Droplets className={cn("w-3.5 h-3.5 shrink-0", palette.isLight ? "text-sky-700" : palette.headerBtnIcon)} />
                        <span>{weather ? `${weather.humidity}%` : '—'}</span>
                        <span className={cn("text-[11px] font-sans font-semibold uppercase tracking-wider", palette.isLight ? "text-stone-500" : "text-stone-300")}>
                          {language === 'hi' ? 'नमी' : 'HUM'}
                        </span>
                      </span>

                      <span className="flex items-center gap-1 whitespace-nowrap">
                        <Wind className={cn("w-3.5 h-3.5 shrink-0", palette.isLight ? "text-teal-700" : palette.headerBtnIcon)} />
                        <span>{weather ? `${weather.windSpeedKmh} km/h` : '—'}</span>
                      </span>

                      <ChevronRight className={cn("w-3.5 h-3.5 shrink-0 opacity-80", palette.isLight ? "text-stone-700" : "text-stone-300")} />
                    </div>
                  </button>
                </div>
              )}
            </div>

          </div>

          {/* Daily Muhurat & Choghadiya Live Card */}
          <DailyMuhuratCard 
            language={language === 'hi' ? 'hi' : 'en'} 
            theme={palette.isLight ? 'light' : 'dark'}
            sunriseHour={times.sunrise ? times.sunrise.getHours() + times.sunrise.getMinutes() / 60 : undefined}
            sunsetHour={times.sunset ? times.sunset.getHours() + times.sunset.getMinutes() / 60 : undefined}
            onHaptic={triggerHapticFeedback}
            className="w-full max-w-xl my-1.5"
          />

          {/* Inline Vastu Suggestions Panel — shown when Vastu button tapped */}
          {showVastuPanel && (
            <div className={cn(
              "w-full max-w-xl rounded-[22px] border shadow-[0_12px_40px_rgba(0,0,0,0.6),0_0_20px_rgba(245,158,11,0.12)] p-4 flex flex-col gap-3 my-1.5 animate-in slide-in-from-top-2 fade-in duration-300",
              theme === 'light'
                ? "border-amber-300 bg-gradient-to-b from-[#FFF8F0] via-[#FFF3E6] to-[#FDE8D0] text-stone-900"
                : "border-amber-500/40 bg-gradient-to-b from-[#222222] via-[#1c1c1c] to-[#161616] text-white"
            )}>
              
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "w-8 h-8 rounded-xl border flex items-center justify-center",
                    theme === 'light' ? "bg-amber-100 border-amber-300" : "bg-amber-500/20 border-amber-500/40"
                  )}>
                    <Sparkles className="w-4 h-4 text-amber-500" />
                  </div>
                  <div>
                    <span className={cn(
                      "text-xs font-black uppercase tracking-wider",
                      theme === 'light' ? "text-amber-700" : "text-amber-400"
                    )}>
                      {language === 'hi' ? 'वास्तु मार्गदर्शन' : 'VASTU GUIDANCE'}
                    </span>
                    <p className={cn(
                      "text-[12px] font-medium",
                      theme === 'light' ? "text-stone-500" : "text-stone-300"
                    )}>
                      {language === 'hi' ? 'आपकी वर्तमान दिशा के लिए सुझाव' : 'Suggestions for your current heading'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowVastuPanel(false)}
                  className={cn(
                    "p-1.5 rounded-full border transition-all",
                    theme === 'light'
                      ? "bg-stone-100 border-stone-300 text-stone-500 hover:text-stone-800 hover:bg-stone-200"
                      : "bg-white/5 border-white/10 text-stone-300 hover:text-white hover:bg-white/10"
                  )}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Current Direction Info */}
              <div className={cn(
                "w-full p-3 rounded-xl border flex items-center justify-between",
                theme === 'light'
                  ? "bg-amber-50 border-amber-200"
                  : "bg-amber-500/10 border-amber-500/25"
              )}>
                <div className="flex flex-col">
                  <span className={cn(
                    "text-[12px] font-bold uppercase tracking-wider",
                    theme === 'light' ? "text-amber-600" : "text-amber-300/70"
                  )}>
                    {language === 'hi' ? 'वर्तमान दिशा' : 'Current Direction'}
                  </span>
                  <span className={cn(
                    "text-sm font-black",
                    theme === 'light' ? "text-amber-800" : "text-amber-400"
                  )}>
                    {roundedHeading ?? 0}° — {vastuInfo.name}
                  </span>
                </div>
                <div className="flex flex-col items-end">
                  <span className={cn(
                    "text-[11px] font-bold uppercase tracking-wider",
                    theme === 'light' ? "text-stone-500" : "text-stone-300"
                  )}>
                    {language === 'hi' ? 'तत्व' : 'Element'}
                  </span>
                  <span className={cn(
                    "text-[11px] font-bold",
                    theme === 'light' ? "text-stone-800" : "text-stone-200"
                  )}>{vastuInfo.element}</span>
                </div>
              </div>

              {/* Vastu Suggestions Grid */}
              <div className="grid grid-cols-2 gap-2">
                {/* Room Recommendation */}
                <div className={cn(
                  "p-2.5 rounded-xl border flex flex-col gap-1",
                  theme === 'light'
                    ? "bg-white border-amber-200"
                    : "bg-white/5 border-white/10"
                )}>
                  <span className={cn(
                    "text-[11px] font-black uppercase tracking-wider",
                    theme === 'light' ? "text-amber-700" : "text-amber-400/80"
                  )}>
                    {language === 'hi' ? 'उपयुक्त कमरा' : 'Ideal Room'}
                  </span>
                  <span className={cn(
                    "text-[11px] font-bold leading-tight",
                    theme === 'light' ? "text-stone-900" : "text-white"
                  )}>
                    {vastuInfo.code === 'N' ? (language === 'hi' ? 'कोषागार / कार्यालय' : 'Treasury / Office') 
                      : vastuInfo.code === 'NE' ? (language === 'hi' ? 'मंदिर / ध्यान कक्ष' : 'Prayer / Meditation')
                      : vastuInfo.code === 'E' ? (language === 'hi' ? 'मुख्य प्रवेश द्वार' : 'Main Entrance')
                      : vastuInfo.code === 'SE' ? (language === 'hi' ? 'रसोई / अग्नि स्थान' : 'Kitchen / Fire Zone')
                      : vastuInfo.code === 'S' ? (language === 'hi' ? 'भंडारण / भारी वार्डरोब' : 'Storage / Heavy Wardrobes')
                      : vastuInfo.code === 'SW' ? (language === 'hi' ? 'मास्टर बेडरूम / तिजोरी' : 'Master Bedroom / Safe')
                      : vastuInfo.code === 'W' ? (language === 'hi' ? 'डाइनिंग / बच्चों का कमरा' : "Dining / Children's Room")
                      : (language === 'hi' ? 'अतिथि कक्ष / वायु स्थान' : 'Guest Room / Air Zone')}
                  </span>
                </div>

                {/* Deity / Ruling Energy */}
                <div className={cn(
                  "p-2.5 rounded-xl border flex flex-col gap-1",
                  theme === 'light'
                    ? "bg-white border-emerald-200"
                    : "bg-white/5 border-white/10"
                )}>
                  <span className={cn(
                    "text-[11px] font-black uppercase tracking-wider",
                    theme === 'light' ? "text-emerald-700" : "text-emerald-400/80"
                  )}>
                    {language === 'hi' ? 'शासक ऊर्जा' : 'Ruling Energy'}
                  </span>
                  <span className={cn(
                    "text-[11px] font-bold leading-tight",
                    theme === 'light' ? "text-stone-900" : "text-white"
                  )}>
                    {vastuInfo.deity}
                  </span>
                  <span className={cn(
                    "text-[11px] leading-tight",
                    theme === 'light' ? "text-stone-500" : "text-stone-300"
                  )}>
                    {vastuInfo.vastuDesc}
                  </span>
                </div>

                {/* Tip / Do */}
                <div className={cn(
                  "p-2.5 rounded-xl border flex flex-col gap-1",
                  theme === 'light'
                    ? "bg-emerald-50 border-emerald-300"
                    : "bg-emerald-500/10 border-emerald-500/25"
                )}>
                  <span className={cn(
                    "text-[11px] font-black uppercase tracking-wider",
                    theme === 'light' ? "text-emerald-700" : "text-emerald-400/80"
                  )}>
                    {language === 'hi' ? 'करें' : 'DO'}
                  </span>
                  <span className={cn(
                    "text-[12px] font-bold leading-tight",
                    theme === 'light' ? "text-emerald-900" : "text-emerald-200"
                  )}>
                    {vastuInfo.code === 'N' ? (language === 'hi' ? 'उत्तर दिशा में तिजोरी रखें, कुबेर मंत्र का जाप करें' : 'Place treasury in North, chant Kuber mantra')
                      : vastuInfo.code === 'NE' ? (language === 'hi' ? 'पूजा कक्ष यहां बनाएं, रोज़ प्रार्थना करें' : 'Build prayer room here, pray daily')
                      : vastuInfo.code === 'E' ? (language === 'hi' ? 'मुख्य द्वार पूर्व में खोलें' : 'Open main entrance facing East')
                      : vastuInfo.code === 'SE' ? (language === 'hi' ? 'रसोई यहां बनाएं, अग्नि तत्व रखें' : 'Place kitchen here, fire element')
                      : vastuInfo.code === 'S' ? (language === 'hi' ? 'भारी वार्डरोब या स्टोर रूम दक्षिण में रखें' : 'Keep heavy wardrobes or storage in South')
                      : vastuInfo.code === 'SW' ? (language === 'hi' ? 'नैऋत्य (SW) में मास्टर बेडरूम व भारी फर्नीचर रखें' : 'Place master bedroom & heavy furniture in SW')
                      : vastuInfo.code === 'W' ? (language === 'hi' ? 'पश्चिम में डाइनिंग या बच्चों का कमरा बनाएं' : "Place dining or children's room in West")
                      : (language === 'hi' ? 'वायव्य (NW) में अतिथि कक्ष व अच्छा वेंटिलेशन रखें' : 'Keep guest room & fresh ventilation in NW')}
                  </span>
                </div>

                {/* Don't */}
                <div className={cn(
                  "p-2.5 rounded-xl border flex flex-col gap-1",
                  theme === 'light'
                    ? "bg-rose-50 border-rose-300"
                    : "bg-rose-500/10 border-rose-500/25"
                )}>
                  <span className={cn(
                    "text-[11px] font-black uppercase tracking-wider",
                    theme === 'light' ? "text-rose-700" : "text-rose-400/80"
                  )}>
                    {language === 'hi' ? 'न करें' : "DON'T"}
                  </span>
                  <span className={cn(
                    "text-[12px] font-bold leading-tight",
                    theme === 'light' ? "text-rose-900" : "text-rose-200"
                  )}>
                    {vastuInfo.code === 'N' ? (language === 'hi' ? 'भारी निर्माण या कूड़ा न रखें' : 'No heavy clutter or waste in North')
                      : vastuInfo.code === 'NE' ? (language === 'hi' ? 'शौचालय या भारी सामान न रखें' : 'No toilet or heavy items')
                      : vastuInfo.code === 'E' ? (language === 'hi' ? 'भारी दीवार न बनाएं' : 'No heavy walls blocking')
                      : vastuInfo.code === 'SE' ? (language === 'hi' ? 'पानी का स्रोत न रखें' : 'No water source here')
                      : vastuInfo.code === 'S' ? (language === 'hi' ? 'मुख्य द्वार या जल स्रोत न बनाएं' : 'No main entrance or water tank')
                      : vastuInfo.code === 'SW' ? (language === 'hi' ? 'जल, भूमिगत टैंक या मंदिर न रखें' : 'No underground water tank or temple')
                      : vastuInfo.code === 'W' ? (language === 'hi' ? 'कचरा घर न बनाएं' : 'No waste area')
                      : (language === 'hi' ? 'मास्टर बेडरूम या भारी तिजोरी न रखें' : 'Avoid master bedroom or heavy safe here')}
                  </span>
                </div>
              </div>

              {/* 32-Pada Main Entrance (Mukhya Dwar) Auspiciousness Finder Banner */}
              {(() => {
                const AUSPICIOUS_ENTRANCE_PADAS = ['N3', 'N4', 'E3', 'E4', 'S4', 'W3', 'W4', 'W5'];
                const isBestEntrance = AUSPICIOUS_ENTRANCE_PADAS.includes(currentPada.code);
                return (
                  <div className={cn(
                    "w-full p-3 rounded-2xl border flex flex-col gap-1.5",
                    theme === 'light'
                      ? (isBestEntrance
                        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                        : "bg-amber-50 border-amber-300 text-amber-900")
                      : (isBestEntrance
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-100"
                        : "bg-amber-500/10 border-amber-500/30 text-amber-100")
                  )}>
                    <div className="flex items-center justify-between">
                      <span className={cn(
                        "text-xs sm:text-[13px] font-black uppercase tracking-wider flex items-center gap-1.5",
                        theme === 'light' ? "text-stone-900" : ""
                      )}>
                        <span>🚪</span>
                        <span>
                          {language === 'hi'
                            ? `मुख्य द्वार निर्रणय (${currentPada.code} - ${currentPada.nameHi})`
                            : `Main Entrance Verdict (${currentPada.code} - ${currentPada.nameEn})`}
                        </span>
                      </span>
                      <span className={cn(
                        "px-2.5 py-1 rounded-full text-[12px] sm:text-[12px] font-black uppercase tracking-wide",
                        theme === 'light'
                          ? (isBestEntrance ? "bg-emerald-500 text-white" : "bg-amber-200 text-amber-900 border border-amber-400")
                          : (isBestEntrance ? "bg-emerald-500 text-stone-950" : "bg-amber-500/25 text-amber-300 border border-amber-400/40")
                      )}>
                        {isBestEntrance
                          ? (language === 'hi' ? '✓ श्रेष्ठ द्वार' : '✓ AUSPICIOUS DOOR')
                          : (language === 'hi' ? 'सावधान / उपाय करें' : 'NEEDS REMEDY')}
                      </span>
                    </div>
                    <p className="text-xs sm:text-[12.5px] leading-relaxed">
                      {isBestEntrance
                        ? (language === 'hi'
                            ? `${currentPada.code} (${currentPada.nameHi}) मुख्य प्रवेश द्वार के लिए 8 सर्वश्रेष्ठ पदों में से एक है—धन, स्वास्थ्य और उन्नति प्रदान करता है।`
                            : `${currentPada.code} (${currentPada.nameEn}) is one of the 8 Supreme Main Entrance Padas—brings prosperity, health & career growth.`)
                        : (language === 'hi'
                            ? `मुख्य द्वार के लिए N3, N4, E3, E4, S4, W3, W4 सर्वोत्तम हैं। यदि द्वार ${currentPada.code} में है, तो चौखट पर तांबे/पीतल की पट्टी या स्वस्तिक लगाएं।`
                            : `Best Entrance Padas are N3, N4, E3, E4, S4, W3, W4. If your door is in ${currentPada.code}, place a brass/copper threshold strip & Swastika.`)}
                    </p>
                  </div>
                );
              })()}

              {/* Location Context */}
              <div className={cn(
                "w-full p-3 rounded-2xl border flex items-center gap-2.5",
                theme === 'light'
                  ? "bg-white border-stone-200"
                  : "bg-white/5 border-white/10"
              )}>
                <MapPin className={cn("w-4 h-4 shrink-0", theme === 'light' ? "text-amber-600" : "text-amber-400")} />
                <span className={cn(
                  "text-xs sm:text-[12.5px] font-medium leading-snug",
                  theme === 'light' ? "text-stone-700" : "text-stone-200"
                )}>
                  {language === 'hi' 
                    ? `${location?.city || '—'} में ${vastuInfo.code} दिशा ${vastuInfo.vastuTitle} — ${vastuInfo.deity} का प्रभाव क्षेत्र`
                    : `In ${location?.city || '—'}, ${vastuInfo.code} direction is ${vastuInfo.vastuTitle} — ruled by ${vastuInfo.deity}`}
                </span>
              </div>
            </div>
          )}
        </>
      )}

      {/* Tab 2: ADVANCED SPIRIT LEVEL VIEW */}
      {mainTab === 'level' && (
        <React.Suspense fallback={null}>
          <AdvancedLevelView
            pitch={pitch}
            roll={roll}
            tareOffset={tareOffset}
            onToggleTare={() => {
              if (tareOffset) {
                setTareOffset(null);
                try { localStorage.removeItem('com.spiritual.compass.app_tare_offset'); } catch {}
              } else {
                const next = { pitch, roll };
                setTareOffset(next);
                try { localStorage.setItem('com.spiritual.compass.app_tare_offset', JSON.stringify(next)); } catch {}
              }
            }}
            theme={theme}
            selectedStyle={selectedStyle}
            variantId={selectedVariant}
            triggerHaptic={triggerHapticFeedback}
            onCalibrate={() => { setShowCalibrationModal(true); triggerHapticFeedback(); }}
            playSound={playBellSound}
          />
        </React.Suspense>
      )}

      {/* Tab 3: VASTU & OTHERS VIEW */}
      {mainTab === 'vastu' && (
        <React.Suspense fallback={null}>
          <VastuOthersView
            currentHeading={renderedHeading}
            pitch={effectivePitch}
            roll={effectiveRoll}
            sunPos={sunPos}
            isLevel={isLevel}
            selectedStyle={selectedStyle}
            customAccentColor="#EF4444"
            variantId={selectedVariant}
            dialRef={dialRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            weather={weather}
            location={location}
            sunriseHour={times.sunrise ? times.sunrise.getHours() + times.sunrise.getMinutes() / 60 : undefined}
            sunsetHour={times.sunset ? times.sunset.getHours() + times.sunset.getMinutes() / 60 : undefined}
            declination={effectiveDeclination}
            useTrueNorth={useTrueNorth}
            onRecenter={handleRecenter}
            triggerHaptic={handleVastuHaptic}
            onCopyCoordinates={copyCoordinates}
            onToggleTorch={toggleFlashlight}
            isTorchOn={isFlashlightOn}
            isHeadingLocked={isHeadingLocked}
            onToggleHeadingLock={handleToggleHeadingLock}
            activeSubTab={activeVastuSubTab}
            onSubTabChange={(t) => setActiveVastuSubTab(t)}
            openARScannerSignal={openARSignal}
            openFloorPlanSignal={openFloorPlanSignal}
          />
        </React.Suspense>
      )}

      {/* Creator Branding Card & Direct Feedback Button */}
      {mainTab !== 'vastu' && (
        <>
          <CreatorBanner />
          <div className="w-full max-w-xl flex justify-center mt-2 mb-1">
            <button
              onClick={() => {
                triggerHapticFeedback(ImpactStyle.Light);
                setReviewModalMode('feedback');
                setShowReviewModal(true);
              }}
              className={cn(
                "px-4 py-2 rounded-full border text-xs font-black flex items-center gap-2 shadow-sm active:scale-95 transition-all",
                palette.isLight
                  ? "bg-white/90 border-sky-300 text-sky-900 hover:bg-sky-50"
                  : "bg-sky-500/15 border-sky-400/30 text-sky-300 hover:bg-sky-500/25"
              )}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'सुझाव / फीडबैक भेजें (WhatsApp / Email)' : 'Send Feedback (WhatsApp / Email)'}</span>
            </button>
          </div>
        </>
      )}

      {/* Sticky Mini-Heading Pill when scrolled down */}
      {mainTab === 'compass' && isScrolledDown && (
        <button
          onClick={() => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            triggerHapticFeedback(ImpactStyle.Light);
          }}
          className={cn(
            "fixed top-3 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full border backdrop-blur-md shadow-lg flex items-center gap-2 text-xs font-black transition-all active:scale-95 animate-in fade-in",
            palette.isLight
              ? "bg-white/95 border-amber-400 text-stone-900"
              : "bg-stone-950/95 border-amber-500/50 text-amber-200"
          )}
          title={language === 'hi' ? 'शीर्ष पर लौटें' : 'Scroll to Dial'}
        >
          <span className="font-mono text-sm">{roundedHeading ?? 0}°</span>
          <span>{vastuInfo.code}</span>
          <span className="opacity-50">•</span>
          <span className="truncate max-w-[110px]">{vastuInfo.name}</span>
          <ChevronUp className="w-3.5 h-3.5 opacity-70" />
        </button>
      )}

      {/* Fixed Bottom Tab Bar: COMPASS | LEVEL | VASTU (Full-width native app navigation) */}
      <nav
        aria-label="App Navigation"
        className={cn(
          "fixed bottom-0 left-0 right-0 z-50 border-t backdrop-blur-sm transition-colors duration-200 shadow-[0_-4px_20px_rgba(0,0,0,0.18)] select-none",
          palette.tabBarBg,
          palette.tabBarBorder
        )}
        style={{
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)',
          paddingTop: '6px'
        }}
      >
        <div className="w-full max-w-xl mx-auto grid grid-cols-3 px-2 gap-1.5">
          {/* Tab 1: COMPASS */}
          <button
            onClick={() => {
              setMainTab('compass');
              triggerHapticFeedback();
            }}
            className={cn(
              "flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all duration-200 relative border",
              mainTab === 'compass'
                ? cn(palette.tabActiveBg, palette.tabActiveText, "font-black shadow-sm border-current/30 scale-[1.02]")
                : cn(palette.tabInactiveText, "border-transparent font-semibold hover:opacity-100")
            )}
          >
            <Compass className={cn("w-5 h-5 shrink-0 transition-transform", mainTab === 'compass' ? "stroke-[2.5] scale-105" : "opacity-75")} />
            <span className="text-[11.5px] sm:text-[12.5px] font-black uppercase tracking-wider mt-0.5 truncate">
              {t.tabCompass}
            </span>
          </button>

          {/* Tab 2: LEVEL */}
          <button
            onClick={() => {
              setMainTab('level');
              triggerHapticFeedback();
            }}
            className={cn(
              "flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all duration-200 relative border",
              mainTab === 'level'
                ? cn(palette.tabActiveBg, palette.tabActiveText, "font-black shadow-sm border-current/30 scale-[1.02]")
                : cn(palette.tabInactiveText, "border-transparent font-semibold hover:opacity-100")
            )}
          >
            <CircleDot className={cn("w-5 h-5 shrink-0 transition-transform", mainTab === 'level' ? "stroke-[2.5] scale-105" : "opacity-75")} />
            <span className="text-[11.5px] sm:text-[12.5px] font-black uppercase tracking-wider mt-0.5 truncate">
              {t.tabLevel}
            </span>
          </button>

          {/* Tab 3: VASTU (without 6-in-1 badge) */}
          <button
            onClick={() => {
              setMainTab('vastu');
              triggerHapticFeedback();
            }}
            className={cn(
              "flex flex-col items-center justify-center py-1.5 px-2 rounded-xl transition-all duration-200 relative border",
              mainTab === 'vastu'
                ? cn(palette.tabActiveBg, palette.tabActiveText, "font-black shadow-sm border-current/30 scale-[1.02]")
                : cn(palette.tabInactiveText, "border-transparent font-semibold hover:opacity-100")
            )}
          >
            <Sparkles className={cn("w-5 h-5 shrink-0 transition-transform", mainTab === 'vastu' ? "stroke-[2.5] scale-105" : "opacity-75")} />
            <span className="text-[11.5px] sm:text-[12.5px] font-black uppercase tracking-wider mt-0.5 truncate">
              {t.tabVastu}
            </span>
          </button>
        </div>
      </nav>


      {/* Settings Modal — Grouped & Streamlined */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className={cn(
            "w-full max-w-sm p-4 sm:p-5 rounded-3xl border shadow-2xl flex flex-col gap-3.5 z-50 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto",
            theme === 'light' ? "bg-white border-stone-200 text-stone-900" : "bg-[#1e1e1e] border-white/15 text-white"
          )}>
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-stone-200/50 dark:border-white/10">
              <span className="text-sm font-black tracking-wide text-amber-500 uppercase">{t.settings}</span>
              <button 
                onClick={() => setShowSettings(false)}
                className={cn(
                  "p-1.5 rounded-full transition-colors",
                  theme === 'light' ? "bg-stone-100 hover:bg-stone-200 text-stone-900 shadow-sm" : "hover:bg-white/10 text-stone-300"
                )}
                aria-label="Close settings"
              >
                <X className={cn("w-4 h-4 stroke-[2.5]", theme === 'light' ? "text-stone-900" : "text-stone-300")} />
              </button>
            </div>

            {/* GROUP 1: रूप-रंग एवं डिस्प्ले (Appearance & Display) */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-black uppercase tracking-wider text-amber-500/90 pl-1">
                {language === 'hi' ? '🎨 रूप-रंग एवं डिस्प्ले' : '🎨 Appearance & Display'}
              </span>
              <div className={cn(
                "p-3 rounded-2xl border space-y-2.5",
                theme === 'light' ? "bg-stone-50 border-stone-200/70" : "bg-white/[0.03] border-white/8"
              )}>
                {/* Language Switch */}
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <Languages className="w-4 h-4 text-amber-500" />
                    {t.language}
                  </span>
                  <div className={cn(
                    "flex items-center p-0.5 rounded-xl border",
                    theme === 'light' ? "bg-stone-100 border-stone-300" : "bg-stone-800 border-white/10"
                  )}>
                    <button
                      onClick={() => setLanguage('hi')}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[12px] font-black uppercase transition-all",
                        language === 'hi' ? "bg-amber-500 text-stone-950 shadow-sm" : (theme === 'light' ? "text-stone-500" : "text-stone-300")
                      )}
                    >
                      हिंदी
                    </button>
                    <button
                      onClick={() => setLanguage('en')}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[12px] font-black uppercase transition-all",
                        language === 'en' ? "bg-amber-500 text-stone-950 shadow-sm" : (theme === 'light' ? "text-stone-500" : "text-stone-300")
                      )}
                    >
                      English
                    </button>
                  </div>
                </div>

                {/* Dial Styles Gallery */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-amber-500" />
                    {t.styles}
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      setShowSettings(false);
                      setShowStyleModal(true);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-amber-100 text-amber-800 border-amber-400 hover:bg-amber-200"
                        : "bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30"
                    )}>
                    {language === 'hi' ? 'शैलियां देखें' : 'View Styles'}
                  </button>
                </div>

                {/* Vastu Grid Overlay */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Grid className="w-4 h-4 text-amber-500" />
                    {t.vastuGrid}
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      const next = !vastuGridEnabled;
                      setVastuGridEnabled(next);
                      localStorage.setItem('com.spiritual.compass.app_vastu', next.toString());
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase transition-all",
                      vastuGridEnabled ? "bg-amber-500 text-stone-950 font-bold shadow-sm" : (theme === 'light' ? "bg-stone-200 text-stone-500" : "bg-stone-800 text-stone-300")
                    )}
                  >
                    {vastuGridEnabled ? (language === 'hi' ? "चालू" : "ON") : (language === 'hi' ? "बंद" : "OFF")}
                  </button>
                </div>
              </div>
            </div>

            {/* GROUP 2: इकाइयां एवं प्रारूप (Units & Format) */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-black uppercase tracking-wider text-amber-500/90 pl-1">
                {language === 'hi' ? '📏 इकाइयां एवं प्रारूप' : '📏 Units & Format'}
              </span>
              <div className={cn(
                "p-3 rounded-2xl border space-y-2.5",
                theme === 'light' ? "bg-stone-50 border-stone-200/70" : "bg-white/[0.03] border-white/8"
              )}>
                {/* Temperature Unit */}
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <Thermometer className="w-4 h-4 text-amber-500" />
                    {language === 'hi' ? 'तापमान इकाई' : 'Temperature Unit'}
                  </span>
                  <div className={cn("flex items-center p-0.5 rounded-xl border", theme === 'light' ? "bg-stone-100 border-stone-300" : "bg-stone-800 border-white/10")}>
                    <button
                      onClick={() => { setTempUnit('c'); try { localStorage.setItem('com.spiritual.compass.app_temp_unit', 'c'); } catch {} triggerHapticFeedback(); }}
                      className={cn("px-2.5 py-1 rounded-lg text-[12px] font-black uppercase transition-all", tempUnit === 'c' ? "bg-amber-500 text-stone-950 shadow-sm" : (theme === 'light' ? "text-stone-500" : "text-stone-300"))}
                    >°C</button>
                    <button
                      onClick={() => { setTempUnit('f'); try { localStorage.setItem('com.spiritual.compass.app_temp_unit', 'f'); } catch {} triggerHapticFeedback(); }}
                      className={cn("px-2.5 py-1 rounded-lg text-[12px] font-black uppercase transition-all", tempUnit === 'f' ? "bg-amber-500 text-stone-950 shadow-sm" : (theme === 'light' ? "text-stone-500" : "text-stone-300"))}
                    >°F</button>
                  </div>
                </div>

                {/* Speed Unit */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-emerald-500" />
                    {language === 'hi' ? 'गति इकाई' : 'Speed Unit'}
                  </span>
                  <div className={cn("flex items-center p-0.5 rounded-xl border", theme === 'light' ? "bg-stone-100 border-stone-300" : "bg-stone-800 border-white/10")}>
                    <button
                      onClick={() => { setSpeedUnit('kmh'); try { localStorage.setItem('com.spiritual.compass.app_speed_unit', 'kmh'); } catch {} triggerHapticFeedback(); }}
                      className={cn("px-2.5 py-1 rounded-lg text-[12px] font-black uppercase transition-all", speedUnit === 'kmh' ? "bg-amber-500 text-stone-950 shadow-sm" : (theme === 'light' ? "text-stone-500" : "text-stone-300"))}
                    >km/h</button>
                    <button
                      onClick={() => { setSpeedUnit('mph'); try { localStorage.setItem('com.spiritual.compass.app_speed_unit', 'mph'); } catch {} triggerHapticFeedback(); }}
                      className={cn("px-2.5 py-1 rounded-lg text-[12px] font-black uppercase transition-all", speedUnit === 'mph' ? "bg-amber-500 text-stone-950 shadow-sm" : (theme === 'light' ? "text-stone-500" : "text-stone-300"))}
                    >mph</button>
                  </div>
                </div>



              </div>
            </div>

            {/* GROUP 3: डिवाइस एवं सिस्टम (Device & System) */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-black uppercase tracking-wider text-amber-500/90 pl-1">
                {language === 'hi' ? '⚙️ डिवाइस एवं सिस्टम' : '⚙️ Device & System'}
              </span>
              <div className={cn(
                "p-3 rounded-2xl border space-y-2.5",
                theme === 'light' ? "bg-stone-50 border-stone-200/70" : "bg-white/[0.03] border-white/8"
              )}>
                {/* Keep Screen Awake (Single source of truth — replaces and eliminates duplicate Always Visible) */}
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <MoonStar className="w-4 h-4 text-indigo-500" />
                    <div>
                      <div>{language === 'hi' ? 'स्क्रीन जागृत रखें' : 'Keep Screen Awake'}</div>
                      <div className={cn("text-[11px] font-semibold", theme === 'light' ? "text-stone-700" : "text-stone-400")}>
                        {language === 'hi' ? 'स्क्रीन बंद नहीं होगी' : 'Prevent screen timeout'}
                      </div>
                    </div>
                  </span>
                  <button
                    onClick={() => {
                      const next = !keepAwake;
                      setKeepAwake(next);
                      try { localStorage.setItem('com.spiritual.compass.app_keep_awake', next.toString()); } catch {}
                      triggerHapticFeedback();
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase transition-all",
                      keepAwake ? "bg-amber-500 text-stone-950 font-bold shadow-sm" : (theme === 'light' ? "bg-stone-200 text-stone-500" : "bg-stone-800 text-stone-300")
                    )}
                  >
                    {keepAwake ? (language === 'hi' ? 'चालू' : 'ON') : (language === 'hi' ? 'बंद' : 'OFF')}
                  </button>
                </div>

                {/* Haptics Feedback */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Vibrate className="w-4 h-4 text-fuchsia-500" />
                    {language === 'hi' ? 'हैप्टिक फीडबैक' : 'Haptic Feedback'}
                  </span>
                  <button
                    onClick={() => {
                      const next = !hapticEnabled;
                      setHapticEnabled(next);
                      try { localStorage.setItem('com.spiritual.compass.app_haptic', next.toString()); } catch {}
                      if (next) triggerHapticFeedback();
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase transition-all",
                      hapticEnabled ? "bg-amber-500 text-stone-950 font-bold shadow-sm" : (theme === 'light' ? "bg-stone-200 text-stone-500" : "bg-stone-800 text-stone-300")
                    )}
                  >
                    {hapticEnabled ? (language === 'hi' ? 'चालू' : 'ON') : (language === 'hi' ? 'बंद' : 'OFF')}
                  </button>
                </div>

                {/* Sensor Diagnostics */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-emerald-400" />
                    {t.sensorDiagnostics}
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      setShowSettings(false);
                      setShowSensorsModal(true);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-emerald-100 text-emerald-800 border-emerald-400 hover:bg-emerald-200"
                        : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    )}>
                    {t.check}
                  </button>
                </div>

                {/* Calibration Guide */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    {t.calibrationGuide}
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      setShowSettings(false);
                      setShowCalibrationModal(true);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-amber-100 text-amber-800 border-amber-400 hover:bg-amber-200"
                        : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    )}>
                    {t.view}
                  </button>
                </div>

                {/* Compass Smoothing Filter Mode */}
                <div className={cn(
                  "flex flex-col gap-1.5 pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2">
                      <Gauge className="w-4 h-4 text-amber-500" />
                      <div>{language === 'hi' ? 'सेंसर गति व स्थिरता फ़िल्टर' : 'Sensor Smoothing Filter'}</div>
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 bg-stone-100 dark:bg-white/5 p-1 rounded-xl border border-stone-200 dark:border-white/10">
                    <button
                      onClick={() => {
                        setSmoothingMode('fast');
                        try { localStorage.setItem('com.spiritual.compass.smoothing_mode', 'fast'); } catch {}
                        triggerHapticFeedback();
                      }}
                      className={cn(
                        "py-1 rounded-lg text-[11px] font-black uppercase transition-all",
                        smoothingMode === 'fast'
                          ? "bg-amber-500 text-stone-950 shadow-sm"
                          : "text-stone-500 dark:text-stone-400 hover:text-stone-900"
                      )}
                    >
                      {language === 'hi' ? '⚡ तेज' : '⚡ Fast'}
                    </button>
                    <button
                      onClick={() => {
                        setSmoothingMode('balanced');
                        try { localStorage.setItem('com.spiritual.compass.smoothing_mode', 'balanced'); } catch {}
                        triggerHapticFeedback();
                      }}
                      className={cn(
                        "py-1 rounded-lg text-[11px] font-black uppercase transition-all",
                        smoothingMode === 'balanced'
                          ? "bg-amber-500 text-stone-950 shadow-sm"
                          : "text-stone-500 dark:text-stone-400 hover:text-stone-900"
                      )}
                    >
                      {language === 'hi' ? '⚖️ संतुलित' : '⚖️ Balanced'}
                    </button>
                    <button
                      onClick={() => {
                        setSmoothingMode('steady');
                        try { localStorage.setItem('com.spiritual.compass.smoothing_mode', 'steady'); } catch {}
                        triggerHapticFeedback();
                      }}
                      className={cn(
                        "py-1 rounded-lg text-[11px] font-black uppercase transition-all",
                        smoothingMode === 'steady'
                          ? "bg-amber-500 text-stone-950 shadow-sm"
                          : "text-stone-500 dark:text-stone-400 hover:text-stone-900"
                      )}
                    >
                      {language === 'hi' ? '🎯 स्थिर' : '🎯 Steady'}
                    </button>
                  </div>
                </div>

                {/* Custom Magnetic Declination Override */}
                <div className={cn(
                  "flex flex-col gap-2 text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Compass className="w-4 h-4 text-sky-500" />
                      <span>{language === 'hi' ? 'चुंबकीय झुकाव (Declination)' : 'Magnetic Declination'}</span>
                    </span>
                    <span className={cn(
                      "px-2 py-0.5 rounded-lg text-[11px] font-mono font-black border",
                      customDeclination !== null
                        ? "bg-amber-500/20 text-amber-500 border-amber-500/40"
                        : "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                    )}>
                      {effectiveDeclination >= 0 ? `+${effectiveDeclination.toFixed(1)}°` : `${effectiveDeclination.toFixed(1)}°`} ({customDeclination !== null ? (language === 'hi' ? 'मैनुअल' : 'Manual') : 'Auto'})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const next = Math.max(-30, Math.round((effectiveDeclination - 0.5) * 10) / 10);
                          setCustomDeclination(next);
                          try { localStorage.setItem('com.spiritual.compass.custom_declination', next.toString()); } catch {}
                          triggerHapticFeedback();
                        }}
                        className={cn("px-2.5 py-1 rounded-xl border text-xs font-black active:scale-95", theme === 'light' ? "bg-stone-100 border-stone-300 text-stone-800" : "bg-white/10 border-white/15 text-white")}
                      >
                        -0.5°
                      </button>
                      <button
                        onClick={() => {
                          const next = Math.min(30, Math.round((effectiveDeclination + 0.5) * 10) / 10);
                          setCustomDeclination(next);
                          try { localStorage.setItem('com.spiritual.compass.custom_declination', next.toString()); } catch {}
                          triggerHapticFeedback();
                        }}
                        className={cn("px-2.5 py-1 rounded-xl border text-xs font-black active:scale-95", theme === 'light' ? "bg-stone-100 border-stone-300 text-stone-800" : "bg-white/10 border-white/15 text-white")}
                      >
                        +0.5°
                      </button>
                    </div>
                    {customDeclination !== null && (
                      <button
                        onClick={() => {
                          setCustomDeclination(null);
                          try { localStorage.removeItem('com.spiritual.compass.custom_declination'); } catch {}
                          triggerHapticFeedback();
                          toast.success(language === 'hi' ? 'ऑटो WMM झुकाव बहाल हुआ' : 'Auto WMM Declination Restored');
                        }}
                        className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[11px] font-black uppercase active:scale-95"
                      >
                        {language === 'hi' ? 'ऑटो रीसेट' : 'Reset Auto'}
                      </button>
                    )}
                  </div>
                </div>

                {/* 100% Offline & Private Promise Badge Button */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>{language === 'hi' ? '100% ऑफ़लाइन व सुरक्षित' : '100% Offline & Private'}</span>
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      setShowOfflinePrivacyModal(true);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-emerald-100 text-emerald-800 border-emerald-400 hover:bg-emerald-200"
                        : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    )}
                  >
                    {language === 'hi' ? 'गारंटी' : 'Promise'}
                  </button>
                </div>

                {/* Rate App on Play Store Button */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                    <span>{language === 'hi' ? 'ऐप को रेटिंग दें' : 'Rate App 5★'}</span>
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      setReviewModalMode('rate');
                      setShowReviewModal(true);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-amber-100 text-amber-800 border-amber-400 hover:bg-amber-200"
                        : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    )}
                  >
                    {language === 'hi' ? 'रेटिंग दें' : 'Rate 5★'}
                  </button>
                </div>

                {/* App Feedback & Suggestions Button */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-sky-500" />
                    <span>{language === 'hi' ? 'ऐप फीडबैक व सुझाव' : 'App Feedback'}</span>
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      setReviewModalMode('feedback');
                      setShowReviewModal(true);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-sky-100 text-sky-900 border-sky-400 hover:bg-sky-200"
                        : "bg-sky-500/20 text-sky-300 border-sky-500/40"
                    )}
                  >
                    {language === 'hi' ? 'फीडबैक दें' : 'Feedback'}
                  </button>
                </div>

                {/* Home Screen Widget Guidance Button */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-amber-500" />
                    <span>{language === 'hi' ? 'होम स्क्रीन विजेट' : 'Home Screen Widget'}</span>
                  </span>
                  <button
                    onClick={() => {
                      triggerHapticFeedback();
                      setShowWidgetGuideModal(true);
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-amber-100 text-amber-900 border-amber-400 hover:bg-amber-200"
                        : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                    )}
                  >
                    {language === 'hi' ? 'जोड़ें' : 'Add'}
                  </button>
                </div>

                {/* Share App with Friends & Family Button */}
                <div className={cn(
                  "flex items-center justify-between text-xs font-bold pt-2 border-t",
                  theme === 'light' ? "border-stone-200/60" : "border-white/5"
                )}>
                  <span className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-emerald-500" />
                    <span>{language === 'hi' ? 'मित्रों से साझा करें' : 'Share with Friends'}</span>
                  </span>
                  <button
                    onClick={() => {
                      setShowSettings(false);
                      handleShareApp();
                    }}
                    className={cn(
                      "px-3 py-1 rounded-xl text-[12px] font-black uppercase border transition-all",
                      theme === 'light'
                        ? "bg-emerald-100 text-emerald-900 border-emerald-400 hover:bg-emerald-200"
                        : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    )}
                  >
                    {language === 'hi' ? 'शेयर' : 'Share'}
                  </button>
                </div>

                {/* App Version & Certified Precision Info */}
                <div className={cn(
                  "flex items-center justify-between text-[11.5px] font-medium pt-3 mt-1 border-t text-stone-300 select-none",
                  theme === 'light' ? "border-stone-200/60 text-stone-500" : "border-white/5 text-stone-300"
                )}>
                  <span className="font-mono">v5.24.0 (Build 70)</span>
                  <span className="text-[12px] uppercase font-bold tracking-wider opacity-80">{language === 'hi' ? 'ऑफलाइन प्रमाणित' : 'Offline Certified'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sensors Inspector Modal */}
      {showSensorsModal && (
        <React.Suspense fallback={null}>
          <SensorsInspectorModal 
            isOpen={showSensorsModal} 
            onClose={() => setShowSensorsModal(false)}
            theme={theme}
            language={language}
            magneticField={magneticFlux}
            compassAccuracy={compassAccuracy}
            heading={renderedHeading}
            pitch={effectivePitch}
            roll={effectiveRoll}
          />
        </React.Suspense>
      )}

      {/* Calibration Guide Modal */}
      {showCalibrationModal && (
        <React.Suspense fallback={null}>
          <CalibrationGuideModal
            isOpen={showCalibrationModal}
            onClose={() => setShowCalibrationModal(false)}
            theme={theme}
            language={language}
            heading={renderedHeading}
            pitch={pitch}
            roll={roll}
            magneticFlux={magneticFlux}
            compassAccuracy={compassAccuracy}
            magneticInterference={isMagneticInterference}
            onCalibrationComplete={() => {
              smoothedVectorRef.current = null;
              triggerHapticFeedback(ImpactStyle.Heavy);
              try {
                const hasRated = localStorage.getItem('com.spiritual.compass.has_rated');
                const dismissedUntil = parseInt(localStorage.getItem('com.spiritual.compass.rating_dismissed_until') || '0', 10);
                if (!hasRated && Date.now() > dismissedUntil) {
                  setTimeout(() => setShowReviewModal(true), 1200);
                }
              } catch {}
            }}
          />
        </React.Suspense>
      )}

      {/* Style Selector Modal */}
      {showStyleModal && (
        <React.Suspense fallback={null}>
          <StyleSelectorModal
            isOpen={showStyleModal}
            onClose={() => setShowStyleModal(false)}
            selectedStyle={selectedStyle}
            onSelectStyle={handleSelectStyle}
            language={language}
            theme={theme}
            selectedVariantId={selectedVariant}
            onSelectVariant={handleSelectVariant}
          />
        </React.Suspense>
      )}

      {/* Weather Detail Modal */}
      <React.Suspense fallback={null}>
        <WeatherModal
          isOpen={showWeatherModal}
          onClose={() => setShowWeatherModal(false)}
          language={language}
          theme={theme}
          weather={weather}
          cityName={location?.city}
          latitude={location?.latitude}
          longitude={location?.longitude}
        />
      </React.Suspense>

      {/* 32 Devta Pada Inspector Modal */}
      {selectedPadaModal && (
        <DevtaPadaModal
          pada={selectedPadaModal}
          onClose={() => setSelectedPadaModal(null)}
          onSelectPada={(pada) => setSelectedPadaModal(pada)}
          onLockBearing={(deg) => setTargetHeading(deg)}
          language={language}
          theme={theme}
        />
      )}

      {/* First-Time "Pick Your Purpose" Onboarding Modal */}
      {showOnboardingModal && (
        <React.Suspense fallback={null}>
          <OnboardingModal
            isOpen={showOnboardingModal}
            onClose={() => setShowOnboardingModal(false)}
            language={language}
            theme={theme}
            onHaptic={triggerHapticFeedback}
            onSelectPurpose={(purpose) => {
              if (purpose === 'vastu') {
                setVastuGridEnabled(true);
                setIsSimpleMode(false);
                try { localStorage.setItem('com.spiritual.compass.simple_mode', 'false'); } catch {}
                setMainTab('compass');
              } else if (purpose === 'travel') {
                setVastuGridEnabled(false);
                setIsSimpleMode(true);
                try { localStorage.setItem('com.spiritual.compass.simple_mode', 'true'); } catch {}
                setMainTab('compass');
              } else if (purpose === 'level') {
                setMainTab('level');
              }
            }}
          />
        </React.Suspense>
      )}

      {/* 13-in-1 Feature Explorer & Toolbox Modal */}
      {showFeatureExplorer && (
        <React.Suspense fallback={null}>
          <FeatureExplorerModal
            isOpen={showFeatureExplorer}
            onClose={() => setShowFeatureExplorer(false)}
            language={language}
            theme={theme}
            onSelectTab={(tab) => {
              setMainTab(tab);
              setShowFeatureExplorer(false);
            }}
            onOpenARScanner={() => {
              setMainTab('vastu');
              setOpenARSignal(prev => prev + 1);
              setShowFeatureExplorer(false);
            }}
            onOpenFloorPlan={() => {
              setMainTab('vastu');
              setOpenFloorPlanSignal(prev => prev + 1);
              setShowFeatureExplorer(false);
            }}
            onOpenWeather={() => {
              setShowWeatherModal(true);
              setShowFeatureExplorer(false);
            }}
            onOpenSettings={() => {
              setShowSettings(true);
              setShowFeatureExplorer(false);
            }}
            onSelectVastuSubTab={(subTab) => {
              setActiveVastuSubTab(subTab);
              setMainTab('vastu');
              setShowFeatureExplorer(false);
            }}
            onToggleTorch={toggleFlashlight}
            isTorchOn={isFlashlightOn}
          />
        </React.Suspense>
      )}

      {/* Personal Lucky Direction Modal */}
      {showLuckyDirectionModal && (
        <React.Suspense fallback={null}>
          <PersonalLuckyDirectionModal
            isOpen={showLuckyDirectionModal}
            onClose={() => setShowLuckyDirectionModal(false)}
            language={language === 'hi' ? 'hi' : 'en'}
            onSelectLuckyDirection={(res) => setLuckyDirection(res)}
            onHaptic={triggerHapticFeedback}
          />
        </React.Suspense>
      )}

      {/* Smart Review & Rating Modal */}
      {showReviewModal && (
        <React.Suspense fallback={null}>
          <SmartReviewModal
            isOpen={showReviewModal}
            onClose={() => setShowReviewModal(false)}
            language={language === 'hi' ? 'hi' : 'en'}
            onHaptic={triggerHapticFeedback}
            initialMode={reviewModalMode}
          />
        </React.Suspense>
      )}

      {/* 100% Offline Promise Modal */}
      {showOfflinePrivacyModal && (
        <React.Suspense fallback={null}>
          <PrivacyPromiseModal
            isOpen={showOfflinePrivacyModal}
            onClose={() => setShowOfflinePrivacyModal(false)}
            language={language === 'hi' ? 'hi' : 'en'}
            onHaptic={triggerHapticFeedback}
          />
        </React.Suspense>
      )}

      {/* Home Screen Widget Guide Modal */}
      {showWidgetGuideModal && (
        <React.Suspense fallback={null}>
          <WidgetGuideModal
            isOpen={showWidgetGuideModal}
            onClose={() => setShowWidgetGuideModal(false)}
            language={language === 'hi' ? 'hi' : 'en'}
            onHaptic={triggerHapticFeedback}
          />
        </React.Suspense>
      )}

      {/* Saved Bearings & Landmarks Modal */}
      {showSavedBearingsModal && (
        <React.Suspense fallback={null}>
          <SavedBearingsModal
            isOpen={showSavedBearingsModal}
            onClose={() => setShowSavedBearingsModal(false)}
            currentDeg={renderedHeading}
            currentDirection={vastuInfo.name}
            currentPada={`${currentPada.code} (${language === 'hi' ? currentPada.nameHi : currentPada.nameEn})`}
            savedBearings={savedBearings}
            onSaveBearing={(bearing) => {
              setSavedBearings(prev => {
                const next = [bearing, ...prev].slice(0, 15);
                try { localStorage.setItem('com.spiritual.compass.saved_bearings', JSON.stringify(next)); } catch {}
                return next;
              });
            }}
            onDeleteBearing={(id) => {
              setSavedBearings(prev => {
                const next = prev.filter(item => item.id !== id);
                try { localStorage.setItem('com.spiritual.compass.saved_bearings', JSON.stringify(next)); } catch {}
                return next;
              });
            }}
            onSelectTarget={(deg, name) => {
              setTargetHeading(deg);
              triggerHapticFeedback(ImpactStyle.Medium);
              toast.success(language === 'hi' ? `लक्ष्य "${name}" (${deg}°) पर सेट` : `Locked "${name}" at ${deg}°`);
            }}
            language={language}
            theme={theme}
          />
        </React.Suspense>
      )}

      {/* Interactive Solar Compass Verification Modal */}
      {showSolarVerifyModal && (
        <React.Suspense fallback={null}>
          <SolarVerifyModal
            isOpen={showSolarVerifyModal}
            onClose={() => setShowSolarVerifyModal(false)}
            sunAzimuth={sunPos}
            currentHeading={renderedHeading}
            language={language}
            theme={theme}
          />
        </React.Suspense>
      )}
    </div>
  );
};
