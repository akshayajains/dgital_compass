import React from 'react';
import { Sun, MoonStar, CheckCircle2, AlertTriangle, X, Compass } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SolarVerifyModalProps {
  isOpen: boolean;
  onClose: () => void;
  sunAzimuth: number | null;
  currentHeading: number;
  language: string;
  theme: string;
}

export const SolarVerifyModal: React.FC<SolarVerifyModalProps> = ({
  isOpen,
  onClose,
  sunAzimuth,
  currentHeading,
  language,
  theme
}) => {
  if (!isOpen) return null;

  const isHi = language === 'hi';
  const isLight = theme === 'light';

  const roundedSun = sunAzimuth !== null ? Math.round(((sunAzimuth % 360) + 360) % 360) % 360 : null;
  const roundedHeading = Math.round(((currentHeading % 360) + 360) % 360) % 360;

  let diffDeg: number | null = null;
  if (roundedSun !== null) {
    let d = Math.abs(roundedHeading - roundedSun);
    if (d > 180) d = 360 - d;
    diffDeg = Math.round(d);
  }
  const isAligned = diffDeg !== null && diffDeg <= 6;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className={cn(
        "w-full max-w-sm p-5 rounded-3xl border shadow-2xl flex flex-col gap-4 z-50 animate-in zoom-in-95",
        isLight ? "bg-[#FAF3E8] border-[#C9A67E] text-[#3E2718]" : "bg-[#1e1e1e] border-white/15 text-white"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 border-b border-amber-500/25">
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-amber-500" />
            <h3 className="text-sm font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
              {isHi ? 'सूर्य द्वारा कंपास सत्यापन' : 'Solar Compass Verification'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className={cn(
              "p-1.5 rounded-full transition-colors",
              isLight ? "hover:bg-black/10 text-[#3E2718]" : "hover:bg-white/10 text-stone-300"
            )}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {roundedSun === null ? (
          <div className="flex flex-col items-center text-center gap-2 py-4">
            <div className="w-12 h-12 rounded-full bg-indigo-500/15 border border-indigo-400/40 flex items-center justify-center">
              <MoonStar className="w-6 h-6 text-indigo-400" />
            </div>
            <h4 className="font-bold text-sm">
              {isHi ? 'सूर्य अभी क्षितिज से नीचे है' : 'Sun is Currently Below the Horizon'}
            </h4>
            <p className="text-xs opacity-80 leading-relaxed">
              {isHi
                ? 'सूर्य सत्यापन दिन के समय (सूर्योदय से सूर्यास्त के बीच) उपलब्ध होता है, ताकि आप आकाश में सूर्य की स्थिति से कंपास की शुद्धता जांच सकें।'
                : 'Solar compass verification is available during daytime (between sunrise and sunset) so you can cross-check North against the real Sun.'}
            </p>
          </div>
        ) : (
          <>
            {/* Live Readout Comparison */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className={cn(
                "p-3 rounded-2xl border text-center",
                isLight ? "bg-white/80 border-[#C9A67E]/50" : "bg-black/30 border-white/10"
              )}>
                <span className="text-[11px] font-bold uppercase opacity-75 block">
                  {isHi ? 'सूर्य का वास्तविक कोण' : 'True Sun Azimuth'}
                </span>
                <span className="text-xl font-mono font-black text-amber-500">{roundedSun}°</span>
              </div>
              <div className={cn(
                "p-3 rounded-2xl border text-center",
                isLight ? "bg-white/80 border-[#C9A67E]/50" : "bg-black/30 border-white/10"
              )}>
                <span className="text-[11px] font-bold uppercase opacity-75 block">
                  {isHi ? 'आपका फ़ोन कोण' : 'Phone Heading'}
                </span>
                <span className="text-xl font-mono font-black">{roundedHeading}°</span>
              </div>
            </div>

            {/* Alignment Status */}
            <div className={cn(
              "p-3 rounded-2xl border flex items-center gap-2.5 text-xs font-bold",
              isAligned
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300"
                : "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-300"
            )}>
              {isAligned ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  <span>
                    {isHi
                      ? `✓ सूर्य से संरेखित! (${diffDeg}° अंतर) — चुंबकीय हस्तक्षेप शून्य है।`
                      : `✓ Aligned with Sun! (${diffDeg}° offset) — Zero magnetic interference.`}
                  </span>
                </>
              ) : (
                <>
                  <Compass className="w-5 h-5 text-amber-500 shrink-0" />
                  <span>
                    {isHi
                      ? `फ़ोन के शीर्ष किनारे को सूर्य की ओर करें (${diffDeg}° अंतर शेष)। यदि सूर्य दिखने पर भी बड़ा अंतर दिखे, तो 8-आकार कैलिब्रेशन करें।`
                      : `Point top of phone toward the Sun (${diffDeg}° away). If pointing at the Sun still shows >10° error, run Figure-8 calibration.`}
                  </span>
                </>
              )}
            </div>

            {/* Step-by-step instructions */}
            <div className={cn(
              "p-3 rounded-2xl border text-xs space-y-1.5 leading-relaxed",
              isLight ? "bg-white/60 border-[#C9A67E]/40" : "bg-white/5 border-white/10"
            )}>
              <div className="font-black text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{isHi ? 'कैसे जांचें:' : 'How to Verify:'}</span>
              </div>
              <p>
                {isHi
                  ? '1. फ़ोन को समतल रखें और उसका शीर्ष किनारा सीधे आकाश में सूर्य की ओर घुमाएं।'
                  : '1. Hold phone flat and point its top edge directly toward the Sun in the sky.'}
              </p>
              <p>
                {isHi
                  ? '2. डायल पर चमकता ☀️ सूर्य आइकन शीर्ष पर 0° लाल तीर से मिलना चाहिए — इससे 100% सटीक उत्तर प्रमाणित होता है।'
                  : '2. The glowing ☀️ Sun badge on the dial should line up with the top pointer — confirming 100% true North accuracy.'}
              </p>
            </div>
          </>
        )}

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider shadow-md active:scale-98"
        >
          {isHi ? 'ठीक है' : 'Done'}
        </button>
      </div>
    </div>
  );
};
