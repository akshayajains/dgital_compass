import React, { useState, useEffect } from 'react';
import { X, Sparkles, Compass, Check, BookOpen, Briefcase, Moon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { toast } from 'sonner';

interface PersonalLuckyDirectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'hi' | 'en';
  onSelectLuckyDirection?: (dir: { angle: number; label: string; rashi: string }) => void;
  onHaptic?: (style?: ImpactStyle) => void;
}

interface RashiInfo {
  id: string;
  nameHi: string;
  nameEn: string;
  elementHi: string;
  elementEn: string;
  primaryAngle: number;
  primaryDirHi: string;
  primaryDirEn: string;
  careerDirHi: string;
  careerDirEn: string;
  studyDirHi: string;
  studyDirEn: string;
  sleepHeadDirHi: string;
  sleepHeadDirEn: string;
  mantra: string;
}

const RASHIS: RashiInfo[] = [
  {
    id: 'mesh',
    nameHi: 'मेष (Aries)',
    nameEn: 'Aries',
    elementHi: 'अग्नि (Fire)',
    elementEn: 'Fire',
    primaryAngle: 90,
    primaryDirHi: 'पूर्व (East)',
    primaryDirEn: 'East',
    careerDirHi: 'उत्तर-पूर्व (ईशान)',
    careerDirEn: 'North-East',
    studyDirHi: 'पूर्व (East)',
    studyDirEn: 'East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ ह्रीं श्रीं लक्ष्मीनारायणाय नमः'
  },
  {
    id: 'vrishabh',
    nameHi: 'वृषभ (Taurus)',
    nameEn: 'Taurus',
    elementHi: 'पृथ्वी (Earth)',
    elementEn: 'Earth',
    primaryAngle: 0,
    primaryDirHi: 'उत्तर (North)',
    primaryDirEn: 'North',
    careerDirHi: 'उत्तर (कुबेर दिशा)',
    careerDirEn: 'North',
    studyDirHi: 'उत्तर-पूर्व (ईशान)',
    studyDirEn: 'North-East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ शं शनैश्चराय नमः'
  },
  {
    id: 'mithun',
    nameHi: 'मिथुन (Gemini)',
    nameEn: 'Gemini',
    elementHi: 'वायु (Air)',
    elementEn: 'Air',
    primaryAngle: 270,
    primaryDirHi: 'पश्चिम (West)',
    primaryDirEn: 'West',
    careerDirHi: 'उत्तर (North)',
    careerDirEn: 'North',
    studyDirHi: 'उत्तर-पूर्व (ईशान)',
    studyDirEn: 'North-East',
    sleepHeadDirHi: 'पूर्व (East)',
    sleepHeadDirEn: 'East',
    mantra: 'ॐ बुं बुधाय नमः'
  },
  {
    id: 'kark',
    nameHi: 'कर्क (Cancer)',
    nameEn: 'Cancer',
    elementHi: 'जल (Water)',
    elementEn: 'Water',
    primaryAngle: 45,
    primaryDirHi: 'उत्तर-पूर्व (North-East)',
    primaryDirEn: 'North-East',
    careerDirHi: 'पूर्व (East)',
    careerDirEn: 'East',
    studyDirHi: 'उत्तर-पूर्व (ईशान)',
    studyDirEn: 'North-East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ सों सोमाय नमः'
  },
  {
    id: 'simha',
    nameHi: 'सिंह (Leo)',
    nameEn: 'Leo',
    elementHi: 'अग्नि (Fire)',
    elementEn: 'Fire',
    primaryAngle: 90,
    primaryDirHi: 'पूर्व (East)',
    primaryDirEn: 'East',
    careerDirHi: 'पूर्व (सूर्य दिशा)',
    careerDirEn: 'East',
    studyDirHi: 'उत्तर-पूर्व (ईशान)',
    studyDirEn: 'North-East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ घृणिः सूर्याय नमः'
  },
  {
    id: 'kanya',
    nameHi: 'कन्या (Virgo)',
    nameEn: 'Virgo',
    elementHi: 'पृथ्वी (Earth)',
    elementEn: 'Earth',
    primaryAngle: 0,
    primaryDirHi: 'उत्तर (North)',
    primaryDirEn: 'North',
    careerDirHi: 'उत्तर (North)',
    careerDirEn: 'North',
    studyDirHi: 'उत्तर-पूर्व (ईशान)',
    studyDirEn: 'North-East',
    sleepHeadDirHi: 'पूर्व (East)',
    sleepHeadDirEn: 'East',
    mantra: 'ॐ बुं बुधाय नमः'
  },
  {
    id: 'tula',
    nameHi: 'तुला (Libra)',
    nameEn: 'Libra',
    elementHi: 'वायु (Air)',
    elementEn: 'Air',
    primaryAngle: 270,
    primaryDirHi: 'पश्चिम (West)',
    primaryDirEn: 'West',
    careerDirHi: 'उत्तर-पश्चिम (वायव्य)',
    careerDirEn: 'North-West',
    studyDirHi: 'पूर्व (East)',
    studyDirEn: 'East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ शुं शुक्राय नमः'
  },
  {
    id: 'vrishchik',
    nameHi: 'वृश्चिक (Scorpio)',
    nameEn: 'Scorpio',
    elementHi: 'जल (Water)',
    elementEn: 'Water',
    primaryAngle: 45,
    primaryDirHi: 'उत्तर-पूर्व (North-East)',
    primaryDirEn: 'North-East',
    careerDirHi: 'पूर्व (East)',
    careerDirEn: 'East',
    studyDirHi: 'उत्तर-पूर्व (ईशान)',
    studyDirEn: 'North-East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ भौं भौमाय नमः'
  },
  {
    id: 'dhanu',
    nameHi: 'धनु (Sagittarius)',
    nameEn: 'Sagittarius',
    elementHi: 'अग्नि (Fire)',
    elementEn: 'Fire',
    primaryAngle: 90,
    primaryDirHi: 'पूर्व (East)',
    primaryDirEn: 'East',
    careerDirHi: 'उत्तर-पूर्व (ईशान)',
    careerDirEn: 'North-East',
    studyDirHi: 'पूर्व (East)',
    studyDirEn: 'East',
    sleepHeadDirHi: 'पूर्व (East)',
    sleepHeadDirEn: 'East',
    mantra: 'ॐ बृं बृहस्पतये नमः'
  },
  {
    id: 'makar',
    nameHi: 'मकर (Capricorn)',
    nameEn: 'Capricorn',
    elementHi: 'पृथ्वी (Earth)',
    elementEn: 'Earth',
    primaryAngle: 180,
    primaryDirHi: 'दक्षिण (South)',
    primaryDirEn: 'South',
    careerDirHi: 'पश्चिम (West)',
    careerDirEn: 'West',
    studyDirHi: 'उत्तर-पूर्व (ईशान)',
    studyDirEn: 'North-East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ शं शनैश्चराय नमः'
  },
  {
    id: 'kumbh',
    nameHi: 'कुंभ (Aquarius)',
    nameEn: 'Aquarius',
    elementHi: 'वायु (Air)',
    elementEn: 'Air',
    primaryAngle: 270,
    primaryDirHi: 'पश्चिम (West)',
    primaryDirEn: 'West',
    careerDirHi: 'उत्तर (North)',
    careerDirEn: 'North',
    studyDirHi: 'पूर्व (East)',
    studyDirEn: 'East',
    sleepHeadDirHi: 'दक्षिण (South)',
    sleepHeadDirEn: 'South',
    mantra: 'ॐ शं शनैश्चराय नमः'
  },
  {
    id: 'meen',
    nameHi: 'मीन (Pisces)',
    nameEn: 'Pisces',
    elementHi: 'जल (Water)',
    elementEn: 'Water',
    primaryAngle: 45,
    primaryDirHi: 'उत्तर-पूर्व (North-East)',
    primaryDirEn: 'North-East',
    careerDirHi: 'उत्तर-पूर्व (ईशान)',
    careerDirEn: 'North-East',
    studyDirHi: 'पूर्व (East)',
    studyDirEn: 'East',
    sleepHeadDirHi: 'पूर्व (East)',
    sleepHeadDirEn: 'East',
    mantra: 'ॐ बृं बृहस्पतये नमः'
  }
];

