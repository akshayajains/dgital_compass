import React, { useState, useEffect, useCallback } from 'react';
import { Bookmark, Trash2, Check, X, Plus, Navigation } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BearingMemoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentHeading: number | null;
  language: string;
  theme: string;
  palette: any;
  onSetActiveBearing: (angle: number, label: string) => void;
}

interface SavedBearing {
  id: string;
  angle: number;
  label: string;
  color: string;
  savedAt: number;
}

const STORAGE_KEY = 'compass.bearing_memory';
const MAX_BEARINGS = 10;

const COLOR_ROTATION = [
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#06B6D4',
  '#3B82F6',
  '#8B5CF6',
  '#EC4899',
];

function getCardinalLabel(angle: number): string {
  const normalized = ((angle % 360) + 360) % 360;
  const directions = [
    { label: 'North',     min: 0,    max: 22.5  },
    { label: 'NE',        min: 22.5, max: 67.5  },
    { label: 'East',      min: 67.5, max: 112.5 },
    { label: 'SE',        min: 112.5,max: 157.5 },
    { label: 'South',     min: 157.5,max: 202.5 },
    { label: 'SW',        min: 202.5,max: 247.5 },
    { label: 'West',      min: 247.5,max: 292.5 },
    { label: 'NW',        min: 292.5,max: 337.5 },
    { label: 'North',     min: 337.5,max: 360   },
  ];
  const match = directions.find(d => normalized >= d.min && normalized < d.max);
  const cardinal = match?.label ?? 'North';
  return `${cardinal} ${Math.round(normalized)}°`;
}

function loadBearings(): SavedBearing[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SavedBearing[];
  } catch {
    return [];
  }
}

function saveBearings(bearings: SavedBearing[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bearings));
  } catch {
    // ignore
  }
}

