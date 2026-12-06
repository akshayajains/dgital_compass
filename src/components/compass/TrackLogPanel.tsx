import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  Play,
  Square,
  Trash2,
  ChevronDown,
  ChevronUp,
  Navigation,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTrackLog, TrackPoint, TrackLog } from '@/hooks/useTrackLog';
import type { AppThemePalette } from '@/lib/themePalettes';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface TrackLogPanelProps {
  currentHeading: number | null;
  location: {
    latitude: number;
    longitude: number;
    altitude?: number;
    accuracy?: number;
  } | null;
  language: string;
  theme: string;
  palette: AppThemePalette;
  onClose: () => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDuration(startMs: number, endMs: number): string {
  const totalSec = Math.floor((endMs - startMs) / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function headingLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

// ---------------------------------------------------------------------------
// Mini SVG trail (200×200, north-up)
// ---------------------------------------------------------------------------

interface MiniTrailProps {
  points: TrackPoint[];
}

function MiniTrail({ points }: MiniTrailProps) {
  const SIZE = 200;
  const PAD = 10;
  const INNER = SIZE - 2 * PAD;

  if (points.length === 0) return null;

  // Normalize lat/lon to SVG coordinates
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);

  // Avoid divide-by-zero when all points are the same location
  const latRange = maxLat - minLat || 1e-6;
  const lonRange = maxLon - minLon || 1e-6;

  // Preserve aspect ratio by using the larger range for both axes
  const scale = INNER / Math.max(latRange, lonRange);

  // Center within the available inner area
  const latOffset = (INNER - latRange * scale) / 2;
  const lonOffset = (INNER - lonRange * scale) / 2;

  // North is up: lat increases upward, so invert Y
  const toX = (lon: number) => PAD + lonOffset + (lon - minLon) * scale;
  const toY = (lat: number) => SIZE - PAD - latOffset - (lat - minLat) * scale;

  // Use at most the last 50 points
  const tail = points.slice(-50);

  const polylinePoints = tail.map((p) => `${toX(p.lon)},${toY(p.lat)}`).join(' ');
  const start = tail[0];
  const end = tail[tail.length - 1];

  return (
    <div className="flex justify-center mt-3">
      <svg
        width={SIZE}
        height={SIZE}
        className="rounded-lg border border-slate-700 bg-slate-900"
        aria-label="Track trail"
      >
        {/* Compass rose hint */}
        <text x={SIZE / 2} y={14} textAnchor="middle" className="fill-slate-500" fontSize={10}>
          N
        </text>

        {/* Trail polyline */}
        {tail.length > 1 && (
          <polyline
            points={polylinePoints}
            fill="none"
            stroke="cyan"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Start dot (green) */}
        <circle cx={toX(start.lon)} cy={toY(start.lat)} r={4} fill="#22c55e" />

        {/* End / current dot (red) */}
        {tail.length > 1 && (
          <circle cx={toX(end.lon)} cy={toY(end.lat)} r={5} fill="#ef4444" />
        )}
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Individual saved track row
// ---------------------------------------------------------------------------

interface TrackRowProps {
  track: TrackLog;
  onDelete: (id: string) => void;
}

function TrackRow({ track, onDelete }: TrackRowProps) {
  const [expanded, setExpanded] = useState(false);

  const firstPoint = track.points[0];
  const lastPoint = track.points[track.points.length - 1] ?? track.points[0];

  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900 p-3 space-y-2">
      {/* Row header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white truncate">{track.name}</p>
          <p className="text-xs text-slate-400 mt-0.5">{formatDate(track.startTime)}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {/* Expand / collapse */}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            aria-label={expanded ? 'Collapse track' : 'Expand track'}
          >
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {/* Delete */}
          <button
            onClick={() => onDelete(track.id)}
            className="p-1.5 rounded-lg text-red-500 hover:text-red-400 hover:bg-slate-700 transition-colors"
            aria-label="Delete track"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Summary pills */}
      <div className="flex flex-wrap gap-2">
        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-xs text-slate-300">
          {track.totalDistanceKm < 1
            ? `${(track.totalDistanceKm * 1000).toFixed(0)} m`
            : `${track.totalDistanceKm.toFixed(2)} km`}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-xs text-slate-300">
          {track.points.length} pts
        </span>
        {track.endTime && (
          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-xs text-slate-300">
            {formatDuration(track.startTime, track.endTime)}
          </span>
        )}
      </div>

      {/* Expanded details */}
      {expanded && (
        <div className="pt-1 space-y-1 border-t border-slate-700">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Navigation size={12} className="text-green-400" />
            <span>
              Start: {firstPoint.lat.toFixed(5)}, {firstPoint.lon.toFixed(5)} —{' '}
              <span className="text-white">
                {firstPoint.heading.toFixed(0)}° {headingLabel(firstPoint.heading)}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Navigation size={12} className="text-red-400" />
            <span>
              End: {lastPoint.lat.toFixed(5)}, {lastPoint.lon.toFixed(5)} —{' '}
              <span className="text-white">
                {lastPoint.heading.toFixed(0)}° {headingLabel(lastPoint.heading)}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <MapPin size={12} className="text-cyan-400" />
            <span>
              Avg heading:{' '}
              <span className="text-white">
                {track.avgHeading.toFixed(0)}° {headingLabel(track.avgHeading)}
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Elapsed timer (live counter while recording)
// ---------------------------------------------------------------------------

function useElapsed(startTime: number | null): string {
  const [elapsed, setElapsed] = useState('0s');

  useEffect(() => {
    if (startTime === null) return;
    const id = setInterval(() => {
      setElapsed(formatDuration(startTime, Date.now()));
    }, 1000);
    return () => clearInterval(id);
  }, [startTime]);

  return elapsed;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function TrackLogPanel({
  currentHeading,
  location,
  onClose,
}: TrackLogPanelProps) {
  const {
    isRecording,
    currentTrack,
    savedTracks,
    startRecording,
    stopRecording,
    addPoint,
    deleteTrack,
  } = useTrackLog();

  const recordingStartTime = isRecording && currentTrack.length > 0
    ? currentTrack[0].timestamp
    : null;

  const elapsed = useElapsed(recordingStartTime);

  const currentDistanceKm = (() => {
    if (currentTrack.length < 2) return 0;
    let d = 0;
    for (let i = 1; i < currentTrack.length; i++) {
      const a = currentTrack[i - 1];
      const b = currentTrack[i];
      const dLat = ((b.lat - a.lat) * Math.PI) / 180;
      const dLon = ((b.lon - a.lon) * Math.PI) / 180;
      const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((a.lat * Math.PI) / 180) *
          Math.cos((b.lat * Math.PI) / 180) *
          Math.sin(dLon / 2) ** 2;
      d += 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    }
    return d;
  })();

  // Feed new GPS fixes into the track log
  useEffect(() => {
    if (!location || currentHeading === null) return;
    addPoint(
      location.latitude,
      location.longitude,
      currentHeading,
      location.altitude,
      location.accuracy,
    );
  }, [location, currentHeading, addPoint]);

  // Stop-recording name prompt state
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [trackName, setTrackName] = useState('');
  const nameInputRef = useRef<HTMLInputElement>(null);

  function handleStopClick() {
    setTrackName(`Track ${new Date().toLocaleString()}`);
    setShowNamePrompt(true);
    setTimeout(() => nameInputRef.current?.select(), 50);
  }

  function handleConfirmStop() {
    stopRecording(trackName.trim() || undefined);
    setShowNamePrompt(false);
  }

  function handleCancelStop() {
    setShowNamePrompt(false);
  }

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col bg-slate-950 text-white',
        'animate-in slide-in-from-bottom duration-300',
      )}
    >
      {/* ------------------------------------------------------------------ */}
      {/* Header                                                              */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 shrink-0">
        <div className="flex items-center gap-2">
          <MapPin size={18} className="text-cyan-400" />
          <h2 className="text-base font-semibold tracking-tight">GPS Track Log</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Close panel"
        >
          <X size={20} />
        </button>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Scrollable body                                                     */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">

        {/* Recording controls */}
        <div className="space-y-3">
          {!isRecording ? (
            <button
              onClick={startRecording}
              className={cn(
                'w-full flex items-center justify-center gap-2 py-3 rounded-xl',
                'bg-green-600 hover:bg-green-500 active:bg-green-700',
                'text-white font-semibold text-sm transition-colors',
              )}
            >
              <Play size={18} className="fill-white" />
              Start Recording
            </button>
          ) : (
            <>
              {/* Live stats bar */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-slate-900 border border-slate-700 p-2 text-center">
                  <p className="text-xs text-slate-400">Time</p>
                  <p className="text-sm font-semibold text-white tabular-nums">{elapsed}</p>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-700 p-2 text-center">
                  <p className="text-xs text-slate-400">Points</p>
                  <p className="text-sm font-semibold text-white tabular-nums">
                    {currentTrack.length}
                  </p>
                </div>
                <div className="rounded-lg bg-slate-900 border border-slate-700 p-2 text-center">
                  <p className="text-xs text-slate-400">Distance</p>
                  <p className="text-sm font-semibold text-white tabular-nums">
                    {currentDistanceKm < 1
                      ? `${(currentDistanceKm * 1000).toFixed(0)} m`
                      : `${currentDistanceKm.toFixed(2)} km`}
                  </p>
                </div>
              </div>

              {/* Stop button */}
              <button
                onClick={handleStopClick}
                className={cn(
                  'w-full flex items-center justify-center gap-2 py-3 rounded-xl',
                  'bg-red-600 hover:bg-red-500 active:bg-red-700',
                  'text-white font-semibold text-sm transition-colors',
                  'animate-pulse',
                )}
              >
                <Square size={16} className="fill-white" />
                Stop Recording
              </button>

              {/* Mini trail */}
              {currentTrack.length > 0 && <MiniTrail points={currentTrack} />}
            </>
          )}

          {/* Name prompt modal (inline) */}
          {showNamePrompt && (
            <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-3">
              <p className="text-sm font-medium text-white">Save track as…</p>
              <input
                ref={nameInputRef}
                type="text"
                value={trackName}
                onChange={(e) => setTrackName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleConfirmStop()}
                className={cn(
                  'w-full rounded-lg border border-slate-600 bg-slate-800',
                  'px-3 py-2 text-sm text-white placeholder-slate-500',
                  'focus:outline-none focus:ring-1 focus:ring-cyan-500',
                )}
                placeholder="Track name"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleConfirmStop}
                  className="flex-1 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold transition-colors"
                >
                  Save
                </button>
                <button
                  onClick={handleCancelStop}
                  className="flex-1 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="border-t border-slate-800" />

        {/* Saved tracks list */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            Saved Tracks
          </h3>

          {savedTracks.length === 0 ? (
            /* Empty state */
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500">
              <Navigation size={40} className="opacity-30" />
              <p className="text-sm text-center">Start your first track</p>
            </div>
          ) : (
            /* Track list (newest first) */
            [...savedTracks].reverse().map((track) => (
              <TrackRow key={track.id} track={track} onDelete={deleteTrack} />
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default TrackLogPanel;
