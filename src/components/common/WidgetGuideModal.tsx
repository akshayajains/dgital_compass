import React from 'react';
import { X, Smartphone, PlusCircle, CheckCircle, Sparkles, Compass } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface WidgetGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'hi' | 'en';
  onHaptic?: (style?: ImpactStyle) => void;
}

export const WidgetGuideModal: React.FC<WidgetGuideModalProps> = ({
  isOpen,
  onClose,
  language,
  onHaptic
}) => {
  const isHi = language === 'hi';

  if (!isOpen) return null;

  const triggerHaptic = (style = ImpactStyle.Light) => {
    try {
      Haptics.impact({ style });
    } catch {}
    onHaptic?.(style);
  };

  const steps = [
    {
      step: '1',
      titleHi: 'होम स्क्रीन पर दबाकर रखें',
      titleEn: 'Long-press Home Screen',
      descHi: 'अपने फोन की होम स्क्रीन पर किसी भी खाली जगह पर 1-2 सेकंड तक उंगली दबाकर रखें।',
      descEn: 'Touch and hold an empty space on your phone home screen for 1-2 seconds.'
    },
    {
      step: '2',
      titleHi: 'विजेट्स (Widgets) विकल्प चुनें',
      titleEn: 'Select "Widgets"',
      descHi: 'नीचे दिखाई देने वाले मेनू में से "Widgets" (विजेट) आइकन पर टैप करें।',
      descEn: 'Tap the "Widgets" icon from the menu that appears at the bottom.'
    },
    {
      step: '3',
      titleHi: 'Digital Compass जोड़ें',
      titleEn: 'Add Digital Compass',
      descHi: '"Digital Compass" खोजें और लाइव कंपास विजेट को अपनी होम स्क्रीन पर खींचकर लगाएं।',
      descEn: 'Find "Digital Compass" and drag the live compass widget onto your home screen.'
    }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className={cn(
        "w-full max-w-sm p-5 rounded-3xl border shadow-2xl flex flex-col gap-4 z-50 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto",
        "bg-[#FAF3E8] border-[#C9A67E] text-[#3E2718]"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C9A67E]/40">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-amber-600" />
            <h3 className="font-serif font-black text-base text-[#3E2718]">
              {isHi ? 'होम स्क्रीन विजेट गाइड' : 'Live Home Screen Widget'}
            </h3>
          </div>
          <button
            onClick={() => {
              triggerHaptic();
              onClose();
            }}
            className="p-1 rounded-full hover:bg-[#C9A67E]/20 text-[#3E2718] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hero Preview Box */}
        <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-white/80 border border-[#C9A67E]/60 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center mb-2 shadow-md">
            <Compass className="w-8 h-8 text-stone-950" />
          </div>
          <h4 className="font-serif font-black text-sm text-[#3E2718] mb-1">
            {isHi ? 'बिना ऐप खोले 24x7 लाइव दिशा' : '24x7 Instant Live Direction'}
          </h4>
          <p className="text-xs text-[#7D5226] leading-relaxed">
            {isHi 
              ? 'फोन अनलॉक करते ही सीधे स्क्रीन पर सटीक दिशा व शुभ मुहूर्त देखें।'
              : 'View instant compass heading & auspicious timings right on your phone home screen.'}
          </p>
        </div>

        {/* Steps List */}
        <div className="flex flex-col gap-2.5">
          {steps.map((s, idx) => (
            <div 
              key={idx}
              className="flex items-start gap-3 p-2.5 rounded-xl bg-white/50 border border-[#C9A67E]/40"
            >
              <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-900 border border-amber-400 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                {s.step}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-xs text-[#3E2718]">
                  {isHi ? s.titleHi : s.titleEn}
                </span>
                <span className="text-[11px] text-[#7D5226] leading-tight mt-0.5">
                  {isHi ? s.descHi : s.descEn}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Action Button */}
        <button
          onClick={() => {
            triggerHaptic(ImpactStyle.Medium);
            onClose();
          }}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-black text-xs uppercase tracking-wider shadow-md hover:from-amber-400 hover:to-amber-500 active:scale-98 transition-all flex items-center justify-center gap-1.5"
        >
          <CheckCircle className="w-4 h-4" />
          <span>{isHi ? 'समझ गया (सेट करें)' : 'Got it (Set Widget)'}</span>
        </button>
      </div>
    </div>
  );
};