export default function BearingMemoryPanel({
  isOpen,
  onClose,
  currentHeading,
  language,
  theme,
  palette,
  onSetActiveBearing,
}: BearingMemoryPanelProps) {
  const [bearings, setBearings] = useState<SavedBearing[]>([]);
  const [activeBearingId, setActiveBearingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [labelInput, setLabelInput] = useState('');

  // Load from storage on mount
  useEffect(() => {
    setBearings(loadBearings());
  }, []);

  // Sync to storage whenever bearings change
  useEffect(() => {
    saveBearings(bearings);
  }, [bearings]);

  // Reset save UI when panel closes
  useEffect(() => {
    if (!isOpen) setIsSaving(false);
  }, [isOpen]);

  // Pre-fill label whenever save UI opens
  const openSaveUI = useCallback(() => {
    const angle = currentHeading ?? 0;
    setLabelInput(getCardinalLabel(angle));
    setIsSaving(true);
  }, [currentHeading]);

  const confirmSave = useCallback(() => {
    const angle = currentHeading ?? 0;
    const colorIndex = bearings.length % COLOR_ROTATION.length;
    const newBearing: SavedBearing = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      angle,
      label: labelInput.trim() || getCardinalLabel(angle),
      color: COLOR_ROTATION[colorIndex],
      savedAt: Date.now(),
    };

    setBearings(prev => {
      const updated = [...prev, newBearing];
      // Drop oldest if over limit
      if (updated.length > MAX_BEARINGS) {
        updated.sort((a, b) => a.savedAt - b.savedAt);
        return updated.slice(updated.length - MAX_BEARINGS);
      }
      return updated;
    });

    setIsSaving(false);
    setLabelInput('');
  }, [currentHeading, bearings.length, labelInput]);

  const cancelSave = useCallback(() => {
    setIsSaving(false);
    setLabelInput('');
  }, []);

  const deleteBearing = useCallback((id: string) => {
    setBearings(prev => prev.filter(b => b.id !== id));
    setActiveBearingId(prev => (prev === id ? null : prev));
  }, []);

  const activateBearing = useCallback((bearing: SavedBearing) => {
    setActiveBearingId(bearing.id);
    onSetActiveBearing(bearing.angle, bearing.label);
  }, [onSetActiveBearing]);

  const sortedBearings = [...bearings].sort((a, b) => b.savedAt - a.savedAt);

  return (
    <>
      {/* Backdrop */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/60 transition-opacity duration-300',
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={cn(
          'fixed bottom-0 left-0 right-0 z-50 flex flex-col',
          'bg-slate-950 border-t border-slate-700 rounded-t-2xl',
          'transition-transform duration-300 ease-out',
          'max-h-[85vh]',
          isOpen ? 'translate-y-0' : 'translate-y-full'
        )}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-blue-400" />
            <span className="text-white font-semibold text-base">Bearing Memory</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current heading pill */}
        <div className="px-5 pb-3">
          <div className="inline-flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-full">
            <Navigation className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-xs text-slate-300 font-mono">
              {currentHeading !== null
                ? `${Math.round(currentHeading)}°`
                : '—'}
            </span>
            <span className="text-xs text-slate-500">current heading</span>
          </div>
        </div>

        {/* Save button / inline save form */}
        <div className="px-5 pb-4">
          {!isSaving ? (
            <button
              onClick={openSaveUI}
              disabled={currentHeading === null}
              className={cn(
                'w-full flex items-center justify-center gap-2',
                'py-2.5 rounded-xl border border-dashed border-slate-600',
                'text-sm text-slate-400 hover:text-white hover:border-slate-500',
                'hover:bg-slate-800/50 transition-all',
                currentHeading === null && 'opacity-40 cursor-not-allowed'
              )}
            >
              <Plus className="w-4 h-4" />
              Save Current Bearing
            </button>
          ) : (
            <div className="flex gap-2 items-center">
              <input
                autoFocus
                type="text"
                value={labelInput}
                onChange={e => setLabelInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') confirmSave();
                  if (e.key === 'Escape') cancelSave();
                }}
                placeholder="Label…"
                className={cn(
                  'flex-1 bg-slate-800 border border-slate-600 rounded-lg',
                  'px-3 py-2 text-sm text-white placeholder-slate-500',
                  'focus:outline-none focus:border-blue-500'
                )}
              />
              <button
                onClick={confirmSave}
                className="p-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={cancelSave}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Bearing list */}
        <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-2">
          {sortedBearings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-slate-500 text-sm text-center">
              <Bookmark className="w-8 h-8 mb-3 opacity-30" />
              <p>No saved bearings.</p>
              <p className="text-xs mt-1">Save your first bearing above.</p>
            </div>
          ) : (
            sortedBearings.map(bearing => {
              const isActive = activeBearingId === bearing.id;
              return (
                <div
                  key={bearing.id}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3 rounded-xl transition-colors',
                    isActive
                      ? 'bg-slate-800 border border-slate-600'
                      : 'bg-slate-900 border border-slate-800 hover:bg-slate-800/60'
                  )}
                >
                  {/* Color dot */}
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: bearing.color }}
                  />

                  {/* Angle + label */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="text-white font-bold font-mono text-sm">
                        {Math.round(bearing.angle)}°
                      </span>
                      <span className="text-slate-400 text-xs truncate">
                        {bearing.label}
                      </span>
                    </div>
                  </div>

                  {/* Activate button */}
                  <button
                    onClick={() => activateBearing(bearing)}
                    className={cn(
                      'flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                      isActive
                        ? 'bg-green-600/20 text-green-400 border border-green-600/30'
                        : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                    )}
                  >
                    {isActive ? (
                      <>
                        <Check className="w-3 h-3" />
                        Active
                      </>
                    ) : (
                      'Activate'
                    )}
                  </button>

                  {/* Delete button */}
                  <button
                    onClick={() => deleteBearing(bearing.id)}
                    className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-400/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
