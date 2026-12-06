import { useState, useRef, useCallback, useEffect } from 'react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface TrackPoint {
  id: number;
  timestamp: number;
  lat: number;
  lon: number;
  heading: number;    // degrees 0-360
  altitude?: number;  // metres
  accuracy?: number;  // metres
}

export interface TrackLog {
  id: string;             // Date.now().toString(36)
  name: string;
  startTime: number;
  endTime?: number;
  points: TrackPoint[];
  totalDistanceKm: number;
  avgHeading: number;
}

// ---------------------------------------------------------------------------
// Utility: Haversine distance (km)
// ---------------------------------------------------------------------------

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ---------------------------------------------------------------------------
// Utility: Circular mean heading (degrees)
// ---------------------------------------------------------------------------

function circularMeanHeading(headings: number[]): number {
  if (headings.length === 0) return 0;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  let sinSum = 0;
  let cosSum = 0;
  for (const h of headings) {
    sinSum += Math.sin(toRad(h));
    cosSum += Math.cos(toRad(h));
  }
  const mean = toDeg(Math.atan2(sinSum / headings.length, cosSum / headings.length));
  return (mean + 360) % 360;
}

// ---------------------------------------------------------------------------
// Utility: Compute total distance for a point array
// ---------------------------------------------------------------------------

function computeTotalDistanceKm(points: TrackPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineKm(
      points[i - 1].lat,
      points[i - 1].lon,
      points[i].lat,
      points[i].lon,
    );
  }
  return total;
}

// ---------------------------------------------------------------------------
// localStorage keys & helpers
// ---------------------------------------------------------------------------

const STORAGE_KEY_TRACKS = 'compass.track_logs';
const STORAGE_KEY_RECORDING = 'compass.track_recording';
const MAX_TRACKS = 10;

function loadSavedTracks(): TrackLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TRACKS);
    if (!raw) return [];
    return JSON.parse(raw) as TrackLog[];
  } catch {
    return [];
  }
}

function persistSavedTracks(tracks: TrackLog[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_TRACKS, JSON.stringify(tracks));
  } catch {
    // quota exceeded – nothing we can do
  }
}

function loadRecordingState(): { isRecording: boolean; currentTrack: TrackPoint[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RECORDING);
    if (!raw) return { isRecording: false, currentTrack: [] };
    return JSON.parse(raw) as { isRecording: boolean; currentTrack: TrackPoint[] };
  } catch {
    return { isRecording: false, currentTrack: [] };
  }
}

function persistRecordingState(isRecording: boolean, currentTrack: TrackPoint[]): void {
  try {
    localStorage.setItem(
      STORAGE_KEY_RECORDING,
      JSON.stringify({ isRecording, currentTrack }),
    );
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

const MIN_DISTANCE_KM = 0.003; // 3 metres
const MAX_INTERVAL_MS = 30_000; // 30 seconds

export function useTrackLog(): {
  isRecording: boolean;
  currentTrack: TrackPoint[];
  savedTracks: TrackLog[];
  startRecording: () => void;
  stopRecording: (name?: string) => void;
  addPoint: (
    lat: number,
    lon: number,
    heading: number,
    altitude?: number,
    accuracy?: number,
  ) => void;
  deleteTrack: (id: string) => void;
  clearCurrentTrack: () => void;
} {
  // Initialise from localStorage so hot-reload in dev mode is seamless
  const [isRecording, setIsRecording] = useState<boolean>(
    () => loadRecordingState().isRecording,
  );
  const [currentTrack, setCurrentTrack] = useState<TrackPoint[]>(
    () => loadRecordingState().currentTrack,
  );
  const [savedTracks, setSavedTracks] = useState<TrackLog[]>(loadSavedTracks);

  // Keep a stable ref to the latest currentTrack for use inside addPoint
  const currentTrackRef = useRef<TrackPoint[]>(currentTrack);
  const isRecordingRef = useRef<boolean>(isRecording);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  // Persist recording state whenever it changes
  useEffect(() => {
    persistRecordingState(isRecording, currentTrack);
  }, [isRecording, currentTrack]);

  // ---------------------------------------------------------------------------
  // startRecording
  // ---------------------------------------------------------------------------
  const startRecording = useCallback(() => {
    setIsRecording(true);
    setCurrentTrack([]);
  }, []);

  // ---------------------------------------------------------------------------
  // stopRecording
  // ---------------------------------------------------------------------------
  const stopRecording = useCallback(
    (name?: string) => {
      setIsRecording(false);

      setCurrentTrack((track) => {
        if (track.length === 0) return track;

        const totalDistanceKm = computeTotalDistanceKm(track);
        const avgHeading = circularMeanHeading(track.map((p) => p.heading));

        const log: TrackLog = {
          id: Date.now().toString(36),
          name: name ?? `Track ${new Date().toLocaleString()}`,
          startTime: track[0].timestamp,
          endTime: track[track.length - 1].timestamp,
          points: track,
          totalDistanceKm,
          avgHeading,
        };

        setSavedTracks((prev) => {
          let next = [...prev, log];
          // Enforce max-10 limit: drop oldest first
          if (next.length > MAX_TRACKS) {
            next = next.slice(next.length - MAX_TRACKS);
          }
          persistSavedTracks(next);
          return next;
        });

        return []; // reset current track
      });
    },
    [],
  );

  // ---------------------------------------------------------------------------
  // addPoint (with debounce: ≥3 m moved OR ≥30 s elapsed)
  // ---------------------------------------------------------------------------
  const addPoint = useCallback(
    (
      lat: number,
      lon: number,
      heading: number,
      altitude?: number,
      accuracy?: number,
    ) => {
      if (!isRecordingRef.current) return;

      setCurrentTrack((prev) => {
        const now = Date.now();

        if (prev.length > 0) {
          const last = prev[prev.length - 1];
          const distKm = haversineKm(last.lat, last.lon, lat, lon);
          const elapsed = now - last.timestamp;

          // Skip if too close and not enough time has passed
          if (distKm < MIN_DISTANCE_KM && elapsed < MAX_INTERVAL_MS) {
            return prev;
          }
        }

        const point: TrackPoint = {
          id: prev.length,
          timestamp: now,
          lat,
          lon,
          heading,
          altitude,
          accuracy,
        };

        return [...prev, point];
      });
    },
    [],
  );

  // ---------------------------------------------------------------------------
  // deleteTrack
  // ---------------------------------------------------------------------------
  const deleteTrack = useCallback((id: string) => {
    setSavedTracks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      persistSavedTracks(next);
      return next;
    });
  }, []);

  // ---------------------------------------------------------------------------
  // clearCurrentTrack
  // ---------------------------------------------------------------------------
  const clearCurrentTrack = useCallback(() => {
    setCurrentTrack([]);
  }, []);

  return {
    isRecording,
    currentTrack,
    savedTracks,
    startRecording,
    stopRecording,
    addPoint,
    deleteTrack,
    clearCurrentTrack,
  };
}
