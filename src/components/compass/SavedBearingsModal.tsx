import React, { useState } from 'react';
import { Bookmark, Target, Trash2, X, Plus, Compass } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { toast } from 'sonner';

export interface SavedBearing {
  id: string;
  name: string;
  deg: number;
  direction: string;
  pada?: string;
  createdAt: number;
}

interface SavedBearingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDeg: number;
  currentDirection: string;
  currentPada?: string;
  savedBearings: SavedBearing[];
  onSaveBearing: (bearing: SavedBearing) => void;
  onDeleteBearing: (id: string) => void;
  onSelectTarget: (deg: number, name: string) => void;
  language: string;
  theme: string;
}

export const SavedBearingsModal: React.FC<SavedBearingsModalProps> = ({
  isOpen,
  onClose,
  currentDeg,
  currentDirection,
  currentPada,
  savedBearings,
  onSaveBearing,
  onDeleteBearing,
  onSelectTarget,
  language,
  theme
}) => {
  const isHi = language === 'hi';
  const isLight = theme === 'light';
  const [label, setLabel] = useState('');

  if (!isOpen) return null;

  const quickPresets = isHi
    ? ['मुख्य द्वार', 'पूजा घर', 'रसोईघर', 'प्लॉट गेट', 'पार्किंग']
    : ['Main Door', 'Pooja Room', 'Kitchen', 'Plot Gate', 'Parking'];

  const handleSave = (customName?: string) => {
    const finalName = (customName ?? label).trim() || `${currentDirection} (${Math.round(currentDeg)}°)`;
    const entry: SavedBearing = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: finalName,
      deg: Math.round(currentDeg),
      direction: currentDirection,
      pada: currentPada,
      createdAt: Date.now()
    };
    onSaveBearing(entry);
    setLabel('');
    try { Haptics.impact({ style: ImpactStyle.Medium }); } catch {}
    toast.success(isHi ? `"${finalName}" (${entry.deg}°) सहेजा गया!` : `Saved "${finalName}" (${entry.deg}°)!`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className={cn(
        "w-full max-w-sm p-4 sm:p-5 rounded-3xl border shadow-2xl flex flex-col gap-3.5 z-50 animate-in zoom-in-95 max-h-[88vh] overflow-y-auto",
        isLight ? "bg-white border-stone-200 text-stone-900" : "bg-[#1e1e1e] border-white/15 text-white"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-stone-200/50 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Bookmark className="w-5 h-5 text-amber-500" />
            <h3 className="text-sm font-black uppercase tracking-wider text-amber-500">
              {isHi ? 'सहेजी गई दिशाएं (Waypoints)' : 'Saved Bearings & Landmarks'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className={cn(
              "p-1.5 rounded-full transition-colors",
              isLight ? "bg-stone-100 hover:bg-stone-200 text-stone-800" : "hover:bg-white/10 text-stone-300"
            )}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Save Current Bearing Box */}
        <div className={cn(
          "p-3 rounded-2xl border flex flex-col gap-2.5",
          isLight ? "bg-amber-50/80 border-amber-200" : "bg-amber-500/10 border-amber-500/30"
        )}>
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-amber-500" />
              <span>{isHi ? 'वर्तमान दिशा:' : 'Current Heading:'}</span>
            </span>
            <span className="font-mono font-black text-amber-600 dark:text-amber-400">
              {Math.round(currentDeg)}° {currentDirection}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={isHi ? 'नाम लिखें (जैसे: मुख्य द्वार)...' : 'Label (e.g. Main Door)...'}
              maxLength={32}
              className={cn(
                "flex-1 px-3 py-1.5 rounded-xl border text-xs font-semibold outline-none",
                isLight
                  ? "bg-white border-stone-300 text-stone-900 placeholder:text-stone-400"
                  : "bg-black/40 border-white/15 text-white placeholder:text-stone-400"
              )}
            />
            <button
              onClick={() => handleSave()}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-stone-950 font-black text-xs uppercase flex items-center gap-1 shadow-sm active:scale-95 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isHi ? 'सहेजें' : 'Save'}</span>
            </button>
          </div>

          {/* Quick Label Presets */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {quickPresets.map((preset) => (
              <button
                key={preset}
                onClick={() => handleSave(preset)}
                className={cn(
                  "px-2 py-0.5 rounded-lg text-[10.5px] font-bold border transition-all active:scale-95",
                  isLight
                    ? "bg-white border-amber-300 text-amber-900 hover:bg-amber-100"
                    : "bg-black/30 border-white/15 text-stone-200 hover:bg-white/10"
                )}
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Saved List */}
        <div className="flex flex-col gap-2">
          {savedBearings.length === 0 ? (
            <p className={cn("text-xs text-center py-6 opacity-75", isLight ? "text-stone-500" : "text-stone-400")}>
              {isHi
                ? 'अभी कोई दिशा सहेजी नहीं गई है। ऊपर से अपनी पहली दिशा सहेजें!'
                : 'No saved bearings yet. Save your first landmark above!'}
            </p>
          ) : (
            savedBearings.map((b) => (
              <div
                key={b.id}
                className={cn(
                  "flex items-center justify-between gap-2 p-2.5 rounded-2xl border",
                  isLight ? "bg-stone-50 border-stone-200" : "bg-white/5 border-white/10"
                )}
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-black truncate">{b.name}</span>
                  <span className={cn("text-[11px] font-mono font-bold", isLight ? "text-amber-700" : "text-amber-400")}>
                    {b.deg}° • {b.direction}{b.pada ? ` • ${b.pada}` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      onSelectTarget(b.deg, b.name);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black uppercase flex items-center gap-1 active:scale-95"
                    title={isHi ? 'लक्ष्य कोर्स के रूप में लॉक करें' : 'Lock as Target Course'}
                  >
                    <Target className="w-3 h-3" />
                    <span>{isHi ? 'लॉक' : 'Track'}</span>
                  </button>
                  <button
                    onClick={() => {
                      onDeleteBearing(b.id);
                      try { Haptics.impact({ style: ImpactStyle.Light }); } catch {}
                    }}
                    className={cn(
                      "p-1.5 rounded-xl border transition-colors",
                      isLight ? "border-stone-200 text-rose-600 hover:bg-rose-50" : "border-white/10 text-rose-400 hover:bg-rose-500/20"
                    )}
                    title={isHi ? 'हटाएं' : 'Delete'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
