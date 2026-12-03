import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, Sparkles, AlertTriangle, CheckCircle2, RefreshCw, Zap, Download, Lock, Share2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getDevtaPadaAtDegree } from '@/data/devtaData';
import { toast } from 'sonner';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { PiPCompassWidget } from './PiPCompassWidget';

interface ARVastuScannerProps {
  isOpen: boolean;
  onClose: () => void;
  heading: number | null;
  pitch?: number;
  roll?: number;
  directionName: string;
  selectedRoom: string;
  language: string;
  themeColor: string;
  onHaptic: () => void;
}

const ROOM_VASTU_DATA: Record<string, { label: string; labelHi: string; goodZones: string[]; badZones: string[]; remedy: string; remedyHi: string }> = {
  entrance: {
    label: 'Main Door / Entrance',
    labelHi: 'मुख्य द्वार',
    goodZones: ['N', 'NNE', 'NE', 'ENE', 'E', 'W', 'WNW', 'NNW'],
    badZones: ['S', 'SSW', 'SW', 'WSW', 'SE', 'SSE', 'ESE'],
    remedy: 'Supreme Entrance Padas: N3, N4, E3, E4, S4, W3, W4. Place a brass Swastika or copper threshold strip.',
    remedyHi: 'श्रेष्ठ मुख्य द्वार पद: N3, N4, E3, E4, S4, W3, W4। चौखट पर पीतल का स्वस्तिक अथवा तांबे की पट्टी लगाएं।'
  },
  pooja: {
    label: 'Pooja / Mandir',
    labelHi: 'पूजा घर / मंदिर',
    goodZones: ['NE', 'NNE', 'ENE', 'E', 'N', 'W'],
    badZones: ['S', 'SSW', 'SW', 'SE', 'SSE', 'WNW'],
    remedy: 'Keep idols facing East or West in Ishanya (NE), and light a brass Diya daily.',
    remedyHi: 'मंदिर ईशान कोण (NE) में रखें, शुद्ध जल का कलश रखें और प्रतिदिन दीप प्रज्वलित करें।'
  },
  kitchen: {
    label: 'Kitchen / Stove',
    labelHi: 'रसोईघर / चूल्हा',
    goodZones: ['SE', 'SSE', 'NW'],
    badZones: ['NE', 'NNE', 'SW', 'SSW', 'N'],
    remedy: 'Place a natural green marble stone or Baroda green slab beneath the stove if in NE/N.',
    remedyHi: 'यदि चूल्हा उत्तर/ईशान में हो तो उसके नीचे प्राकृतिक हरा मार्बल (बड़ौदा ग्रीन) रखें।'
  },
  master_bedroom: {
    label: 'Master Bedroom',
    labelHi: 'मास्टर बेडरूम',
    goodZones: ['SW', 'S', 'W', 'WSW'],
    badZones: ['NE', 'SE', 'SSW', 'ESE', 'WNW'],
    remedy: 'Sleep with head towards South or East. Avoid mirrors facing the bed.',
    remedyHi: 'सिर दक्षिण अथवा पूर्व दिशा में रखकर सोएं। बिस्तर के सामने दर्पण न रखें।'
  },
  cash: {
    label: 'Cash Locker / Wealth',
    labelHi: 'तिजोरी / धन स्थान',
    goodZones: ['N', 'NNE', 'SW', 'W'],
    badZones: ['SSW', 'SE', 'ESE', 'WNW'],
    remedy: 'Place locker in SW/South wall opening towards North (Kubera direction) with a silver coin inside.',
    remedyHi: 'तिजोरी का मुख उत्तर (कुबेर दिशा) की ओर खुलने वाला रखें और अंदर चांदी का सिक्का रखें।'
  },
  study: {
    label: 'Study / Library',
    labelHi: 'अध्ययन कक्ष',
    goodZones: ['WSW', 'NE', 'E', 'N', 'W'],
    badZones: ['SSW', 'SE', 'ESE', 'WNW'],
    remedy: 'WSW (Vidya zone) and NE are supreme for study. Sit facing East or North.',
    remedyHi: 'अध्ययन के लिए WSW (विद्या क्षेत्र) और ईशान (NE) सर्वश्रेष्ठ हैं। पढ़ते समय मुख पूर्व या उत्तर रखें।'
  },
  bathroom: {
    label: 'Toilet / Bathroom',
    labelHi: 'शौचालय / बाथरूम',
    goodZones: ['SSW', 'WNW', 'ESE'],
    badZones: ['NE', 'NNE', 'SW', 'N', 'E', 'S', 'SE'],
    remedy: 'Only SSW (Disposal) & WNW (Detox) are ideal for toilets. Keep sea salt & apply metal strip around the frame.',
    remedyHi: 'शौचालय के लिए केवल SSW (विसर्जन) और WNW उत्तम हैं। समुद्री नमक का कटोरा रखें।'
  }
};

