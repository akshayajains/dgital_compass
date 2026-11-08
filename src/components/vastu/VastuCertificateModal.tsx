import React, { useRef, useState } from 'react';
import { X, Share2, Download, Check, ShieldCheck, Sparkles, Award } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { toast } from 'sonner';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

interface VastuCertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'hi' | 'en';
  totalScore: number;
  ratingTitle: string;
  ratingColor: string;
  auspiciousCount: number;
  doshaCount: number;
  roomEvaluations: Array<{
    nameHi: string;
    nameEn: string;
    selectedDir?: string | null;
    status: 'auspicious' | 'moderate' | 'dosha' | 'neutral';
  }>;
  onHaptic?: (style?: ImpactStyle) => void;
}

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.spiritual.compass';

export const VastuCertificateModal: React.FC<VastuCertificateModalProps> = ({
  isOpen,
  onClose,
  language,
  totalScore,
  ratingTitle,
  ratingColor,
  auspiciousCount,
  doshaCount,
  roomEvaluations,
  onHaptic
}) => {
  const isHi = language === 'hi';
  const certificateRef = useRef<HTMLDivElement>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  if (!isOpen) return null;

  const triggerHaptic = (style = ImpactStyle.Light) => {
    try {
      Haptics.impact({ style });
    } catch {}
    onHaptic?.(style);
  };

  // 1-Tap WhatsApp Direct Share
  const handleWhatsAppShare = async () => {
    triggerHaptic(ImpactStyle.Medium);

    const entranceRoom = roomEvaluations.find(r => r.nameEn.toLowerCase().includes('door') || r.nameHi.includes('द्वार'));
    const poojaRoom = roomEvaluations.find(r => r.nameEn.toLowerCase().includes('temple') || r.nameHi.includes('मंदिर'));

    const text = [
      `🌟 *${isHi ? 'श्री वास्तु कुंडली प्रमाण पत्र' : 'Vedic Vastu Audit Certificate'}* 🌟`,
      `━━━━━━━━━━━━━━━━━━`,
      `🏡 *${isHi ? 'समग्र वास्तु स्कोर' : 'Overall Vastu Score'}:* ${totalScore}% — *${ratingTitle}*`,
      `✅ *${isHi ? 'शुभ व फलदायी कक्ष' : 'Auspicious Rooms'}:* ${auspiciousCount}`,
      `⚠️ *${isHi ? 'दोष निवारण अपेक्षित' : 'Remedies Recommended'}:* ${doshaCount}`,
      entranceRoom?.selectedDir ? `🚪 *${isHi ? 'मुख्य द्वार' : 'Main Entrance'}:* ${entranceRoom.selectedDir}` : '',
      poojaRoom?.selectedDir ? `🪔 *${isHi ? 'पूजा स्थल' : 'Prayer Room'}:* ${poojaRoom.selectedDir}` : '',
      `━━━━━━━━━━━━━━━━━━`,
      `✨ *${isHi ? 'डिजिटल कंपास व वैदिक वास्तु' : 'Digital Compass & Vastu'}* द्वारा प्रमाणित।`,
      `📲 ${isHi ? 'अपने घर का वास्तु व मुख्य द्वार अभी चेक करें:' : 'Check your home Vastu & main door here:'}`,
      `${PLAY_STORE_URL}`
    ].filter(Boolean).join('\n');

    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;

    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: isHi ? 'वास्तु कुंडली प्रमाण पत्र' : 'Vastu Certificate',
          text,
          url: PLAY_STORE_URL,
          dialogTitle: isHi ? 'व्हाट्सएप / सोशल मीडिया पर शेयर करें' : 'Share via WhatsApp'
        });
        return;
      } catch {}
    }

    try {
      window.open(whatsappUrl, '_blank');
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
      toast.success(isHi ? 'व्हाट्सएप खोला जा रहा है!' : 'Opening WhatsApp!');
    } catch {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
      toast.success(isHi ? 'प्रमाण पत्र विवरण कॉपी हो गया!' : 'Certificate copied to clipboard!');
    }
  };

  // Render Certificate to HTML5 Canvas and Download / Save
  const handleDownloadImage = async () => {
    triggerHaptic(ImpactStyle.Medium);
    setIsGeneratingImage(true);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');

      // Royal Sandalwood / Parchment Background
      const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
      bgGrad.addColorStop(0, '#FAF3E8');
      bgGrad.addColorStop(0.5, '#F5EADB');
      bgGrad.addColorStop(1, '#EFE0CB');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Gold Double Border
      ctx.strokeStyle = '#C9A67E';
      ctx.lineWidth = 14;
      ctx.strokeRect(36, 36, 1080 - 72, 1350 - 72);

      ctx.strokeStyle = '#8B5A2B';
      ctx.lineWidth = 3;
      ctx.strokeRect(56, 56, 1080 - 112, 1350 - 112);

      // Corner Ornaments
      const drawCorner = (x: number, y: number) => {
        ctx.fillStyle = '#8B5A2B';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCorner(56, 56);
      drawCorner(1080 - 56, 56);
      drawCorner(56, 1350 - 56);
      drawCorner(1080 - 56, 1350 - 56);

      // Header Om / Vedic Symbol
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8B5A2B';
      ctx.font = 'bold 44px serif';
      ctx.fillText('ॐ  श्री वास्तु देवाय नमः  ॐ', 540, 140);

      // Certificate Title
      ctx.fillStyle = '#3E2718';
      ctx.font = '900 52px serif';
      ctx.fillText(isHi ? 'गृह वास्तु कुंडली प्रमाण पत्र' : 'VASTU AUDIT CERTIFICATE', 540, 215);

      ctx.font = 'italic 26px sans-serif';
      ctx.fillStyle = '#6E4828';
      ctx.fillText(
        isHi ? 'वैदिक 16 ज़ोन व 32 देवता पद अनुसार ऊर्जा प्रमाणीकरण' : 'Vedic 16-Zone & 32-Pada Energy Verification',
        540,
        260
      );

      // Gold Divider Line
      ctx.strokeStyle = '#C9A67E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(180, 290);
      ctx.lineTo(900, 290);
      ctx.stroke();

      // Score Badge Box
      const scoreGrad = ctx.createLinearGradient(340, 320, 740, 500);
      scoreGrad.addColorStop(0, '#FFFFFF');
      scoreGrad.addColorStop(1, '#FFF9F0');
      ctx.fillStyle = scoreGrad;
      if (ctx.roundRect) {
        ctx.roundRect(340, 320, 400, 180, 24);
      } else {
        ctx.fillRect(340, 320, 400, 180);
      }
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Score Number
      ctx.fillStyle = totalScore >= 75 ? '#15803D' : totalScore >= 50 ? '#B45309' : '#B91C1C';
      ctx.font = '900 86px sans-serif';
      ctx.fillText(`${totalScore}%`, 540, 415);

      ctx.font = 'bold 30px sans-serif';
      ctx.fillStyle = '#3E2718';
      ctx.fillText(ratingTitle, 540, 465);

      // Auspicious vs Dosha counters
      ctx.font = 'bold 28px sans-serif';
      ctx.fillStyle = '#15803D';
      ctx.fillText(`✅ ${isHi ? 'शुभ कक्ष' : 'Auspicious'}: ${auspiciousCount}`, 360, 550);
      ctx.fillStyle = '#B45309';
      ctx.fillText(`⚠️ ${isHi ? 'सुधार अपेक्षित' : 'Remedies'}: ${doshaCount}`, 720, 550);

      // Rooms Grid Background Box
      ctx.fillStyle = '#FFFFFF';
      if (ctx.roundRect) {
        ctx.roundRect(100, 600, 880, 480, 20);
      } else {
        ctx.fillRect(100, 600, 880, 480);
      }
      ctx.strokeStyle = '#E2CFB8';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rooms List
      ctx.textAlign = 'left';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillStyle = '#3E2718';
      ctx.fillText(isHi ? 'कक्ष व दिशा विवरण (Room Audits):' : 'Room Layout Breakdown:', 130, 645);

      const displayRooms = roomEvaluations.slice(0, 7);
      displayRooms.forEach((r, idx) => {
        const yPos = 695 + idx * 52;
        const sym = r.status === 'auspicious' ? '✅' : r.status === 'dosha' ? '⚠️' : '🔹';
        const color = r.status === 'auspicious' ? '#15803D' : r.status === 'dosha' ? '#B91C1C' : '#3E2718';
        
        ctx.fillStyle = color;
        ctx.font = '24px sans-serif';
        const roomName = isHi ? r.nameHi : r.nameEn;
        const dir = r.selectedDir || (isHi ? 'सेट नहीं' : 'Not Set');
        ctx.fillText(`${sym} ${roomName}:`, 140, yPos);

        ctx.textAlign = 'right';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(`${dir} (${r.status.toUpperCase()})`, 940, yPos);
        ctx.textAlign = 'left';
      });

      // Seal & Authenticity Footer
      ctx.textAlign = 'center';
      ctx.fillStyle = '#8B5A2B';
      ctx.font = 'bold 26px serif';
      ctx.fillText('🏛️ प्रमाणित: डिजिटल कंपास व वैदिक वास्तु • 100% ऑफ़लाइन व सुरक्षित', 540, 1160);

      const dateStr = new Date().toLocaleDateString(isHi ? 'hi-IN' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      ctx.font = '22px sans-serif';
      ctx.fillStyle = '#6E4828';
      ctx.fillText(`${isHi ? 'दिनांक' : 'Date'}: ${dateStr}`, 540, 1205);

      // Play Store Download Link
      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = '#B45309';
      ctx.fillText(`Google Play Store: Digital Compass & Vastu`, 540, 1245);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const fileName = `Vastu_Certificate_${Date.now()}.jpg`;

      // If native, save to documents and share
      if (Capacitor.isNativePlatform()) {
        const base64Data = dataUrl.split(',')[1];
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Documents,
          recursive: true
        });

        await Share.share({
          title: isHi ? 'वास्तु प्रमाण पत्र' : 'Vastu Certificate',
          url: savedFile.uri,
          dialogTitle: isHi ? 'प्रमाण पत्र सहेजें या साझा करें' : 'Save or Share Certificate'
        });
        toast.success(isHi ? 'प्रमाण पत्र सहेजा गया!' : 'Certificate saved successfully!');
      } else {
        // Web fallback download link
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success(isHi ? 'प्रमाण पत्र डाउनलोड हो गया!' : 'Certificate downloaded!');
      }
    } catch (err) {
      console.error('Failed to generate certificate image:', err);
      toast.error(isHi ? 'प्रमाण पत्र जनरेट करने में त्रुटि' : 'Failed to generate certificate');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div 
        ref={certificateRef}
        className={cn(
          "w-full max-w-md p-5 rounded-3xl border shadow-2xl flex flex-col gap-4 z-50 animate-in zoom-in-95 max-h-[92vh] overflow-y-auto",
          "bg-[#FAF3E8] border-[#C9A67E] text-[#3E2718]"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C9A67E]/40">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-700" />
            <h3 className="font-serif font-black text-lg text-[#3E2718]">
              {isHi ? 'वास्तु कुंडली प्रमाण पत्र' : 'Vastu Audit Certificate'}
            </h3>
          </div>
          <button
            onClick={() => {
              triggerHaptic();
              onClose();
            }}
            className="p-1.5 rounded-full hover:bg-[#C9A67E]/20 text-[#3E2718] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Certificate Preview Card */}
        <div className="relative p-5 rounded-2xl border-2 border-dashed border-[#C9A67E] bg-white/70 shadow-inner flex flex-col items-center text-center">
          <div className="text-amber-800 font-serif font-black text-xs tracking-widest uppercase mb-1">
            ॐ श्री वास्तु देवाय नमः ॐ
          </div>
          <h4 className="font-serif font-black text-xl text-[#3E2718] mb-1">
            {isHi ? 'गृह वास्तु ऊर्जा प्रमाण पत्र' : 'Vedic Energy Certificate'}
          </h4>
          <p className="text-xs text-[#6E4828] mb-4">
            {isHi ? 'वैदिक 16 ज़ोन व 32 पद आधारित लाइव ऑडिट' : 'Certified 16-Zone & 32-Pada Live Evaluation'}
          </p>

          {/* Large Score Pill */}
          <div className="w-32 h-32 rounded-full border-4 border-amber-600 bg-[#FFF9F0] shadow-md flex flex-col items-center justify-center mb-3">
            <span className="text-3xl font-black text-amber-800">{totalScore}%</span>
            <span className="text-xs font-bold text-[#3E2718] px-2 truncate max-w-[100px]">{ratingTitle}</span>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs font-bold mb-4">
            <span className="text-emerald-700 bg-emerald-100/80 px-2.5 py-1 rounded-full border border-emerald-300">
              ✅ {isHi ? 'शुभ कक्ष' : 'Auspicious'}: {auspiciousCount}
            </span>
            <span className="text-amber-700 bg-amber-100/80 px-2.5 py-1 rounded-full border border-amber-300">
              ⚠️ {isHi ? 'सुधार अपेक्षित' : 'Remedies'}: {doshaCount}
            </span>
          </div>

          {/* Quick Room Snapshot */}
          <div className="w-full bg-[#FAF3E8]/80 rounded-xl p-3 border border-[#C9A67E]/40 text-left space-y-1.5 mb-2">
            {roomEvaluations.slice(0, 5).map((r, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#3E2718]">
                  {r.status === 'auspicious' ? '✅' : r.status === 'dosha' ? '⚠️' : '🔹'} {isHi ? r.nameHi : r.nameEn}
                </span>
                <span className="font-bold text-[#6E4828]">
                  {r.selectedDir || (isHi ? 'सेट नहीं' : 'Not Set')}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8B5A2B] mt-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isHi ? '100% गोपनीय व ऑफलाइन प्रमाणीकरण' : '100% Private & Verified Offline'}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          {/* WhatsApp Direct Share */}
          <button
            onClick={handleWhatsAppShare}
            className="flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-black text-sm shadow-md flex items-center justify-center gap-2 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>{copiedShare ? (isHi ? 'कॉपी हुआ!' : 'Copied!') : (isHi ? 'व्हाट्सएप पर भेजें' : 'Share WhatsApp')}</span>
          </button>

          {/* Download Image Button */}
          <button
            onClick={handleDownloadImage}
            disabled={isGeneratingImage}
            className="flex-1 py-3 px-4 rounded-2xl bg-[#5C3818] hover:bg-[#3E2718] active:scale-98 text-amber-100 font-black text-sm shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{isGeneratingImage ? (isHi ? 'बना रहे हैं...' : 'Generating...') : (isHi ? 'फोटो सहेजें' : 'Save Image')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
