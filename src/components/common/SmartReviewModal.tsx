import React, { useState } from 'react';
import { Star, X, Heart, MessageSquare, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { toast } from 'sonner';

interface SmartReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'hi' | 'en';
  onHaptic?: (style?: ImpactStyle) => void;
}

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.spiritual.compass';
const PLAY_STORE_MARKET_URI = 'market://details?id=com.spiritual.compass';

export const SmartReviewModal: React.FC<SmartReviewModalProps> = ({
  isOpen,
  onClose,
  language,
  onHaptic
}) => {
  const isHi = language === 'hi';
  const [selectedStars, setSelectedStars] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [showFeedbackInput, setShowFeedbackInput] = useState<boolean>(false);

  if (!isOpen) return null;

  const triggerHaptic = (style = ImpactStyle.Light) => {
    try {
      Haptics.impact({ style });
    } catch {}
    onHaptic?.(style);
  };

  const handleRate = (stars: number) => {
    setSelectedStars(stars);
    triggerHaptic(ImpactStyle.Light);

    if (stars <= 3) {
      setShowFeedbackInput(true);
    } else {
      setShowFeedbackInput(false);
    }
  };

  const handleSubmit = () => {
    triggerHaptic(ImpactStyle.Medium);

    // Mark as rated so we don't nag user again
    try {
      localStorage.setItem('com.spiritual.compass.has_rated', 'true');
    } catch {}

    if (selectedStars >= 4) {
      // Direct to Play Store
      try {
        window.open(PLAY_STORE_MARKET_URI, '_system');
      } catch {
        try {
          window.open(PLAY_STORE_URL, '_system');
        } catch {
          window.location.href = PLAY_STORE_URL;
        }
      }
      toast.success(isHi ? 'Play Store पर समीक्षा के लिए धन्यवाद! 🌟' : 'Thank you for your rating on Play Store! 🌟');
      onClose();
    } else {
      // User has constructive feedback
      if (feedbackText.trim()) {
        try {
          const stored = JSON.parse(localStorage.getItem('com.spiritual.compass.user_feedback') || '[]');
          stored.push({ date: new Date().toISOString(), feedback: feedbackText });
          localStorage.setItem('com.spiritual.compass.user_feedback', JSON.stringify(stored));
        } catch {}
      }
      toast.success(isHi ? 'आपके सुझाव के लिए धन्यवाद! हम जल्द सुधार करेंगे।' : 'Thank you for your valuable feedback!');
      onClose();
    }
  };

  const handleDismissLater = () => {
    triggerHaptic();
    // Dismiss for 7 days
    try {
      const future = Date.now() + 7 * 24 * 60 * 60 * 1000;
      localStorage.setItem('com.spiritual.compass.rating_dismissed_until', future.toString());
    } catch {}
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className={cn(
        "w-full max-w-sm p-5 rounded-3xl border shadow-2xl flex flex-col gap-4 z-50 animate-in zoom-in-95",
        "bg-[#FAF3E8] border-[#C9A67E] text-[#3E2718]"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-rose-600 fill-rose-600" />
            <span className="font-serif font-black text-sm text-[#3E2718] uppercase tracking-wider">
              {isHi ? 'डिजिटल कंपास अनुभव' : 'Your App Experience'}
            </span>
          </div>
          <button
            onClick={handleDismissLater}
            className="p-1 rounded-full hover:bg-[#C9A67E]/20 text-[#3E2718] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="text-center flex flex-col items-center">
          <h3 className="font-serif font-black text-lg text-[#3E2718] mb-1">
            {isHi ? 'क्या आपको ऐप पसंद आ रहा है?' : 'Enjoying Digital Compass?'}
          </h3>
          <p className="text-xs text-[#6E4828] leading-relaxed max-w-[280px]">
            {isHi 
              ? 'सटीक दिशा, वास्तु व लेवल का अनुभव कैसा रहा? कृपया अपनी रेटिंग दें।'
              : 'How has your experience with directions, Vastu, and level been? Please give us a rating.'}
          </p>

          {/* Interactive Star Row */}
          <div className="flex items-center justify-center gap-2 my-4">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => handleRate(star)}
                className="p-1.5 transition-transform active:scale-125 focus:outline-none"
              >
                <Star
                  className={cn(
                    "w-8 h-8 transition-colors",
                    star <= selectedStars
                      ? "text-amber-500 fill-amber-500"
                      : "text-stone-300"
                  )}
                />
              </button>
            ))}
          </div>

          <span className="text-xs font-bold text-[#8B5A2B] mb-2">
            {selectedStars === 5 && (isHi ? '🌟 उत्कृष्ट! सर्वोत्तम अनुभव' : '🌟 Excellent! Outstanding')}
            {selectedStars === 4 && (isHi ? '✨ बहुत अच्छा!' : '✨ Very Good!')}
            {selectedStars === 3 && (isHi ? '👍 ठीक है, कुछ सुधार चाहिए' : '👍 Average, could be better')}
            {selectedStars <= 2 && (isHi ? '✍️ कृपया बताएं हम क्या सुधारें' : '✍️ Tell us how to improve')}
          </span>

          {/* Feedback Text Input for 1-3 stars */}
          {showFeedbackInput && (
            <div className="w-full mt-2 animate-in fade-in">
              <textarea
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={isHi ? 'अपना सुझाव यहाँ लिखें...' : 'Write your suggestion here...'}
                className="w-full h-20 p-2.5 text-xs rounded-xl border border-[#C9A67E] bg-white text-[#3E2718] placeholder:text-[#8B5A2B]/60 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none"
              />
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="flex flex-col gap-2 pt-1">
          <button
            onClick={handleSubmit}
            className="w-full py-3 px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 active:scale-98 text-white font-black text-sm shadow-md flex items-center justify-center gap-2 transition-all"
          >
            {selectedStars >= 4 ? (
              <>
                <Star className="w-4 h-4 fill-white text-white" />
                <span>{isHi ? 'Play Store पर समीक्षा दें' : 'Rate on Play Store'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <MessageSquare className="w-4 h-4" />
                <span>{isHi ? 'सुझाव भेजें' : 'Submit Feedback'}</span>
              </>
            )}
          </button>

          <button
            onClick={handleDismissLater}
            className="w-full py-2 text-xs font-bold text-[#8B5A2B] hover:text-[#3E2718] transition-colors"
          >
            {isHi ? 'बाद में याद दिलाएँ' : 'Maybe Later'}
          </button>
        </div>
      </div>
    </div>
  );
};