// Multi-tier fallback for camera stream across mobile devices & WebViews
const getCameraStream = async (): Promise<MediaStream> => {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    throw new Error('Camera API (getUserMedia) not supported in this environment');
  }

  const constraintTiers: MediaStreamConstraints[] = [
    // Tier 1: Ideal environment lens with 1080p/720p ideal
    {
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 }
      },
      audio: false
    },
    // Tier 2: Ideal environment without high resolution restriction
    {
      video: {
        facingMode: { ideal: 'environment' }
      },
      audio: false
    },
    // Tier 3: Direct facingMode
    {
      video: {
        facingMode: 'environment'
      },
      audio: false
    },
    // Tier 4: Generic video
    {
      video: true,
      audio: false
    }
  ];

  let lastError: any = null;
  for (const constraints of constraintTiers) {
    try {
      const s = await navigator.mediaDevices.getUserMedia(constraints);
      return s;
    } catch (err) {
      lastError = err;
      console.warn('AR Camera constraints attempt failed, trying fallback:', constraints, err);
    }
  }

  throw lastError || new Error('Camera not accessible');
};

export const ARVastuScanner = ({
  isOpen,
  onClose,
  heading,
  pitch = 0,
  roll = 0,
  directionName,
  selectedRoom,
  language,
  themeColor,
  onHaptic,
}: ARVastuScannerProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState<boolean>(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [frozenHeading, setFrozenHeading] = useState<number | null>(null);
  const [activeRoom, setActiveRoom] = useState<string>(selectedRoom || 'entrance');

  const liveDeg = heading !== null ? heading : 0;
  const curDeg = frozenHeading !== null ? frozenHeading : liveDeg;
  const currentDevta = getDevtaPadaAtDegree(curDeg);
  const roomConfig = ROOM_VASTU_DATA[activeRoom] || ROOM_VASTU_DATA.entrance;

  // Determine exact 16-Zone MahaVastu sector (22.5° each)
  const get16ZoneCode = (deg: number): string => {
    const zones16 = [
      'N', 'NNE', 'NE', 'ENE',
      'E', 'ESE', 'SE', 'SSE',
      'S', 'SSW', 'SW', 'WSW',
      'W', 'WNW', 'NW', 'NNW'
    ];
    const d = ((deg % 360) + 360) % 360;
    const index = Math.floor(((d + 11.25) % 360) / 22.5);
    return zones16[index];
  };

  const sectorCode = get16ZoneCode(curDeg);
  const isAuspicious = roomConfig.goodZones.includes(sectorCode);
  const isSevereDosha = roomConfig.badZones.includes(sectorCode);

  const startStream = async () => {
    try {
      stopCamera();
      setCameraError(null);
      const stream = await getCameraStream();
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.setAttribute('webkit-playsinline', 'true');
        videoRef.current.muted = true;
        const p = videoRef.current.play();
        if (p !== undefined) {
          p.catch((e) => console.warn('AR scanner video play error:', e));
        }
      }
    } catch (err: any) {
      console.warn('AR Camera error:', err);
      const msg = (err && err.name) || (err && err.message) || '';
      if (/NotReadableError|NotReadable|TrackStartError/i.test(msg) || /device in use/i.test(msg)) {
        setCameraError(language === 'hi' ? 'कैमरा उपयोग में है — अन्य ऐप बंद करें और पुनः प्रयास करें।' : 'Camera is currently in use by another application. Close it and try again.');
      } else if (/NotAllowedError|PermissionDenied|SecurityError/i.test(msg)) {
        setCameraError(language === 'hi' ? 'कैमरा अनुमति आवश्यक है। सेटिंग्स में जाकर अनुमति दें।' : 'Camera permission denied. Enable in app settings.');
      } else if (/OverconstrainedError|Overconstrained/i.test(msg)) {
        setCameraError(language === 'hi' ? 'डिवाइस अनुकूलन समस्या: कैमरा उपलब्ध नहीं है।' : 'Camera constraints could not be satisfied for this device.');
      } else {
        setCameraError(language === 'hi' ? 'कैमरा शुरू करने में असमर्थ' : 'Camera stream unavailable.');
      }
    }
  };

  // Start Camera on Open
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }

    startStream();

    return () => {
      stopCamera();
    };
  }, [isOpen, language]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        try { track.stop(); } catch (e) { console.error('Failed to stop camera track:', e); }
      });
      streamRef.current = null;
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (track && (track.getCapabilities as any)?.().torch) {
      try {
        await (track.applyConstraints as any)({
          advanced: [{ torch: !torchOn }]
        });
        setTorchOn(!torchOn);
        onHaptic();
      } catch (e) {
        toast.info('Torch not supported on this lens');
      }
    } else {
      toast.info('Flashlight not supported on this device lens');
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    onHaptic();
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1280;
    canvas.height = videoRef.current.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      
      // Draw watermark and HUD telemetry
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(20, canvas.height - 130, canvas.width - 40, 110);
      
      const isAuspiciousDoor = ['N3', 'N4', 'N5', 'E3', 'E4', 'S3', 'S4', 'W3', 'W4'].includes(currentDevta.id);
      const doorVerdict = isAuspiciousDoor ? '★ शुभ मुख्य द्वार (Auspicious Door)' : 'सामान्य / दोष निवारण अपेक्षित';

      ctx.fillStyle = '#DAA520';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`DIGITAL COMPASS AR VASTU AUDIT — ${Math.round(curDeg)}° ${directionName}`, 40, canvas.height - 85);
      
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(`Zone: ${sectorCode} | Pada: ${currentDevta.name} (${currentDevta.id}) | ${activeRoom === 'entrance' ? doorVerdict : roomConfig.label}`, 40, canvas.height - 48);

      ctx.fillStyle = '#C9A67E';
      ctx.font = 'italic 14px sans-serif';
      ctx.fillText('100% Offline & Private • Google Play: Digital Compass & Vastu', 40, canvas.height - 25);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setCapturedImage(dataUrl);
      toast.success(language === 'hi' ? 'फोटो कैप्चर हो गई!' : 'AR Audit Photo captured!');
    }
  };

  const handleSaveOrSharePhoto = async () => {
    if (!capturedImage) return;
    onHaptic();

    const fileName = `Vastu_AR_${Date.now()}.jpg`;

    // 1. Native Capacitor Filesystem & Share for Android / iOS
    if (Capacitor.isNativePlatform()) {
      try {
        const base64Data = capturedImage.includes(',') ? capturedImage.split(',')[1] : capturedImage;
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Documents,
          recursive: true
        });

        // Trigger native share so user can save directly to Photos/Gallery, WhatsApp, Drive, etc.
        try {
          await Share.share({
            title: language === 'hi' ? 'दिशा ज्ञान AR वास्तु ऑडिट' : 'Digital Compass AR Vastu Audit',
            text: `Vastu Audit Photo - ${Math.round(curDeg)}° ${directionName} (${roomConfig.label})`,
            url: savedFile.uri,
            dialogTitle: language === 'hi' ? 'फोटो सहेजें या साझा करें' : 'Save or Share AR Photo',
          });
          toast.success(language === 'hi' ? 'गैलरी में सहेजा गया / साझा किया गया!' : 'Saved to Documents / Shared successfully!');
          return;
        } catch {
          toast.success(language === 'hi' ? 'फ़ाइल दस्तावेज़ फ़ोल्डर में सहेजी गई!' : 'Image saved to Documents folder!');
          return;
        }
      } catch (err) {
        console.warn('Native filesystem write error, falling back:', err);
      }
    }

    // 2. Web Share API with File (Supported in Android Chrome / WebViews)
    if (navigator.share && navigator.canShare) {
      try {
        const res = await fetch(capturedImage);
        const blob = await res.blob();
        const file = new File([blob], fileName, { type: 'image/jpeg' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: language === 'hi' ? 'दिशा ज्ञान AR वास्तु ऑडिट' : 'Digital Compass AR Vastu Audit',
            text: `Vastu Audit: ${Math.round(curDeg)}° ${directionName}`
          });
          toast.success(language === 'hi' ? 'सफलतापूर्वक साझा किया गया!' : 'Shared successfully!');
          return;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        console.warn('Web Share failed, fallback to download:', err);
      }
    }

    // 3. Browser direct blob anchor download fallback
    try {
      const link = document.createElement('a');
      link.href = capturedImage;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(language === 'hi' ? 'फोटो डाउनलोड हो गई!' : 'Photo downloaded!');
    } catch {
      toast.error(language === 'hi' ? 'फोटो सहेजने में विफल' : 'Failed to save photo');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[130] bg-black flex flex-col justify-between overflow-hidden">
      {/* Live Video Feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Top HUD Controls & Compass Tape */}
      <div className="relative z-20 pt-6 px-4 flex flex-col items-center bg-gradient-to-b from-black/80 via-black/40 to-transparent pb-6">
        <div className="w-full flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
            <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white drop-shadow">
              {language === 'hi' ? 'लाइव AR वास्तु स्कैनर' : 'LIVE AR VASTU SCANNER'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onHaptic();
                if (frozenHeading !== null) {
                  setFrozenHeading(null);
                  toast.info(language === 'hi' ? 'लाइव AR स्कैनर जारी' : 'Live AR Scanner Resumed');
                } else {
                  setFrozenHeading(liveDeg);
                  toast.success(language === 'hi' ? `रीडिंग स्थिर: ${Math.round(liveDeg)}° (${sectorCode})` : `Reading Held at ${Math.round(liveDeg)}° (${sectorCode})`);
                }
              }}
              className={cn(
                "px-3 py-1.5 rounded-full border backdrop-blur-md active:scale-90 transition-all flex items-center gap-1.5 text-[12px] font-black uppercase tracking-wider",
                frozenHeading !== null
                  ? "bg-amber-500 border-amber-300 text-stone-950 shadow-[0_0_14px_rgba(245,158,11,0.6)]"
                  : "bg-black/60 border-white/20 text-white"
              )}
              title={language === 'hi' ? 'रीडिंग स्थिर करें (Hold / Freeze)' : 'Hold / Freeze Reading'}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{frozenHeading !== null ? (language === 'hi' ? 'स्थिर' : 'HELD') : (language === 'hi' ? 'होल्ड' : 'HOLD')}</span>
            </button>

            <button
              onClick={onClose}
              className="p-2.5 rounded-full bg-black/60 border border-white/20 text-white backdrop-blur-md active:scale-90 transition-transform"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Top Floating Compass Tape (Degrees Ribbon) */}
        <div className="w-full max-w-sm h-12 bg-black/50 backdrop-blur-md rounded-2xl border border-white/20 relative overflow-hidden flex items-center justify-center">
          <div className="absolute inset-y-0 w-1 bg-amber-400 z-10" />
          <div
            className="flex items-center gap-8 text-white font-mono text-xs font-bold transition-transform duration-100 ease-out"
            style={{ transform: `translateX(${-((curDeg % 360) * 4)}px)` }}
          >
            {Array.from({ length: 72 }).map((_, i) => {
              const deg = i * 10;
              const isCard = deg % 90 === 0;
              return (
                <div key={i} className="flex flex-col items-center shrink-0 w-8">
                  <span className={cn("text-[12px]", isCard ? "text-amber-400 font-black text-xs" : "text-stone-300")}>
                    {isCard ? (deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : 'W') : `${deg}°`}
                  </span>
                  <div className={cn("w-0.5 bg-white/40", isCard ? "h-3 bg-amber-400" : "h-1.5")} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Room Mode Chips */}
        <div className="w-full max-w-sm flex items-center gap-1.5 overflow-x-auto scrollbar-none pt-2">
          {Object.entries(ROOM_VASTU_DATA).map(([key, data]) => {
            const isActive = activeRoom === key;
            return (
              <button
                key={key}
                onClick={() => {
                  onHaptic();
                  setActiveRoom(key);
                }}
                className={cn(
                  "px-2.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider whitespace-nowrap border transition-all pointer-events-auto",
                  isActive
                    ? "bg-amber-500 text-stone-950 border-amber-300 shadow-md"
                    : "bg-black/50 text-white/90 border-white/20 hover:bg-black/70"
                )}
              >
                {language === 'hi' ? data.labelHi : data.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center Holographic Reticle & Vastu Status */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center pointer-events-none p-4">
        {/* Picture-in-Picture Live Compass & Upright Level Guard */}
        <PiPCompassWidget
          heading={curDeg}
          pitch={pitch}
          roll={roll}
          language={language}
          mode="upright"
          className="absolute top-2 right-3 z-20"
        />

        {/* Holographic Target Rings */}
        <div className="relative w-64 h-64 flex items-center justify-center">
          <div className={cn(
            "absolute inset-0 rounded-full border-2 border-dashed animate-[spin_20s_linear_infinite] opacity-60",
            isAuspicious ? "border-emerald-400" : isSevereDosha ? "border-red-500" : "border-amber-400"
          )} />
          
          <div className={cn(
            "w-48 h-48 rounded-full border border-white/30 backdrop-blur-[2px] flex flex-col items-center justify-center text-center p-3 shadow-2xl transition-colors duration-500",
            isAuspicious ? "bg-emerald-950/30 border-emerald-400/50" : isSevereDosha ? "bg-red-950/30 border-red-500/50" : "bg-amber-950/30 border-amber-400/50"
          )}>
            <span className="text-3xl font-black text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {Math.round(curDeg)}°
            </span>
            <span className="text-sm font-black uppercase tracking-widest mt-0.5" style={{ color: themeColor }}>
              {directionName}
            </span>

            {/* Devta Pada Badge */}
            <div className="mt-2 px-2.5 py-0.5 rounded-full bg-black/60 border border-white/20 text-[12px] font-black text-amber-300">
              {currentDevta.name} ({currentDevta.id})
            </div>
          </div>
        </div>

        {/* Floating Zone & Dosha Diagnosis Pill */}
        <div className="mt-4 w-full max-w-xs px-4 py-3 rounded-2xl bg-black/70 backdrop-blur-md border border-white/20 text-center shadow-xl">
          <div className="flex items-center justify-center gap-1.5 mb-1">
            {activeRoom === 'entrance' ? (
              ['N3', 'N4', 'N5', 'E3', 'E4', 'S3', 'S4', 'W3', 'W4'].includes(currentDevta.id) ? (
                <>
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                    {language === 'hi' ? `🌟 शुभ मुख्य द्वार (${currentDevta.id})` : `🌟 Auspicious Door (${currentDevta.id})`}
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                    {language === 'hi' ? `द्वार: ${currentDevta.name} (${currentDevta.id})` : `Door: ${currentDevta.name} (${currentDevta.id})`}
                  </span>
                </>
              )
            ) : isAuspicious ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                  {roomConfig.label}: {language === 'hi' ? 'शुभ दिशा' : 'Auspicious Zone'}
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className={cn("w-4 h-4 shrink-0", isSevereDosha ? "text-red-400" : "text-amber-400")} />
                <span className={cn(
                  "text-xs font-black uppercase tracking-wider",
                  isSevereDosha ? "text-red-400" : "text-amber-400"
                )}>
                  {roomConfig.label}: {language === 'hi' ? 'वास्तु दोष' : 'Dosha Detected'}
                </span>
              </>
            )}
          </div>

          <p className="text-[11px] text-stone-300 leading-snug">
            {activeRoom === 'entrance' && ['N3', 'N4', 'N5', 'E3', 'E4', 'S3', 'S4', 'W3', 'W4'].includes(currentDevta.id)
              ? (language === 'hi' ? 'वैदिक राजद्वार पद — धन, यश, शांति व अखंड ऐश्वर्य कारक।' : 'Auspicious Rajadwara Pada — ensures prosperity, harmony and abundance.')
              : (language === 'hi' ? roomConfig.remedyHi : roomConfig.remedy)}
          </p>
        </div>
      </div>

      {/* Bottom Action Controls & Snapshot */}
      <div className="relative z-20 pb-8 px-6 flex items-center justify-between bg-gradient-to-t from-black/90 via-black/50 to-transparent pt-6">
        <div className="text-left">
          <span className="text-[12px] font-bold text-stone-500 uppercase tracking-wider block">
            {language === 'hi' ? 'सक्रिय कमरा' : 'Target Room'}
          </span>
          <span className="text-xs font-black text-white">
            {language === 'hi' ? roomConfig.labelHi : roomConfig.label}
          </span>
        </div>

        {/* Shutter Button */}
        <button
          onClick={captureSnapshot}
          className="w-16 h-16 rounded-full bg-white/20 border-4 border-white flex items-center justify-center active:scale-90 transition-transform shadow-2xl backdrop-blur-md"
        >
          <div className="w-11 h-11 rounded-full bg-white flex items-center justify-center">
            <Camera className="w-5 h-5 text-stone-950" />
          </div>
        </button>

        {/* Torch / Quick Tools (moved here from top) */}
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={toggleTorch}
            className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center border transition-all active:scale-95",
              torchOn ? "bg-amber-500 text-stone-950 border-amber-400" : "bg-black/40 text-white border-white/20"
            )}
            title={language === 'hi' ? 'टॉर्च' : 'Toggle flashlight'}
          >
            <Zap className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              setCapturedImage(null);
              stopCamera();
              onClose();
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center border bg-black/40 text-white border-white/20 active:scale-95"
            title={language === 'hi' ? 'बंद करें' : 'Close'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-right">
          <span className="text-[12px] font-bold text-stone-500 uppercase tracking-wider block">
            {language === 'hi' ? 'तत्व' : 'Element'}
          </span>
          <span className="text-xs font-black text-amber-300">
            {language === 'hi' ? currentDevta.elementNameHi : currentDevta.element}
          </span>
        </div>
      </div>

      {/* Preview Modal for Captured Photo */}
      {capturedImage && (
        <div className="fixed inset-0 z-[140] bg-black/90 flex flex-col items-center justify-center p-4">
          <div className="relative max-w-sm w-full bg-stone-900 rounded-3xl overflow-hidden border border-white/20 shadow-2xl">
            <img src={capturedImage} alt="AR Snapshot" className="w-full h-auto object-cover" />
            <div className="p-4 flex gap-3">
              <button
                onClick={handleSaveOrSharePhoto}
                className="flex-1 py-3 rounded-2xl bg-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{language === 'hi' ? 'गैलरी में सहेजें' : 'Save Image'}</span>
              </button>
              <button
                onClick={() => setCapturedImage(null)}
                className="py-3 px-5 rounded-2xl bg-stone-800 text-white font-bold text-xs uppercase active:scale-95 transition-transform cursor-pointer"
              >
                {language === 'hi' ? 'बंद करें' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Camera Error Banner */}
      {cameraError && (
        <div className="absolute top-20 inset-x-4 mx-auto max-w-sm p-4 rounded-2xl bg-red-950/90 border border-red-500/50 text-red-200 text-xs font-bold text-center backdrop-blur-md z-30 flex flex-col items-center gap-2.5 shadow-2xl">
          <p>{cameraError}</p>
          <button
            onClick={() => startStream()}
            className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider active:scale-95 transition-all cursor-pointer"
          >
            {language === 'hi' ? 'पुनः प्रयास करें' : 'Retry Camera'}
          </button>
        </div>
      )}
    </div>
  );
};
