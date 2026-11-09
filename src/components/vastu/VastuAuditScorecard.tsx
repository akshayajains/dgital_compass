import React, { useState, useMemo, useEffect } from 'react';
import { 
  ShieldCheck, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  Compass, 
  Share2, 
  RotateCcw, 
  ChevronDown, 
  ChevronUp,
  Info,
  Check,
  Building,
  Flame,
  Droplets,
  Wind,
  Mountain,
  Award
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
import { getAppThemePalette } from '@/lib/themePalettes';
import { CompassStyleId } from '@/types/compass';
import { VastuCertificateModal } from './VastuCertificateModal';

export interface VastuAuditScorecardProps {
  language: string;
  theme: string;
  selectedStyle?: CompassStyleId;
  variantId?: string | null;
  currentHeading: number | null;
  onHaptic?: (style?: ImpactStyle) => void;
}

export interface RoomDefinition {
  id: string;
  nameEn: string;
  nameHi: string;
  icon: string;
  weight: number;
  auspiciousDirections: string[];
  neutralDirections: string[];
  doshaDirections: string[];
  remedyEn: string;
  remedyHi: string;
}

export const VASTU_ROOM_DEFINITIONS: RoomDefinition[] = [
  {
    id: 'entrance',
    nameEn: 'Main Entrance (मुख्य द्वार)',
    nameHi: 'मुख्य द्वार (Main Door)',
    icon: '🚪',
    weight: 18,
    auspiciousDirections: ['N', 'NE', 'E'],
    neutralDirections: ['NW', 'W'],
    doshaDirections: ['S', 'SE', 'SW'],
    remedyEn: 'Place a brass Swastika, yellow marble threshold, or Surya Yantra at the entrance to block negative energy.',
    remedyHi: 'प्रवेश द्वार पर पीतल का स्वास्तिक, सूर्य यंत्र या पंचधातु पिरामिड लगाएं। दहलीज पर पीला रंग शुभ फल देता है।'
  },
  {
    id: 'pooja',
    nameEn: 'Mandir / Pooja Room',
    nameHi: 'पूजा घर / मंदिर (Mandir)',
    icon: '🪔',
    weight: 16,
    auspiciousDirections: ['NE', 'E', 'N'],
    neutralDirections: ['W'],
    doshaDirections: ['S', 'SW', 'SE', 'NW'],
    remedyEn: 'Keep deities facing East or West so worshipper faces East/North. Place copper kalash with Gangajal in Northeast.',
    remedyHi: 'ईशान कोण में गंगाजल रखें। भगवान का मुख पूर्व/पश्चिम रखें। सफेद या हल्के पीले संगमरमर का प्रयोग करें।'
  },
  {
    id: 'kitchen',
    nameEn: 'Kitchen / Fire Element',
    nameHi: 'रसोई घर (Kitchen)',
    icon: '🍳',
    weight: 16,
    auspiciousDirections: ['SE', 'NW'],
    neutralDirections: ['E', 'S'],
    doshaDirections: ['NE', 'SW', 'N'],
    remedyEn: 'Ensure cook faces East. If kitchen is in Northeast or Southwest, place a zinc/copper pyramid under the stove.',
    remedyHi: 'खाना बनाते समय मुख पूर्व दिशा में होना चाहिए। ईशान दोष होने पर गैस चूल्हे के नीचे तांबे/कांस्य का पिरामिड रखें।'
  },
  {
    id: 'master_bedroom',
    nameEn: 'Master Bedroom',
    nameHi: 'मास्टर शयन कक्ष (Master Bedroom)',
    icon: '🛏️',
    weight: 14,
    auspiciousDirections: ['SW', 'S', 'W'],
    neutralDirections: ['NW'],
    doshaDirections: ['NE', 'SE', 'N'],
    remedyEn: 'Sleep with head towards South or East for grounding energy. Avoid mirrors directly reflecting the bed.',
    remedyHi: 'सोते समय सिर दक्षिण या पूर्व दिशा में रखें। शयनकक्ष में भारी लकड़ी का पलंग और भूरे/हल्के रंग शांति प्रदान करते हैं।'
  },
  {
    id: 'living_room',
    nameEn: 'Living / Drawing Room',
    nameHi: 'बैठक कक्ष (Living Room)',
    icon: '🛋️',
    weight: 10,
    auspiciousDirections: ['N', 'E', 'NE', 'NW'],
    neutralDirections: ['W', 'S'],
    doshaDirections: ['SW'],
    remedyEn: 'Keep heavy furniture towards South and West; keep Northeast light and open with natural ventilation.',
    remedyHi: 'भारी फर्नीचर दक्षिण और पश्चिम में रखें। उत्तर-पूर्व को खुला, स्वच्छ और हल्के इनडोर पौधों से सजाएं।'
  },
  {
    id: 'study',
    nameEn: 'Study / Home Office',
    nameHi: 'अध्ययन कक्ष / ऑफिस (Study Room)',
    icon: '📚',
    weight: 8,
    auspiciousDirections: ['E', 'NE', 'N', 'W'],
    neutralDirections: ['NW'],
    doshaDirections: ['S', 'SW', 'SE'],
    remedyEn: 'Sit facing North or East while studying or working. Place a crystal globe or Saraswati Yantra on desk.',
    remedyHi: 'पढ़ते या काम करते समय मुख उत्तर या पूर्व में रखें। मेज पर स्फटिक ग्लोब या विद्या यंत्र लाभकारी होता है।'
  },
  {
    id: 'toilet',
    nameEn: 'Toilet / Washroom',
    nameHi: 'शौचालय / बाथरूम (Toilet)',
    icon: '🚻',
    weight: 10,
    auspiciousDirections: ['NW', 'W', 'S'],
    neutralDirections: ['SE'],
    doshaDirections: ['NE', 'SW', 'N', 'E'],
    remedyEn: 'Major dosha if in Northeast or Center. Keep sea salt in an open glass bowl, keep door closed, install zinc strip.',
    remedyHi: 'उत्तर-पूर्व या केंद्र में शौचालय महादोष है। कांच की कटोरी में साबुत समुद्री नमक रखें और शौचालय का दरवाजा बंद रखें।'
  },
  {
    id: 'water_tank',
    nameEn: 'Overhead / Water Tank',
    nameHi: 'जल संचय / टंकी (Water Tank)',
    icon: '💧',
    weight: 8,
    auspiciousDirections: ['SW', 'W', 'S'],
    neutralDirections: ['NW'],
    doshaDirections: ['NE', 'SE', 'N'],
    remedyEn: 'Overhead tanks should be in Southwest/West for stability. Underground storage must be in Northeast.',
    remedyHi: 'छत की भारी पानी की टंकी दक्षिण-पश्चिम (नैऋत्य) में होनी चाहिए। भूमिगत जल संचय ईशान कोण में श्रेष्ठ है।'
  }
];

const DIRECTION_LABELS: Record<string, { en: string; hi: string; element: string }> = {
  'N': { en: 'North', hi: 'उत्तर', element: 'Water (जल)' },
  'NE': { en: 'Northeast', hi: 'ईशान', element: 'Water/Spirit (ईशान्य)' },
  'E': { en: 'East', hi: 'पूर्व', element: 'Air (वायु)' },
  'SE': { en: 'Southeast', hi: 'आग्नेय', element: 'Fire (अग्नि)' },
  'S': { en: 'South', hi: 'दक्षिण', element: 'Earth (पृथ्वी)' },
  'SW': { en: 'Southwest', hi: 'नैऋत्य', element: 'Earth (पृथ्वी)' },
  'W': { en: 'West', hi: 'पश्चिम', element: 'Space (आकाश)' },
  'NW': { en: 'Northwest', hi: 'वायव्य', element: 'Air (वायु)' },
};

const ALL_DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export const VastuAuditScorecard: React.FC<VastuAuditScorecardProps> = ({
  language,
  theme,
  selectedStyle,
  variantId,
  currentHeading,
  onHaptic
}) => {
  const isHi = language === 'hi';
  const palette = useMemo(() => getAppThemePalette(selectedStyle, variantId), [selectedStyle, variantId]);
  const isLight = palette.isLight || theme === 'light' || theme === 'sandalwood' || theme === 'gold';

  // State: Record of room_id -> selected direction code ('N', 'NE', etc.)
  const [roomDirections, setRoomDirections] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('com.spiritual.compass.vastu_audit_rooms_v2');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to load Vastu audit room directions:', e);
    }
    return {};
  });

  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);
  const [showDoshaOnly, setShowDoshaOnly] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [showCertificateModal, setShowCertificateModal] = useState<boolean>(false);

  // Persist room directions
  useEffect(() => {
    try {
      localStorage.setItem('com.spiritual.compass.vastu_audit_rooms_v2', JSON.stringify(roomDirections));
    } catch (e) {
      console.error('Failed to save Vastu audit room directions:', e);
    }
  }, [roomDirections]);

  const handleSelectDirection = (roomId: string, dir: string) => {
    setRoomDirections(prev => ({ ...prev, [roomId]: dir }));
    try {
      Haptics.impact({ style: ImpactStyle.Light });
    } catch (e) {
      console.error('Haptics failed in VastuAuditScorecard direction select:', e);
    }
    onHaptic?.(ImpactStyle.Light);
  };

  const handleTagWithCurrentHeading = (roomId: string) => {
    if (currentHeading === null) return;
    const norm = ((currentHeading % 360) + 360) % 360;
    const index = Math.round(norm / 45) % 8;
    const dir = ALL_DIRECTIONS[index];
    handleSelectDirection(roomId, dir);
  };

  // Calculate room status and overall score
  const { totalScore, auditedCount, roomEvaluations, doshaCount, auspiciousCount } = useMemo(() => {
    let earnedWeight = 0;
    let totalPossibleWeight = 0;
    let doshas = 0;
    let auspicious = 0;

    const audited = Object.keys(roomDirections).filter(k => Boolean(roomDirections[k]));

    const evals = VASTU_ROOM_DEFINITIONS.map(room => {
      const selectedDir = roomDirections[room.id] || null;

      if (!selectedDir) {
        return {
          ...room,
          selectedDir: null,
          status: 'neutral' as const,
          scorePercent: 0,
          isPending: true
        };
      }

      totalPossibleWeight += room.weight;

      let status: 'auspicious' | 'neutral' | 'dosha' = 'neutral';
      let scorePercent = 0.5;

      if (room.auspiciousDirections.includes(selectedDir)) {
        status = 'auspicious';
        scorePercent = 1.0;
        earnedWeight += room.weight;
        auspicious++;
      } else if (room.doshaDirections.includes(selectedDir)) {
        status = 'dosha';
        scorePercent = 0.0;
        earnedWeight += 0;
        doshas++;
      } else {
        status = 'neutral';
        scorePercent = 0.55;
        earnedWeight += room.weight * 0.55;
      }

      return {
        ...room,
        selectedDir,
        status,
        scorePercent,
        isPending: false
      };
    });

    const finalPercent = totalPossibleWeight > 0 ? Math.round((earnedWeight / totalPossibleWeight) * 100) : null;

    return {
      totalScore: finalPercent,
      auditedCount: audited.length,
      roomEvaluations: evals,
      doshaCount: doshas,
      auspiciousCount: auspicious
    };
  }, [roomDirections]);

  // Overall Vastu Rating Badge
  const ratingDetails = useMemo(() => {
    if (totalScore === null || auditedCount === 0) {
      return {
        titleEn: 'Audit Pending — Configure room directions below',
        titleHi: 'ऑडिट प्रतीक्षारत — नीचे कमरों की दिशा सेट करें',
        color: isLight ? 'text-[#3E2718]' : 'text-amber-300',
        bg: isLight ? 'bg-gradient-to-r from-amber-50/90 via-[#FAF3E8] to-amber-50/90 border-[#C9A67E] text-[#3E2718]' : 'bg-amber-950/25 border-amber-500/30 text-stone-100',
        barColor: 'from-amber-500 to-amber-600'
      };
    }
    if (totalScore >= 88) {
      return {
        titleEn: 'Param Shubh (Excellent Vastu)',
        titleHi: 'परम शुभ (सर्वोत्तम वास्तु संतुलन)',
        color: isLight ? 'text-emerald-950 font-black' : 'text-emerald-400',
        bg: isLight ? 'bg-emerald-50/90 border-emerald-400/80 text-emerald-950' : 'bg-emerald-500/15 border-emerald-500/40 text-stone-100',
        barColor: 'from-emerald-500 to-green-400'
      };
    }
    if (totalScore >= 70) {
      return {
        titleEn: 'Shubh (Good Vastu Harmony)',
        titleHi: 'शुभ (सकारात्मक वास्तु ऊर्जा)',
        color: isLight ? 'text-emerald-900 font-black' : 'text-emerald-300',
        bg: isLight ? 'bg-emerald-50/70 border-emerald-400/60 text-emerald-950' : 'bg-emerald-500/10 border-emerald-500/30 text-stone-100',
        barColor: 'from-teal-500 to-emerald-400'
      };
    }
    if (totalScore >= 50) {
      return {
        titleEn: 'Madhyam (Moderate — Remedies Suggested)',
        titleHi: 'मध्यम (साधारण — दोष निवारण आवश्यक)',
        color: isLight ? 'text-amber-950 font-black' : 'text-amber-400',
        bg: isLight ? 'bg-amber-50/90 border-amber-400/60 text-amber-950' : 'bg-amber-500/15 border-amber-500/40 text-stone-100',
        barColor: 'from-amber-500 to-yellow-400'
      };
    }
    return {
      titleEn: 'Dosha Prabal (Significant Remedies Needed)',
      titleHi: 'दोष प्रबल (तत्काल वास्तु उपाय अनुशंसित)',
      color: isLight ? 'text-rose-950 font-black' : 'text-red-400',
      bg: isLight ? 'bg-rose-50/90 border-rose-400/60 text-rose-950' : 'bg-red-500/15 border-red-500/40 text-stone-100',
      barColor: 'from-red-500 to-rose-400'
    };
  }, [totalScore, auditedCount, isLight]);

  // Quick Preset: Auto-populate recommended Vedic directions
  const handleAutoPopulateVedicLayout = () => {
    const demo: Record<string, string> = {
      entrance: 'N',
      kitchen: 'SE',
      master_bedroom: 'SW',
      pooja: 'NE',
      living_room: 'E',
      toilet: 'NW',
      study: 'E',
      treasury: 'N'
    };
    setRoomDirections(demo);
    try {
      Haptics.impact({ style: ImpactStyle.Medium });
    } catch {}
    onHaptic?.(ImpactStyle.Medium);
  };

  const handleShareReport = async () => {
    const lines = [
      `🏡 ${isHi ? 'डिजिटल कंपास — वास्तु ऑडिट स्कोरकार्ड' : 'Digital Compass — Vastu Audit Scorecard'}`,
      `${isHi ? 'समग्र वास्तु स्कोर' : 'Overall Vastu Score'}: ${totalScore}% (${isHi ? ratingDetails.titleHi : ratingDetails.titleEn})`,
      `${isHi ? 'शुभ कक्ष' : 'Auspicious Rooms'}: ${auspiciousCount} | ${isHi ? 'वास्तु दोष' : 'Doshas'}: ${doshaCount}\n`,
      ...roomEvaluations.map(r => {
        const symbol = r.status === 'auspicious' ? '✅' : r.status === 'dosha' ? '⚠️' : '🔹';
        const dirName = r.selectedDir ? (isHi ? DIRECTION_LABELS[r.selectedDir]?.hi : DIRECTION_LABELS[r.selectedDir]?.en) : (isHi ? 'सेट नहीं' : 'Not set');
        return `${symbol} ${isHi ? r.nameHi : r.nameEn}: ${dirName} (${r.status.toUpperCase()})`;
      }),
      `\n━━━━━━━━━━━━━━━━━━`,
      `🧭 ${isHi ? '100% ऑफ़लाइन वैदिक वास्तु व दिशा सूचक ऐप डाउनलोड करें:' : 'Download 100% Offline Digital Vastu Compass App:'}`,
      `https://play.google.com/store/apps/details?id=com.spiritual.compass`
    ];
    const text = lines.join('\n');

    try {
      if (Capacitor.isNativePlatform()) {
        await Share.share({
          title: isHi ? 'वास्तु ऑडिट रिपोर्ट' : 'Vastu Audit Report',
          text,
          url: 'https://play.google.com/store/apps/details?id=com.spiritual.compass',
          dialogTitle: isHi ? 'वास्तु रिपोर्ट शेयर करें' : 'Share Vastu Report'
        });
      } else if (navigator.share) {
        await navigator.share({
          title: isHi ? 'वास्तु ऑडिट रिपोर्ट' : 'Vastu Audit Report',
          text
        });
      } else {
        await navigator.clipboard.writeText(text);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2500);
      }
    } catch (e) {
      console.error('Failed to share Vastu audit report:', e);
    }
  };

  const handleResetDefaults = () => {
    setRoomDirections({});
    try {
      localStorage.removeItem('com.spiritual.compass.vastu_audit_rooms_v2');
      Haptics.impact({ style: ImpactStyle.Medium });
    } catch (e) {
      console.error('Haptics failed in VastuAuditScorecard reset:', e);
    }
  };

  const filteredEvaluations = showDoshaOnly 
    ? roomEvaluations.filter(r => r.status === 'dosha')
    : roomEvaluations;

  return (
    <div className={cn(
      "w-full rounded-2xl border px-2.5 py-4 sm:px-4 sm:py-5 transition-all duration-300 shadow-md",
      palette.telemetryCardBg,
      palette.telemetryCardBorder,
      palette.isLight ? "text-stone-900" : "text-stone-100"
    )}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className={cn("text-base font-black tracking-tight flex items-center gap-1.5", palette.headingText)}>
              <span>{isHi ? 'वास्तु लाइव ऑडिट स्कोरकार्ड' : 'Vastu Live Audit Scorecard'}</span>
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
            </h3>
            <p className={cn("text-[12px] font-semibold mt-0.5", palette.isLight ? "text-stone-700" : "text-stone-300")}>
              {isHi ? 'गृह व कार्यालय कक्ष संरेखण और वैदिक दोष निवारण' : 'Vedic home alignment & instant remedial guide'}
            </p>
          </div>
        </div>

        <button
          onClick={handleResetDefaults}
          title={isHi ? "रीसेट करें" : "Reset defaults"}
          className={cn(
            "p-2 rounded-lg border text-xs transition-transform active:scale-90",
            palette.isLight ? "border-stone-300 text-stone-700 hover:bg-stone-200/60" : "border-white/10 text-stone-300 hover:bg-white/5"
          )}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Score Hero Card */}
      <div className={cn("p-4 rounded-2xl border mb-5 relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm", ratingDetails.bg)}>
        {/* Left Score Meter */}
        <div className="flex items-center gap-4">
          <div className="relative w-[7.5rem] h-[7.5rem] sm:w-20 sm:h-20 flex items-center justify-center shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path
                className={isLight ? "stroke-stone-300" : "stroke-white/15"}
                strokeWidth="3.5"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="stroke-current transition-all duration-1000 ease-out"
                strokeWidth="3.8"
                strokeDasharray={`${totalScore ?? 0}, 100`}
                strokeLinecap="round"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                style={{ stroke: totalScore === null ? (isLight ? '#C9A67E' : '#9CA3AF') : totalScore >= 70 ? '#10B981' : totalScore >= 50 ? '#F59E0B' : '#EF4444' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className={cn(
                "text-2xl font-black font-mono leading-none tracking-tight",
                isLight ? "text-[#3E2718]" : "text-stone-100"
              )}>
                {totalScore !== null ? `${totalScore}%` : '—'}
              </span>
              <span className={cn("text-[8px] font-bold uppercase tracking-wider mt-0.5", isLight ? "text-[#7D5226]" : "text-stone-400")}>
                {isHi ? 'स्कोर' : 'SCORE'}
              </span>
            </div>
          </div>

          <div className="flex flex-col text-left">
            <span className={cn("text-xs sm:text-sm font-black tracking-wide", ratingDetails.color)}>
              {isHi ? ratingDetails.titleHi : ratingDetails.titleEn}
            </span>
            <div className="flex items-center gap-2 mt-1.5 text-[11px] font-bold">
              <span className={cn(
                "px-2.5 py-0.5 rounded-full border shadow-2xs font-bold",
                auspiciousCount > 0
                  ? (isLight ? "bg-emerald-100 text-emerald-950 border-emerald-400 font-extrabold" : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40")
                  : (isLight ? "bg-[#FAF3E8] text-[#7D5226] border-[#C9A67E]/50" : "bg-white/5 text-stone-400 border-white/10")
              )}>
                ✓ {auspiciousCount} {isHi ? 'शुभ' : 'Auspicious'}
              </span>
              <span className={cn(
                "px-2.5 py-0.5 rounded-full border shadow-2xs font-bold",
                doshaCount > 0
                  ? (isLight ? "bg-rose-100 text-rose-950 border-rose-400 font-extrabold" : "bg-rose-500/20 text-rose-300 border-rose-500/40")
                  : (isLight ? "bg-[#FAF3E8] text-[#7D5226] border-[#C9A67E]/50" : "bg-stone-500/10 text-stone-400 border-stone-500/20")
              )}>
                ⚠ {doshaCount} {isHi ? 'दोष' : 'Dosha'}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons: Certificate & Share */}
        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
          <button
            onClick={() => {
              onHaptic?.(ImpactStyle.Medium);
              setShowCertificateModal(true);
            }}
            className="flex-1 sm:flex-initial px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
          >
            <Award className="w-4 h-4 text-amber-200" />
            <span>{isHi ? 'वास्तु प्रमाण पत्र' : 'Vastu Certificate'}</span>
          </button>

          <button
            onClick={handleShareReport}
            className="flex-1 sm:flex-initial px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
          >
            {copiedShare ? (
              <>
                <Check className="w-4 h-4 text-stone-950" />
                <span>{isHi ? 'कॉपी हुआ!' : 'Copied!'}</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-stone-950" />
                <span>{isHi ? 'रिपोर्ट शेयर' : 'Share'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Filter Tabs & Quick Action */}
      <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
        <span className={cn("text-xs font-black uppercase tracking-wider", palette.headingText)}>
          {isHi ? 'कक्ष व दिशा निर्धारण:' : 'Room & Direction Audit:'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleAutoPopulateVedicLayout}
            title={isHi ? "आदर्श वैदिक लेआउट सेट करें" : "Auto-fill recommended layout"}
            className={cn(
              "text-[11px] font-black px-2.5 py-1 rounded-full border transition-all active:scale-95 flex items-center gap-1 shadow-2xs",
              palette.isLight ? "bg-[#FAF3E8] border-[#C9A67E]/70 text-[#7D5226] hover:bg-[#F0E4D2]" : "bg-white/10 border-white/15 text-amber-300 hover:text-white"
            )}
          >
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>{isHi ? 'आदर्श लेआउट भरें' : 'Auto-Fill Ideal'}</span>
          </button>
          <button
            onClick={() => setShowDoshaOnly(!showDoshaOnly)}
            className={cn(
              "text-[11px] font-black px-2.5 py-1 rounded-full border transition-all active:scale-95 shadow-2xs",
              showDoshaOnly
                ? "bg-rose-500 text-white border-rose-600 shadow-sm"
                : (palette.isLight ? "bg-[#FAF3E8] border-[#C9A67E]/70 text-[#5C3818]" : `${palette.pillBg} ${palette.pillBorder} ${palette.pillUnitText}`)
            )}
          >
            {showDoshaOnly ? (isHi ? 'दोष केवल (सक्रिय)' : 'Doshas Only') : (isHi ? 'सभी कक्ष' : 'All Rooms')}
          </button>
        </div>
      </div>

      {/* Room Audit Cards */}
      <div className="space-y-2.5">
        {filteredEvaluations.map((room) => {
          const isExpanded = expandedRoomId === room.id;
          const isAuspicious = room.status === 'auspicious';
          const isDosha = room.status === 'dosha';

          return (
            <div
              key={room.id}
              className={cn(
                "rounded-2xl border transition-all duration-200 overflow-hidden shadow-xs",
                palette.isLight
                  ? (isAuspicious
                      ? "bg-emerald-500/10 border-emerald-400/60 hover:border-emerald-500 text-[#143d2b]"
                      : isDosha
                      ? "bg-rose-500/10 border-rose-400/60 hover:border-rose-500 text-[#4a1818]"
                      : "bg-[#FAF3E8]/95 border-[#C9A67E]/60 hover:border-amber-500 text-[#3E2718]")
                  : (isAuspicious
                      ? "bg-black/35 border-emerald-500/30 hover:bg-black/50"
                      : isDosha
                      ? "bg-black/35 border-rose-500/30 hover:bg-black/50"
                      : "bg-black/30 border-white/10 hover:bg-black/40")
              )}
            >
              {/* Main Room Row */}
              <div 
                onClick={() => setExpandedRoomId(isExpanded ? null : room.id)}
                className="p-3 flex items-center justify-between cursor-pointer select-none"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl shrink-0">{room.icon}</span>
                  <div className="flex flex-col text-left">
                    <span className={cn("text-xs font-black leading-tight", palette.headingText)}>
                      {isHi ? room.nameHi : room.nameEn}
                    </span>
                    <span className={cn(
                      "text-[12px] font-bold mt-0.5 flex items-center gap-1",
                      !room.selectedDir 
                        ? (palette.isLight ? "text-[#7D5226]" : "text-stone-300") 
                        : isAuspicious 
                        ? (palette.isLight ? "text-emerald-800" : "text-emerald-400") 
                        : isDosha 
                        ? (palette.isLight ? "text-rose-800" : "text-rose-400") 
                        : (palette.isLight ? "text-[#5C3818]" : palette.pillUnitText)
                    )}>
                      {!room.selectedDir
                        ? (isHi ? '○ दिशा सेट नहीं है (टैप करें)' : '○ Direction not set (tap)')
                        : `${isAuspicious ? '✓ ' + (isHi ? 'शुभ स्थिति' : 'Auspicious') : isDosha ? '⚠ ' + (isHi ? 'वास्तु दोष' : 'Vastu Dosha') : '• ' + (isHi ? 'सामान्य' : 'Neutral')} (${isHi ? DIRECTION_LABELS[room.selectedDir]?.hi : DIRECTION_LABELS[room.selectedDir]?.en})`
                      }
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Current Direction Badge */}
                  <span className={cn(
                    "px-2.5 py-1 rounded-xl font-black text-xs font-mono border tracking-tight shadow-2xs",
                    !room.selectedDir
                      ? (palette.isLight ? "bg-[#F0E4D2] text-[#5C3818] border-[#C9A67E]/70 font-black" : "bg-white/5 text-stone-300 border-white/10")
                      : isAuspicious
                      ? "bg-emerald-100 text-emerald-950 border-emerald-400 shadow-xs font-black"
                      : isDosha
                      ? "bg-rose-100 text-rose-950 border-rose-400 shadow-xs font-black"
                      : (palette.isLight ? "bg-[#F0E4D2] text-[#5C3818] border-[#C9A67E]/60 font-black" : `${palette.pillBg} ${palette.pillBorder} ${palette.pillUnitText}`)
                  )}>
                    {room.selectedDir ?? (isHi ? 'सेट करें' : 'Set')}
                  </span>

                  {isExpanded ? (
                    <ChevronUp className={cn("w-4 h-4", palette.isLight ? "text-[#7D5226]" : "text-stone-300")} />
                  ) : (
                    <ChevronDown className={cn("w-4 h-4", palette.isLight ? "text-[#7D5226]" : "text-stone-300")} />
                  )}
                </div>
              </div>

              {/* Expanded Direction Selector & Remedy Accordion */}
              {isExpanded && (
                <div className={cn(
                  "p-3 pt-0 border-t flex flex-col gap-3",
                  palette.isLight ? "border-[#C9A67E]/30 bg-[#F5EADB]/40" : "border-white/10 bg-black/20"
                )}>
                  {/* Direction Picker Buttons */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between mb-2 flex-wrap gap-1">
                      <span className={cn("text-[12px] font-bold uppercase tracking-wider", palette.isLight ? "text-[#7D5226]" : "text-stone-300")}>
                        {isHi ? 'दिशा चुनें:' : 'Select Direction:'}
                      </span>
                      {currentHeading !== null && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTagWithCurrentHeading(room.id);
                          }}
                          className={cn(
                            "flex items-center gap-1.5 text-[11px] font-black px-2.5 py-1 rounded-lg border transition-all active:scale-95 shadow-2xs",
                            palette.isLight ? "bg-amber-100/90 text-amber-950 border-amber-400 hover:bg-amber-200" : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                          )}
                        >
                          <Compass className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span>{isHi ? `वर्तमान दिशा (${Math.round(currentHeading)}°) से सेट करें` : `Set Live Heading (${Math.round(currentHeading)}°)`}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {ALL_DIRECTIONS.map(dir => {
                        const isSelected = room.selectedDir === dir;
                        const isDirAuspicious = room.auspiciousDirections.includes(dir);
                        const isDirDosha = room.doshaDirections.includes(dir);

                        return (
                          <button
                            key={dir}
                            onClick={() => handleSelectDirection(room.id, dir)}
                            className={cn(
                              "py-2 px-1 rounded-xl text-xs font-black font-mono border transition-all active:scale-95 flex flex-col items-center shadow-2xs",
                              isSelected
                                ? (isDirAuspicious
                                    ? "bg-emerald-600 text-white border-emerald-700 shadow-md font-black"
                                    : isDirDosha
                                    ? "bg-rose-600 text-white border-rose-700 shadow-md font-black"
                                    : "bg-amber-500 text-stone-950 border-amber-600 shadow-md font-black")
                                : (palette.isLight
                                    ? "bg-[#FAF3E8] text-[#3E2718] border-[#C9A67E]/50 hover:bg-[#F0E4D2]"
                                    : "bg-white/5 text-stone-300 border-white/10 hover:bg-white/10")
                            )}
                          >
                            <span>{dir}</span>
                            <span className="text-[8px] font-bold opacity-80 mt-0.5">
                              {isHi ? DIRECTION_LABELS[dir]?.hi : DIRECTION_LABELS[dir]?.en}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Remedial Guidance Box */}
                  <div className={cn(
                    "p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2 shadow-2xs",
                    palette.isLight
                      ? (isDosha
                        ? "bg-rose-500/12 border-rose-300 text-[#4a1818]"
                        : "bg-amber-500/12 border-amber-300 text-[#5C3818]")
                      : (isDosha
                        ? "bg-red-500/10 border-red-500/30 text-red-200"
                        : "bg-amber-500/10 border-amber-500/30 text-amber-200")
                  )}>
                    <Info className={cn("w-4 h-4 shrink-0 mt-0.5", palette.isLight ? (isDosha ? "text-rose-700" : "text-amber-700") : "text-amber-400")} />
                    <div>
                      <span className={cn("font-black block mb-0.5", palette.isLight ? (isDosha ? "text-rose-900" : "text-amber-900") : "text-amber-400")}>
                        {isDosha ? (isHi ? 'दोष निवारण उपाय:' : 'Vedic Remedy:') : (isHi ? 'वास्तु मार्गदर्शन:' : 'Vedic Guidance:')}
                      </span>
                      <span className={cn("font-medium", palette.isLight ? "text-[#3E2718]" : "text-stone-300")}>
                        {isHi ? room.remedyHi : room.remedyEn}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Vastu Certificate Modal */}
      {showCertificateModal && (
        <VastuCertificateModal
          isOpen={showCertificateModal}
          onClose={() => setShowCertificateModal(false)}
          language={isHi ? 'hi' : 'en'}
          totalScore={totalScore ?? 0}
          ratingTitle={isHi ? ratingDetails.titleHi : ratingDetails.titleEn}
          ratingColor={ratingDetails.color}
          auspiciousCount={auspiciousCount}
          doshaCount={doshaCount}
          roomEvaluations={roomEvaluations}
          onHaptic={onHaptic}
        />
      )}
    </div>
  );
};
