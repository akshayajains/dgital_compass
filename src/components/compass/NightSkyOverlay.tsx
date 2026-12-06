import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { getPolarisPosition } from '../../lib/polaris';
import { getCardinalName } from '../../lib/get16Cardinal';

interface NightSkyOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  currentHeading: number | null;
  location: { latitude: number; longitude: number } | null;
  language: string;
  theme: string;
}

/** Seeded pseudo-random number generator (mulberry32) for stable starfield positions. */
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Star {
  x: number; // 0-100 (percent)
  y: number; // 0-100 (percent)
  r: number; // radius px
  opacity: number;
}

/** Generate 60 stable star positions using a fixed seed. */
function generateStars(count: number): Star[] {
  const rand = mulberry32(0xdeadbeef);
  return Array.from({ length: count }, () => ({
    x: rand() * 100,
    y: rand() * 100,
    r: 0.5 + rand() * 1.5,
    opacity: 0.3 + rand() * 0.7,
  }));
}

const STARS = generateStars(60);

/** Convert polar angle (0 = top/north, clockwise) to x,y on a circle of given radius. */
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

/** Clamp a value between min and max. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const NightSkyOverlay: React.FC<NightSkyOverlayProps> = ({
  isOpen,
  onClose,
  currentHeading,
  location,
  language,
  theme: _theme,
}) => {
  const lang = (language === 'hi' ? 'hi' : 'en') as 'en' | 'hi';

  // Compute Polaris position once per render (location/time change triggers re-render from parent)
  const polaris = useMemo(() => {
    if (!location) return null;
    return getPolarisPosition(location.latitude, location.longitude, new Date());
  }, [location]);

  if (!isOpen) return null;

  // ── Layout constants ──────────────────────────────────────────────────────
  const CIRCLE_SIZE = 260; // px
  const cx = CIRCLE_SIZE / 2;
  const cy = CIRCLE_SIZE / 2;
  const outerR = CIRCLE_SIZE / 2 - 4; // main ring
  const innerR = outerR - 18;         // inner ring
  const starRadius = outerR - 30;     // Polaris marker orbit radius

  // Altitude arc: maps 0-90° altitude to an arc from horizon ring inward
  const altitudeR = polaris
    ? innerR * (1 - clamp(polaris.altitude, 0, 90) / 90)
    : innerR * 0.5;

  // Polaris marker angle relative to the viewer (azimuth offset by current heading)
  const heading = currentHeading ?? 0;
  const polarisAngle = polaris ? ((polaris.azimuth - heading + 360) % 360) : 0;
  const starPos = polarToXY(cx, cy, starRadius, polarisAngle);

  // Direction label for Polaris (e.g. "north", "northeast")
  const polarisDirectionName = polaris
    ? getCardinalName(polaris.azimuth, lang, '8')
    : '';

  // Altitude arc end point (shown as a small dot on the inner horizon ring)
  const altArcPos = polarToXY(cx, cy, altitudeR, polarisAngle);

  // Cardinal markers on the outer ring
  const cardinals =
    lang === 'hi'
      ? [
          { label: 'उ', angle: -heading },
          { label: 'पू', angle: 90 - heading },
          { label: 'द', angle: 180 - heading },
          { label: 'प', angle: 270 - heading },
        ]
      : [
          { label: 'N', angle: -heading },
          { label: 'E', angle: 90 - heading },
          { label: 'S', angle: 180 - heading },
          { label: 'W', angle: 270 - heading },
        ];

  // ── Translations ──────────────────────────────────────────────────────────
  const t = {
    title: lang === 'hi' ? 'ध्रुव तारा खोजक' : 'Polaris Finder',
    visible: lang === 'hi'
      ? (dir: string, alt: number) =>
          `${dir} दिशा में ${Math.round(alt)}° ऊँचाई पर ध्रुव तारा देखें`
      : (dir: string, alt: number) =>
          `Look for Polaris at ${Math.round(alt)}° altitude in the ${dir} sky`,
    notVisible: lang === 'hi'
      ? (lat: number) =>
          `ध्रुव तारा सूर्यास्त के बाद दिखाई देगा। यह हमेशा आपके अक्षांश (${Math.round(lat)}°) की ऊँचाई पर उत्तर में होता है।`
      : (lat: number) =>
          `Polaris will be visible after sunset. It's always at your latitude (${Math.round(lat)}°) altitude in the north.`,
    instruction: lang === 'hi'
      ? (alt: number) =>
          `तारे के प्रतीक की ओर फोन घुमाएं, फिर क्षितिज से ${Math.round(alt)}° ऊपर देखें`
      : (alt: number) =>
          `Align your phone with the star symbol, then look ${Math.round(alt)}° above the horizon`,
    noLocation: lang === 'hi'
      ? 'स्थान डेटा उपलब्ध नहीं'
      : 'Location data unavailable',
    altitude: lang === 'hi' ? 'ऊँचाई' : 'Altitude',
    azimuth: lang === 'hi' ? 'दिगंश' : 'Azimuth',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-start overflow-y-auto"
      style={{ background: 'rgba(0,0,0,0.97)' }}
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
    >
      {/* ── Starfield background ─────────────────────────────────────────── */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
        style={{ zIndex: 0 }}
      >
        {STARS.map((star, i) => (
          <circle
            key={i}
            cx={`${star.x}%`}
            cy={`${star.y}%`}
            r={star.r}
            fill="white"
            opacity={star.opacity}
          />
        ))}
      </svg>

      {/* ── Close button ─────────────────────────────────────────────────── */}
      <button
        onClick={onClose}
        className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 active:bg-white/30"
        aria-label="Close"
      >
        <X size={22} />
      </button>

      {/* ── Title ────────────────────────────────────────────────────────── */}
      <h2 className="relative z-10 mt-14 mb-2 text-xl font-semibold tracking-wide text-white">
        {t.title}
      </h2>

      {/* ── Status message ───────────────────────────────────────────────── */}
      <p className="relative z-10 mb-6 max-w-xs px-4 text-center text-sm text-blue-200">
        {!location
          ? t.noLocation
          : !polaris
          ? t.noLocation
          : polaris.visible
          ? t.visible(polarisDirectionName, polaris.altitude)
          : t.notVisible(location.latitude)}
      </p>

      {/* ── Compass circle ───────────────────────────────────────────────── */}
      <div className="relative z-10" style={{ width: CIRCLE_SIZE, height: CIRCLE_SIZE }}>
        <svg
          width={CIRCLE_SIZE}
          height={CIRCLE_SIZE}
          viewBox={`0 0 ${CIRCLE_SIZE} ${CIRCLE_SIZE}`}
          aria-hidden="true"
        >
          {/* Outer ring */}
          <circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="none"
            stroke="rgba(255,255,255,0.15)"
            strokeWidth={1.5}
          />

          {/* Inner horizon ring */}
          <circle
            cx={cx}
            cy={cy}
            r={innerR}
            fill="rgba(0,20,60,0.4)"
            stroke="rgba(100,160,255,0.25)"
            strokeWidth={1}
          />

          {/* Cardinal direction labels (rotate with heading) */}
          {cardinals.map(({ label, angle }) => {
            const pos = polarToXY(cx, cy, outerR - 10, angle);
            return (
              <text
                key={label}
                x={pos.x}
                y={pos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={11}
                fontWeight="600"
                fill="rgba(255,255,255,0.55)"
                style={{ fontFamily: 'monospace' }}
              >
                {label}
              </text>
            );
          })}

          {/* Altitude arc — shows how high Polaris is */}
          {polaris && polaris.altitude > 1 && (
            <>
              {/* Dashed altitude reference ring */}
              <circle
                cx={cx}
                cy={cy}
                r={altitudeR}
                fill="none"
                stroke="rgba(100,200,255,0.2)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              {/* Line from centre to altitude marker */}
              <line
                x1={cx}
                y1={cy}
                x2={altArcPos.x}
                y2={altArcPos.y}
                stroke="rgba(100,200,255,0.3)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              {/* Altitude dot */}
              <circle
                cx={altArcPos.x}
                cy={altArcPos.y}
                r={4}
                fill="rgba(100,200,255,0.5)"
              />
            </>
          )}

          {/* Polaris star marker */}
          {polaris && (
            <>
              {/* Glow */}
              <circle
                cx={starPos.x}
                cy={starPos.y}
                r={14}
                fill={
                  polaris.visible
                    ? 'rgba(255,255,220,0.1)'
                    : 'rgba(180,180,220,0.08)'
                }
              />
              {/* ✦ rendered as text */}
              <text
                x={starPos.x}
                y={starPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={polaris.visible ? 22 : 16}
                fill={polaris.visible ? '#fffde0' : 'rgba(200,200,255,0.5)'}
                style={{ userSelect: 'none' }}
              >
                ✦
              </text>

              {/* Thin line from centre to star */}
              <line
                x1={cx}
                y1={cy}
                x2={starPos.x}
                y2={starPos.y}
                stroke="rgba(255,255,200,0.15)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            </>
          )}

          {/* Centre dot */}
          <circle cx={cx} cy={cy} r={3} fill="rgba(255,255,255,0.4)" />
        </svg>
      </div>

      {/* ── Stats row ────────────────────────────────────────────────────── */}
      {polaris && (
        <div className="relative z-10 mt-4 flex gap-6">
          <div className="flex flex-col items-center">
            <span className="text-xs text-blue-300 opacity-70">{t.altitude}</span>
            <span className="text-lg font-mono font-semibold text-white">
              {Math.round(polaris.altitude)}°
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-xs text-blue-300 opacity-70">{t.azimuth}</span>
            <span className="text-lg font-mono font-semibold text-white">
              {Math.round(polaris.azimuth)}°
            </span>
          </div>
        </div>
      )}

      {/* ── Instruction ──────────────────────────────────────────────────── */}
      {polaris && polaris.visible && (
        <p className="relative z-10 mt-5 max-w-xs px-6 text-center text-sm text-blue-100 opacity-80">
          {t.instruction(polaris.altitude)}
        </p>
      )}

      {/* Bottom padding */}
      <div className="h-12" />
    </div>
  );
};

export default NightSkyOverlay;
