import SunCalc from 'suncalc';

/** Polaris J2000 coordinates */
const POLARIS_RA_DEG = 37.95; // 2h 31m 48s in degrees
const POLARIS_DEC_DEG = 89.264;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Get Local Sidereal Time in degrees for a given longitude and date.
 * Accurate to ~0.1°.
 */
export function getLocalSiderealTime(longitude: number, date: Date): number {
  const JD = date.getTime() / 86400000 + 2440587.5;
  const T = (JD - 2451545.0) / 36525;
  let lst =
    100.4606184 +
    36000.77004 * T +
    longitude +
    0.000387933 * T * T;
  // Normalize to 0-360°
  lst = ((lst % 360) + 360) % 360;
  return lst;
}

/**
 * Calculate Polaris altitude and azimuth for a given location and time.
 *
 * Polaris altitude ≈ observer's latitude (true for practical purposes).
 * Azimuth ≈ true north (0°) with small correction based on Local Hour Angle.
 */
export function getPolarisPosition(
  latitude: number,
  longitude: number,
  date: Date
): { altitude: number; azimuth: number; visible: boolean } {
  const lst = getLocalSiderealTime(longitude, date);
  const HA = ((lst - POLARIS_RA_DEG) % 360 + 360) % 360; // Hour Angle in degrees

  const lat = toRad(latitude);
  const dec = toRad(POLARIS_DEC_DEG);
  const ha = toRad(HA);

  // Altitude
  const sinAlt =
    Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
  const altRad = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const altitude = toDeg(altRad);

  // Azimuth
  const cosAlt = Math.cos(altRad);
  let azimuth = 0;

  if (cosAlt > 1e-10) {
    const sinAz = (-Math.cos(dec) * Math.sin(ha)) / cosAlt;
    const cosAz = (Math.sin(dec) - Math.sin(altRad) * Math.sin(lat)) / (cosAlt * Math.cos(lat));
    azimuth = toDeg(Math.atan2(sinAz, cosAz));
    azimuth = ((azimuth % 360) + 360) % 360;
  }

  const visible = isPolarisVisible(latitude, longitude, date);

  return { altitude, azimuth, visible };
}

/**
 * Whether Polaris is visible — sun must be below −5° altitude (civil twilight ended).
 */
export function isPolarisVisible(
  latitude: number,
  longitude: number,
  date: Date
): boolean {
  const sunPos = SunCalc.getPosition(date, latitude, longitude);
  // Sun below -5° civil twilight threshold (−5° ≈ −0.0873 rad)
  return sunPos.altitude < -0.0873;
}
