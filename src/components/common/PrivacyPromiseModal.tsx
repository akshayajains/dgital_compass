import React from 'react';
import { X, ShieldCheck, Lock, WifiOff, Smartphone, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface PrivacyPromiseModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'hi' | 'en';
  onHaptic?: (style?: ImpactStyle) => void;
}

export const PrivacyPromiseModal: React.FC<PrivacyPromiseModalProps> = ({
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className={cn(
        "w-full max-w-sm p-5 rounded-3xl border shadow-2xl flex flex-col gap-4 z-50 animate-in zoom-in-95 max-h-[90vh] overflow-y-auto",
        "bg-[#FAF3E8] border-[#C9A67E] text-[#3E2718]"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C9A67E]/40">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <h3 className="font-serif font-black text-base text-[#3E2718]">
              {isHi ? '100% ऑफ़लाइन व पूर्ण सुरक्षा' : '100% Offline & Private Promise'}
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

        {/* Hero badge */}
        <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-white/70 border border-[#C9A67E]/60 shadow-xs">
          <div className="w-12 h-12 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center mb-2">
            <Lock className="w-6 h-6 text-emerald-700" />
          </div>
          <h4 className="font-serif font-black text-sm text-[#3E2718] mb-1">
            {isHi ? 'शून्य डेटा संग्रह — आपकी गोपनीयता प्रथम' : 'Zero Data Tracking — 100% Private'}
          </h4>
          <p className="text-xs text-[#6E4828] leading-relaxed">
            {isHi
              ? 'डिजिटल कंपास आपके किसी भी डेटा को बाहरी सर्वर पर नहीं भेजता। सभी गणनाएँ आपके फोन पर ही होती हैं।'
              : 'Digital Compass does not collect or transmit any personal data. All processing occurs locally on your device.'}
          </p>
        </div>

        {/* Feature Pillars */}
        <div className="space-y-2 text-xs">
          <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/60 border border-[#C9A67E]/40">
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-black text-[#3E2718] block">
                {isHi ? '100% ऑफ़लाइन कार्यप्रणाली' : 'Full Offline Operation'}
              </span>
              <span className="text-[#6E4828] leading-snug">
                {isHi ? 'कंपास, 32 देवता पद व स्पिरिट लेवल बिना इंटरनेट सक्रिय रहते हैं।' : 'Compass bearings, 32 Padas, and spirit level work without active internet.'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/60 border border-[#C9A67E]/40">
            <Smartphone className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-black text-[#3E2718] block">
                {isHi ? 'डिवाइस-ओनली सेंसर फ्यूजन' : 'On-Device Sensor Fusion'}
              </span>
              <span className="text-[#6E4828] leading-snug">
                {isHi ? 'मैग्नेटोमीटर, एक्सेलेरोमीटर व कैमरा फीड कभी डिवाइस से बाहर नहीं जाती।' : 'Sensor data and camera feeds remain strictly inside your device memory.'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/60 border border-[#C9A67E]/40">
            <EyeOff className="w-4 h-4 text-purple-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-black text-[#3E2718] block">
                {isHi ? 'शून्य विज्ञापन व शून्य ट्रैकर' : 'Zero Ads & Zero Trackers'}
              </span>
              <span className="text-[#6E4828] leading-snug">
                {isHi ? 'कोई स्पैम, कोई पॉपअप विज्ञापन नहीं और कोई थर्ड-पार्टी एनालिटिक्स नहीं।' : 'No ads, no popups, and no third-party behavioral analytics.'}
              </span>
            </div>
          </div>
        </div>

        {/* Close Button */}
        <button
          onClick={() => {
            triggerHaptic();
            onClose();
          }}
          className="w-full py-2.5 px-4 rounded-xl bg-[#5C3818] hover:bg-[#3E2718] active:scale-98 text-amber-100 font-black text-xs uppercase tracking-wider shadow-sm transition-all text-center mt-1"
        >
          {isHi ? 'समझ गया / पूर्ण सुरक्षित' : 'Understood / Fully Secure'}
        </button>
      </div>
    </div>
  );
};
