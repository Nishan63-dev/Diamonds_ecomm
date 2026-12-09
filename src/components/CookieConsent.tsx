import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface CookieConsentProps {
  onNavigatePolicy: () => void;
}

const STORAGE_KEY = 'atelier_cookie_consent_v1';

export const CookieConsent: React.FC<CookieConsentProps> = ({ onNavigatePolicy }) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      setVisible(true);
    }
  }, []);

  const handleChoice = (choice: 'all' | 'essential') => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ choice, updatedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie and Privacy Preferences"
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-50 bg-[#0E0E10] text-[#F7F5F0] border border-[#A6823F]/40 shadow-2xl p-5"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2 text-[#A6823F]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span className="text-[11px] uppercase tracking-[0.18em] font-medium">
            Privacy &amp; Cookie Notice
          </span>
        </div>
        <button
          type="button"
          onClick={() => handleChoice('essential')}
          aria-label="Dismiss cookie notice"
          className="text-[#9E978E] hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-xs text-[#D6D0C6] leading-relaxed mb-4">
        We use essential cookies for cart, security, and checkout functionality, and optional
        analytics cookies to improve your experience. You may accept all or restrict to essential
        cookies only (GDPR / CCPA).{' '}
        <button
          type="button"
          onClick={onNavigatePolicy}
          className="underline text-[#A6823F] hover:text-white transition-colors"
        >
          Read Privacy &amp; Cookie Policy
        </button>
        .
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleChoice('all')}
          className="flex-1 bg-[#A6823F] hover:bg-[#8E6D32] text-white text-xs uppercase tracking-[0.14em] py-2.5 px-4 transition-colors"
        >
          Accept All
        </button>
        <button
          type="button"
          onClick={() => handleChoice('essential')}
          className="flex-1 border border-[#5C5852] hover:border-[#F7F5F0] text-[#F7F5F0] text-xs uppercase tracking-[0.14em] py-2.5 px-4 transition-colors"
        >
          Essential Only
        </button>
      </div>
    </div>
  );
};
