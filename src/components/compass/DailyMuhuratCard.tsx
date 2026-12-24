import React, { useState, useEffect, useMemo } from 'react';
import { Clock, AlertTriangle, CheckCircle, Bell, ChevronDown, ChevronUp, Sun, Moon, Sparkles, Share2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getChoghadiyaData, ChoghadiyaSlot } from '@/lib/choghadiya';
import { calculatePanchang } from '@/lib/panchang';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';

interface DailyMuhuratCardProps {
  language: 'hi' | 'en';
  theme: 'light' | 'dark';
  sunriseHour?: number;
  sunsetHour?: number;
  onHaptic?: (style?: ImpactStyle) => void;
  className?: string;
}

const DailyMuhuratCardBase: React.FC<DailyMuhuratCardProps> = ({
  language,
  theme,
  sunriseHour = 6.35,
  sunsetHour = 18.25,
  onHaptic,
  className
}) => {
  const isHi = language === 'hi';
  const isLight = theme === 'light';
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [slotPeriod, setSlotPeriod] = useState<'day' | 'night'>(() => {
    const h = new Date().getHours();
    return h >= 18 || h < 6 ? 'night' : 'day';
  });
  const [notificationEnabled, setNotificationEnabled] = useState<boolean>(() => {
    return localStorage.getItem('com.spiritual.compass.daily_choghadiya_notify') === 'true';
  });

  const triggerHaptic = (style = ImpactStyle.Light) => {
    try {
      Haptics.impact({ style });
    } catch {}
    onHaptic?.(style);
  };

  const now = new Date();
  const choghadiya = useMemo(() => {
    return getChoghadiyaData(now, sunriseHour, sunsetHour);
  }, [now.getHours(), now.getMinutes(), sunriseHour, sunsetHour]);

  const panchang = useMemo(() => {
    return calculatePanchang(now);
  }, [now.getDate()]);

  const currentSlot = choghadiya.currentSlot;

  // Toggle Daily Notification
  const handleToggleNotification = async () => {
    triggerHaptic(ImpactStyle.Medium);
    const next = !notificationEnabled;

    if (next) {
      if ('Notification' in window) {
        try {
          const perm = await Notification.requestPermission();
          if (perm === 'granted') {
            setNotificationEnabled(true);
            localStorage.setItem('com.spiritual.compass.daily_choghadiya_notify', 'true');
            toast.success(isHi ? 'दैनिक चौघड़िया व राहुकाल सूचना सक्रिय!' : 'Daily Muhurat alerts enabled!');
            return;
          }
        } catch {}
      }
      setNotificationEnabled(true);
      localStorage.setItem('com.spiritual.compass.daily_choghadiya_notify', 'true');
      toast.success(isHi ? 'दैनिक सूचना सक्रिय!' : 'Daily Muhurat alerts enabled!');
    } else {
      setNotificationEnabled(false);
      localStorage.setItem('com.spiritual.compass.daily_choghadiya_notify', 'false');
      toast.info(isHi ? 'दैनिक सूचना बंद की गई' : 'Daily alerts disabled');
    }
  };

  // 1-Tap Daily Muhurat Viral WhatsApp Share
  const handleWhatsAppShareMuhurat = async () => {
    triggerHaptic(ImpactStyle.Medium);
    const dateStr = now.toLocaleDateString(isHi ? 'hi-IN' : 'en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
    
    const text = isHi
      ? `🪔 *आज का चौघड़िया व शुभ मुहूर्त*\n📅 ${dateStr}\n\n✨ *वर्तमान चौघड़िया:* ${currentSlot.nameHi} (${currentSlot.startTime} - ${currentSlot.endTime})\n★ ${currentSlot.effectHi}\n\n⚠️ *राहु काल (वर्जित):* ${panchang.rahuKalStart} - ${panchang.rahuKalEnd}\n🌟 *अभिजीत (विजय मुहूर्त):* ${panchang.abhijitStart} - ${panchang.abhijitEnd}\n\n🧭 *100% ऑफ़लाइन वैदिक वास्तु व दिशा सूचक ऐप डाउनलोड करें:*\nhttps://play.google.com/store/apps/details?id=com.spiritual.compass`
      : `🪔 *Today's Choghadiya & Auspicious Muhurat*\n📅 ${dateStr}\n\n✨ *Current Muhurat:* ${currentSlot.name} (${currentSlot.startTime} - ${currentSlot.endTime})\n★ ${currentSlot.effect}\n\n⚠️ *Rahu Kaal (Avoid):* ${panchang.rahuKalStart} - ${panchang.rahuKalEnd}\n🌟 *Abhijit Muhurta:* ${panchang.abhijitStart} - ${panchang.abhijitEnd}\n\n🧭 *Download 100% Offline Digital Vastu Compass App:*\nhttps://play.google.com/store/apps/details?id=com.spiritual.compass`;

    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: isHi ? 'दैनिक चौघड़िया व शुभ मुहूर्त' : 'Daily Choghadiya & Muhurat',
          text,
          url: 'https://play.google.com/store/apps/details?id=com.spiritual.compass',
          dialogTitle: isHi ? 'चौघड़िया मुहूर्त शेयर करें' : 'Share Daily Muhurat'
        });
      } else if (navigator.share) {
        await navigator.share({
          title: isHi ? 'दैनिक चौघड़िया व शुभ मुहूर्त' : 'Daily Choghadiya & Muhurat',
          text
        });
      } else {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
      }
      toast.success(isHi ? 'मुहूर्त विवरण साझा किया गया!' : 'Muhurat details shared!');
    } catch {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  const slotBg = currentSlot.type === 'good'
    ? (isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200')
    : currentSlot.type === 'avoid'
    ? (isLight ? 'bg-rose-50 border-rose-300 text-rose-950' : 'bg-rose-950/40 border-rose-500/40 text-rose-200')
    : (isLight ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-amber-950/40 border-amber-500/40 text-amber-200');

  return (
    <div
      className={cn(
        "w-full rounded-2xl border px-3.5 py-2.5 transition-all shadow-sm select-none",
        isLight 
          ? "bg-[#FAF3E8] border-[#C9A67E]/70 text-[#3E2718]" 
          : "bg-[#181614] border-[#8B5A2B]/40 text-[#F5EADB]",
        className
      )}
    >
      {/* Compact 1-Line Live Muhurat Ticker (Tap to Expand) */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => {
            triggerHaptic();
            setIsExpanded(!isExpanded);
          }}
          className="flex-1 min-w-0 flex items-center gap-2 text-left"
        >
          <div className="w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-serif font-black truncate">
                {isHi ? currentSlot.nameHi : currentSlot.name}
              </span>
              <span className={cn(
                "px-1.5 py-0.2 rounded-full text-[9.5px] font-black uppercase border shrink-0",
                currentSlot.type === 'good'
                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                  : currentSlot.type === 'avoid'
                  ? "bg-rose-100 text-rose-800 border-rose-300"
                  : "bg-amber-100 text-amber-800 border-amber-300"
              )}>
                {currentSlot.type === 'good' ? (isHi ? 'शुभ' : 'Good') : currentSlot.type === 'avoid' ? (isHi ? 'त्याज्य' : 'Avoid') : (isHi ? 'सामान्य' : 'Neutral')}
              </span>
              <span className="text-[11px] font-mono opacity-75 truncate">
                {currentSlot.startTime}–{currentSlot.endTime}
              </span>
            </div>
            {!isExpanded && (
              <div className="text-[10.5px] opacity-75 truncate mt-0.5 font-mono">
                {isHi ? `राहु: ${panchang.rahuKalStart}–${panchang.rahuKalEnd}` : `Rahu: ${panchang.rahuKalStart}–${panchang.rahuKalEnd}`}
              </div>
            )}
          </div>
        </button>

        {/* Action Controls: Share & Expand Chevron */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleWhatsAppShareMuhurat}
            className={cn(
              "p-1.5 rounded-xl border transition-all active:scale-95 shadow-2xs",
              isLight ? "bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
            )}
            title={isHi ? 'व्हाट्सएप पर मुहूर्त शेयर करें' : 'Share Daily Muhurat on WhatsApp'}
            aria-label="Share Daily Muhurat"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              triggerHaptic();
              setIsExpanded(!isExpanded);
            }}
            className={cn(
              "p-1.5 rounded-xl border transition-all active:scale-95",
              isLight ? "bg-white/70 border-[#C9A67E]/40 text-[#8B5A2B]" : "bg-white/5 border-white/10 text-stone-300"
            )}
            aria-label={isExpanded ? 'Collapse Muhurat' : 'Expand Muhurat'}
          >
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Expanded Details: Effect, Rahu Kaal vs Abhijit, Bell Alert & Full Day Slots */}
      {isExpanded && (
        <div className="mt-2.5 pt-2.5 border-t border-[#C9A67E]/30 animate-in fade-in">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-bold text-[#8B5A2B] uppercase tracking-wider">
              {isHi ? 'दैनिक मुहूर्त व चौघड़िया' : 'Daily Muhurat & Choghadiya'}
            </span>
            <button
              onClick={handleToggleNotification}
              className={cn(
                "px-2 py-1 rounded-lg border text-[10.5px] font-bold flex items-center gap-1 transition-all active:scale-95",
                notificationEnabled
                  ? "bg-amber-500 text-stone-950 border-amber-600 shadow-sm"
                  : isLight ? "bg-white/80 border-[#C9A67E]/50 text-[#8B5A2B]" : "bg-white/5 border-white/10 text-stone-400"
              )}
              title={isHi ? 'दैनिक सूचना टॉगल करें' : 'Toggle Daily Alert'}
              aria-label="Daily Muhurat Notification"
            >
              <Bell className="w-3 h-3" />
              <span>{notificationEnabled ? (isHi ? 'अलर्ट चालू' : 'Alert ON') : (isHi ? 'अलर्ट' : 'Alert')}</span>
            </button>
          </div>

          <p className="text-xs leading-relaxed opacity-85 mb-2.5">
            {isHi ? currentSlot.effectHi : currentSlot.effect}
          </p>

          {/* Two Pillars: Rahu Kaal vs Abhijit Muhurta */}
          <div className="grid grid-cols-2 gap-2 text-xs mb-2">
            <div className={cn(
              "p-2 rounded-xl border flex flex-col justify-between",
              isLight ? "bg-rose-50/70 border-rose-200" : "bg-rose-950/20 border-rose-900/40"
            )}>
              <div className="flex items-center gap-1 text-rose-700 dark:text-rose-400 font-bold text-[11px]">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>{isHi ? 'राहुकाल (वर्जित)' : 'Rahu Kaal'}</span>
              </div>
              <span className="text-xs font-black font-mono text-rose-900 dark:text-rose-200 mt-1">
                {panchang.rahuKalStart} - {panchang.rahuKalEnd}
              </span>
              <span className="text-[10px] text-rose-700/80 dark:text-rose-300/80 leading-tight mt-0.5">
                {isHi ? 'नया कार्य व यात्रा टालें' : 'Avoid key actions'}
              </span>
            </div>

            <div className={cn(
              "p-2 rounded-xl border flex flex-col justify-between",
              isLight ? "bg-emerald-50/70 border-emerald-200" : "bg-emerald-950/20 border-emerald-900/40"
            )}>
              <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold text-[11px]">
                <CheckCircle className="w-3 h-3 shrink-0" />
                <span>{isHi ? 'अभिजीत (विजय मुहूर्त)' : 'Abhijit Muhurta'}</span>
              </div>
              <span className="text-xs font-black font-mono text-emerald-900 dark:text-emerald-200 mt-1">
                {panchang.abhijitStart} - {panchang.abhijitEnd}
              </span>
              <span className="text-[10px] text-emerald-700/80 dark:text-emerald-300/80 leading-tight mt-0.5">
                {isHi ? 'सर्वकार्य सिद्धि योग' : 'Universal auspicious'}
              </span>
            </div>
          </div>

          {/* Full-Width Day / Night Choghadiya Switcher */}
          <div className={cn(
            "w-full grid grid-cols-2 gap-1 p-1 rounded-xl border mt-2",
            isLight ? "bg-black/5 border-[#C9A67E]/40" : "bg-black/30 border-white/10"
          )}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setSlotPeriod('day');
              }}
              className={cn(
                "w-full py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all",
                slotPeriod === 'day'
                  ? "bg-amber-500 text-stone-950 shadow-sm"
                  : (isLight ? "text-[#6E4828] hover:bg-black/5" : "text-stone-300 hover:bg-white/5")
              )}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{isHi ? 'दिन (प्रातः – सायं)' : 'Day (Sunrise – Sunset)'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setSlotPeriod('night');
              }}
              className={cn(
                "w-full py-1.5 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all",
                slotPeriod === 'night'
                  ? "bg-indigo-500 text-white shadow-sm"
                  : (isLight ? "text-[#6E4828] hover:bg-black/5" : "text-stone-300 hover:bg-white/5")
              )}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{isHi ? 'रात्रि (सायं – प्रातः)' : 'Night (Sunset – Sunrise)'}</span>
            </button>
          </div>

          <div className="mt-2 pt-2 border-t border-[#C9A67E]/30 grid grid-cols-4 gap-1.5">
            {(slotPeriod === 'day' ? choghadiya.daySlots : choghadiya.nightSlots).map((slot: ChoghadiyaSlot, idx: number) => {
              const isCurrent = slot.name === currentSlot.name && slot.startTime === currentSlot.startTime;
              return (
                <div
                  key={idx}
                  className={cn(
                    "flex flex-col items-center justify-center text-center px-1.5 py-1.5 rounded-xl border text-[10.5px] transition-all",
                    isCurrent
                      ? "ring-2 ring-amber-400 scale-[1.03] font-black shadow-sm"
                      : "opacity-90",
                    slot.type === 'good'
                      ? (isLight ? "bg-emerald-100/90 border-emerald-300 text-emerald-950" : "bg-emerald-500/20 border-emerald-500/40 text-emerald-200")
                      : slot.type === 'avoid'
                      ? (isLight ? "bg-rose-100/90 border-rose-300 text-rose-950" : "bg-rose-500/20 border-rose-500/40 text-rose-200")
                      : (isLight ? "bg-amber-100/90 border-amber-300 text-amber-950" : "bg-amber-500/20 border-amber-500/40 text-amber-200")
                  )}
                >
                  <span className="font-black truncate w-full leading-tight">
                    {isHi ? slot.nameHi.split(' ')[0] : slot.name.split(' ')[0]}
                  </span>
                  <span className="text-[9.5px] font-mono opacity-80 mt-0.5 leading-none">
                    {slot.startTime.replace(/\s?(AM|PM)/i, '')}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const DailyMuhuratCard = React.memo(
  DailyMuhuratCardBase,
  (prev, next) =>
    prev.language === next.language &&
    prev.theme === next.theme &&
    prev.sunriseHour === next.sunriseHour &&
    prev.sunsetHour === next.sunsetHour &&
    prev.className === next.className
);
