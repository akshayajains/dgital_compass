import { useState, useEffect } from 'react';

export interface KpData {
  kp: number;
  level: 'quiet' | 'unsettled' | 'active' | 'storm' | 'severe';
  lastFetched: number;
}

const CACHE_KEY = 'compass.kp_cache';
const CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours in ms
const NOAA_URL = 'https://services.swpc.noaa.gov/json/planetary_k_index_1m.json';

function getLevel(kp: number): KpData['level'] {
  if (kp < 2) return 'quiet';
  if (kp < 3) return 'unsettled';
  if (kp < 5) return 'active';
  if (kp < 7) return 'storm';
  return 'severe';
}

function readCache(): KpData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as KpData;
  } catch {
    return null;
  }
}

function writeCache(data: KpData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

function isCacheFresh(data: KpData): boolean {
  return Date.now() - data.lastFetched < CACHE_TTL;
}

export function useKpIndex(): {
  kpData: KpData | null;
  isStorm: boolean;
  stormMessage: { en: string; hi: string } | null;
} {
  const [kpData, setKpData] = useState<KpData | null>(() => {
    const cached = readCache();
    return cached ?? null;
  });

  useEffect(() => {
    const cached = readCache();
    if (cached && isCacheFresh(cached)) {
      setKpData(cached);
      return;
    }

    let cancelled = false;

    async function fetchKp() {
      try {
        const res = await fetch(NOAA_URL);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();

        if (!Array.isArray(json) || json.length === 0) {
          throw new Error('Unexpected NOAA response shape');
        }

        const last = json[json.length - 1];
        const kp = Number(last[1]);

        if (Number.isNaN(kp)) throw new Error('kp_index is not a number');

        const data: KpData = {
          kp,
          level: getLevel(kp),
          lastFetched: Date.now(),
        };

        writeCache(data);
        if (!cancelled) setKpData(data);
      } catch {
        // On error, fall back to cached data (even if stale) — already set in initial state
        const stale = readCache();
        if (!cancelled && stale) setKpData(stale);
      }
    }

    fetchKp();
    return () => { cancelled = true; };
  }, []);

  const isStorm = (kpData?.kp ?? 0) >= 5;

  const stormMessage = isStorm && kpData
    ? {
        en: `Geomagnetic storm active (Kp=${kpData.kp}) — compass accuracy reduced`,
        hi: `भूचुंबकीय तूफान सक्रिय (Kp=${kpData.kp}) — कंपास सटीकता कम हो सकती है`,
      }
    : null;

  return { kpData, isStorm, stormMessage };
}
