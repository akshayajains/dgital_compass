import React, { useState, useEffect, useMemo } from 'react';
import { Clock, AlertTriangle, CheckCircle, Bell, ChevronDown, ChevronUp, Sun, Sparkles, Share2 } from 'lucide-react';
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
        "w-full rounded-2xl border p-3.5 transition-all shadow-sm select-none",
        isLight 
          ? "bg-[#FAF3E8] border-[#C9A67E]/70 text-[#3E2718]" 
          : "bg-[#181614] border-[#8B5A2B]/40 text-[#F5EADB]",
        className
      )}
    >
      {/* Header Row: Current Slot & Badge */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#8B5A2B] uppercase tracking-wider">
                {isHi ? 'दैनिक मुहूर्त व चौघड़िया' : 'Daily Muhurat & Choghadiya'}
              </span>
              <span className={cn(
                "px-2 py-0.2 rounded-full text-[10px] font-black uppercase border",
                currentSlot.type === 'good'
                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                  : currentSlot.type === 'avoid'
                  ? "bg-rose-100 text-rose-800 border-rose-300"
                  : "bg-amber-100 text-amber-800 border-amber-300"
              )}>
                {currentSlot.type === 'good' ? (isHi ? 'शुभ फल' : 'Auspicious') : currentSlot.type === 'avoid' ? (isHi ? 'त्याज्य' : 'Avoid') : (isHi ? 'सामान्य' : 'Neutral')}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-base font-serif font-black">
                {isHi ? currentSlot.nameHi : currentSlot.name}
              </span>
              <span className="text-xs font-semibold opacity-75">
                ({currentSlot.startTime} - {currentSlot.endTime})
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls: Share & Bell Alert */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleWhatsAppShareMuhurat}
            className={cn(
              "p-2 rounded-xl border transition-all active:scale-95 shadow-2xs",
              isLight ? "bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
            )}
            title={isHi ? 'व्हाट्सएप पर मुहूर्त शेयर करें' : 'Share Daily Muhurat on WhatsApp'}
            aria-label="Share Daily Muhurat"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleToggleNotification}
            className={cn(
              "p-2 rounded-xl border transition-all active:scale-95",
              notificationEnabled
                ? "bg-amber-500 text-stone-950 border-amber-600 shadow-sm"
                : isLight ? "bg-white/80 border-[#C9A67E]/50 text-[#8B5A2B]" : "bg-white/5 border-white/10 text-stone-400"
            )}
            title={isHi ? 'दैनिक सूचना टॉगल करें' : 'Toggle Daily Alert'}
            aria-label="Daily Muhurat Notification"
          >
            <Bell className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Primary Insight Description */}
      <p className="text-xs leading-relaxed opacity-85 mb-2.5">
        {isHi ? currentSlot.effectHi : currentSlot.effect}
      </p>

      {/* Two Pillars: Rahu Kaal vs Abhijit Muhurta */}
      <div className="grid grid-cols-2 gap-2 text-xs mb-2">
        {/* Rahu Kaal (Travel/New work caution) */}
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

        {/* Abhijit Muhurta (Universal victory) */}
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

      {/* 1-Tap Daily Muhurat WhatsApp Status Share Button */}
      <button
        onClick={handleWhatsAppShareMuhurat}
        className={cn(
          "w-full py-2 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-wider transition-all active:scale-[0.98] shadow-2xs mb-1",
          isLight
            ? "bg-gradient-to-r from-emerald-100 via-teal-100 to-emerald-100 text-emerald-950 border-emerald-300 hover:bg-emerald-200"
            : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30"
        )}
      >
        <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>{isHi ? '📲 आज का चौघड़िया व्हाट्सएप शेयर' : '📲 Share Muhurat on WhatsApp'}</span>
      </button>

      {/* Accordion Expand / Collapse for full day slots */}
      <button
        onClick={() => {
          triggerHaptic();
          setIsExpanded(!isExpanded);
        }}
        className="w-full pt-1.5 flex items-center justify-center gap-1 text-[11px] font-bold text-[#8B5A2B] hover:text-[#3E2718] dark:text-[#C9A67E] transition-colors"
      >
        <span>{isExpanded ? (isHi ? 'संक्षिप्त करें' : 'Hide Slots') : (isHi ? 'दिन के समस्त चौघड़िया देखें' : 'View Full Day Slots')}</span>
        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {/* Expanded Slot List */}
      {isExpanded && (
        <div className="mt-2.5 pt-2 border-t border-[#C9A67E]/30 space-y-1.5 max-h-48 overflow-y-auto scrollbar-none animate-in fade-in">
          {choghadiya.daySlots.map((slot: ChoghadiyaSlot, idx: number) => {
            const isCurrent = slot.name === currentSlot.name && slot.startTime === currentSlot.startTime;
            return (
              <div
                key={idx}
                className={cn(
                  "flex items-center justify-between p-1.5 px-2.5 rounded-lg text-xs transition-colors",
                  isCurrent 
                    ? "bg-amber-500/20 font-bold border border-amber-500/40" 
                    : isLight ? "hover:bg-black/5" : "hover:bg-white/5"
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "w-2 h-2 rounded-full",
                    slot.type === 'good' ? "bg-emerald-500" : slot.type === 'avoid' ? "bg-rose-500" : "bg-amber-500"
                  )} />
                  <span className="font-semibold">{isHi ? slot.nameHi : slot.name}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] opacity-80 font-mono">
                  <span>{slot.startTime} - {slot.endTime}</span>
                  {isCurrent && <span className="text-[10px] font-black text-amber-700 dark:text-amber-300">LIVE</span>}
                </div>
              </div>
            );
          })}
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