export const PersonalLuckyDirectionModal: React.FC<PersonalLuckyDirectionModalProps> = ({
  isOpen,
  onClose,
  language,
  onSelectLuckyDirection,
  onHaptic
}) => {
  const isHi = language === 'hi';
  const [selectedRashiId, setSelectedRashiId] = useState<string>(() => {
    return localStorage.getItem('com.spiritual.compass.user_rashi') || 'mesh';
  });

  const selectedRashi = RASHIS.find(r => r.id === selectedRashiId) || RASHIS[0];

  if (!isOpen) return null;

  const triggerHaptic = (style = ImpactStyle.Light) => {
    try {
      Haptics.impact({ style });
    } catch {}
    onHaptic?.(style);
  };

  const handleSelectRashi = (id: string) => {
    setSelectedRashiId(id);
    triggerHaptic(ImpactStyle.Light);
    try {
      localStorage.setItem('com.spiritual.compass.user_rashi', id);
    } catch {}
  };

  const handleApplyToCompass = () => {
    triggerHaptic(ImpactStyle.Medium);
    try {
      localStorage.setItem('com.spiritual.compass.lucky_direction_active', 'true');
      localStorage.setItem('com.spiritual.compass.lucky_direction_angle', selectedRashi.primaryAngle.toString());
      localStorage.setItem('com.spiritual.compass.lucky_direction_label', isHi ? selectedRashi.primaryDirHi : selectedRashi.primaryDirEn);
    } catch {}

    onSelectLuckyDirection?.({
      angle: selectedRashi.primaryAngle,
      label: isHi ? selectedRashi.primaryDirHi : selectedRashi.primaryDirEn,
      rashi: isHi ? selectedRashi.nameHi : selectedRashi.nameEn
    });

    toast.success(
      isHi 
        ? `शुभ दिशा: ${selectedRashi.primaryDirHi} कंपास पर सक्रिय!` 
        : `Lucky Direction: ${selectedRashi.primaryDirEn} set on compass!`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className={cn(
        "w-full max-w-md p-5 rounded-3xl border shadow-2xl flex flex-col gap-4 z-50 animate-in zoom-in-95 max-h-[92vh] overflow-y-auto",
        "bg-[#FAF3E8] border-[#C9A67E] text-[#3E2718]"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C9A67E]/40">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-600" />
            <h3 className="font-serif font-black text-lg text-[#3E2718]">
              {isHi ? 'मेरी शुभ दिशा (Lucky Direction)' : 'Personal Auspicious Direction'}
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

        {/* Rashi Selector Horizontal Chips */}
        <div>
          <label className="text-xs font-bold text-[#8B5A2B] uppercase tracking-wider block mb-2">
            {isHi ? 'अपनी राशि चुनें (Select Your Rashi):' : 'Select Your Zodiac (Rashi):'}
          </label>
          <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-none">
            {RASHIS.map((r) => {
              const active = r.id === selectedRashiId;
              return (
                <button
                  key={r.id}
                  onClick={() => handleSelectRashi(r.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                    active
                      ? "bg-[#5C3818] text-amber-100 border-[#3E2718] shadow-sm"
                      : "bg-white/80 text-[#5C3818] border-[#C9A67E]/60 hover:bg-[#FAF3E8]"
                  )}
                >
                  {isHi ? r.nameHi.split(' ')[0] : r.nameEn}
                </button>
              );
            })}
          </div>
        </div>

        {/* Result Card */}
        <div className="p-4 rounded-2xl bg-white/80 border border-[#C9A67E] shadow-sm flex flex-col gap-3">
          {/* Main Lucky Direction Banner */}
          <div className="text-center pb-2 border-b border-[#C9A67E]/30">
            <span className="text-[11px] font-bold text-[#8B5A2B] uppercase tracking-wider block">
              {isHi ? 'सर्वोत्तम शुभ दिशा' : 'Primary Auspicious Facing'}
            </span>
            <span className="text-2xl font-serif font-black text-[#3E2718] block mt-0.5">
              {isHi ? selectedRashi.primaryDirHi : selectedRashi.primaryDirEn}
            </span>
            <span className="inline-block px-2.5 py-0.5 mt-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              {isHi ? `तत्व: ${selectedRashi.elementHi}` : `Element: ${selectedRashi.elementEn}`}
            </span>
          </div>

          {/* Facing Insights */}
          <div className="grid grid-cols-1 gap-2 text-xs">
            {/* Career / Wealth */}
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF3E8]">
              <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                <Briefcase className="w-3.5 h-3.5 text-emerald-700" />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-[#3E2718] block">
                  {isHi ? 'कार्य, धन व व्यवसाय सम्मुखता:' : 'Work & Wealth Facing:'}
                </span>
                <span className="text-[#6E4828]">
                  {isHi ? selectedRashi.careerDirHi : selectedRashi.careerDirEn} (सफलता व समृद्धि)
                </span>
              </div>
            </div>

            {/* Study */}
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF3E8]">
              <div className="w-7 h-7 rounded-lg bg-sky-100 flex items-center justify-center shrink-0">
                <BookOpen className="w-3.5 h-3.5 text-sky-700" />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-[#3E2718] block">
                  {isHi ? 'विद्याध्ययन व एकाग्रता:' : 'Study & Concentration:'}
                </span>
                <span className="text-[#6E4828]">
                  {isHi ? selectedRashi.studyDirHi : selectedRashi.studyDirEn} (स्मरण शक्ति वृद्धि)
                </span>
              </div>
            </div>

            {/* Sleep */}
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-[#FAF3E8]">
              <div className="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center shrink-0">
                <Moon className="w-3.5 h-3.5 text-purple-700" />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-[#3E2718] block">
                  {isHi ? 'शयन सिर की दिशा (Head Direction):' : 'Sleeping Head Position:'}
                </span>
                <span className="text-[#6E4828]">
                  {isHi ? selectedRashi.sleepHeadDirHi : selectedRashi.sleepHeadDirEn} (गहरी नींद व स्वास्थ्य)
                </span>
              </div>
            </div>
          </div>

          {/* Auspicious Mantra */}
          <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-center">
            <span className="text-[11px] font-bold text-amber-900 block mb-0.5">
              {isHi ? 'दैनिक शुभ मंत्र:' : 'Daily Chanting Mantra:'}
            </span>
            <span className="text-xs font-serif font-black text-[#5C3818]">
              {selectedRashi.mantra}
            </span>
          </div>
        </div>

        {/* Apply Button */}
        <button
          onClick={handleApplyToCompass}
          className="w-full py-3 px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-98 text-white font-black text-sm shadow-md flex items-center justify-center gap-2 transition-all"
        >
          <Compass className="w-4 h-4" />
          <span>{isHi ? 'कंपास पर शुभ दिशा हाइलाइट करें' : 'Highlight on Compass'}</span>
        </button>
      </div>
    </div>
  );
};
