const CODES_16: string[] = [
  'N', 'NNE', 'NE', 'ENE',
  'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW',
  'W', 'WNW', 'NW', 'NNW',
];

const NAMES_EN_16: string[] = [
  'North', 'North-Northeast', 'Northeast', 'East-Northeast',
  'East', 'East-Southeast', 'Southeast', 'South-Southeast',
  'South', 'South-Southwest', 'Southwest', 'West-Southwest',
  'West', 'West-Northwest', 'Northwest', 'North-Northwest',
];

const NAMES_HI_16: string[] = [
  'उत्तर',
  'उत्तर-उत्तरपूर्व',
  'उत्तरपूर्व',
  'पूर्व-उत्तरपूर्व',
  'पूर्व',
  'पूर्व-दक्षिणपूर्व',
  'दक्षिणपूर्व',
  'दक्षिण-दक्षिणपूर्व',
  'दक्षिण',
  'दक्षिण-दक्षिणपश्चिम',
  'दक्षिणपश्चिम',
  'पश्चिम-दक्षिणपश्चिम',
  'पश्चिम',
  'पश्चिम-उत्तरपश्चिम',
  'उत्तरपश्चिम',
  'उत्तर-उत्तरपश्चिम',
];

const CODES_8: string[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const NAMES_EN_8: string[] = [
  'North', 'Northeast', 'East', 'Southeast',
  'South', 'Southwest', 'West', 'Northwest',
];

const NAMES_HI_8: string[] = [
  'उत्तर', 'उत्तरपूर्व', 'पूर्व', 'दक्षिणपूर्व',
  'दक्षिण', 'दक्षिणपश्चिम', 'पश्चिम', 'उत्तरपश्चिम',
];

function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Get 16-point (or 8-point) cardinal direction name from degrees.
 * @param deg - heading in degrees 0–360
 * @param language - 'en' or 'hi'
 * @param precision - '8' for 8-point, '16' for 16-point (default)
 */
export function getCardinalName(
  deg: number,
  language: 'en' | 'hi',
  precision: '8' | '16' = '16'
): string {
  const normalized = normalizeAngle(deg);

  if (precision === '8') {
    // Each sector is 45°; offset by half-sector (22.5°) so N is centered at 0°
    const index = Math.round(normalized / 45) % 8;
    return language === 'hi' ? NAMES_HI_8[index] : NAMES_EN_8[index];
  }

  // 16-point: each sector is 22.5°; offset by half-sector (11.25°)
  const index = Math.round(normalized / 22.5) % 16;
  return language === 'hi' ? NAMES_HI_16[index] : NAMES_EN_16[index];
}

/**
 * Get 16-point (or 8-point) cardinal code from degrees (e.g. 'NNE', 'ENE').
 * @param deg - heading in degrees 0–360
 * @param precision - '8' for 8-point, '16' for 16-point (default)
 */
export function getCardinalCode(deg: number, precision: '8' | '16' = '16'): string {
  const normalized = normalizeAngle(deg);

  if (precision === '8') {
    const index = Math.round(normalized / 45) % 8;
    return CODES_8[index];
  }

  const index = Math.round(normalized / 22.5) % 16;
  return CODES_16[index];
}
