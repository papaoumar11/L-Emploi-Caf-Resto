import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

interface AdBannerProps {
  dataAdSlot: string;
  dataAdFormat?: string;
  dataFullWidthResponsive?: boolean;
}

const ADSENSE_CLIENT = (import.meta as any).env?.VITE_ADSENSE_CLIENT_ID || '';

export default function AdBanner({
  dataAdSlot,
  dataAdFormat = 'auto',
  dataFullWidthResponsive = true,
}: AdBannerProps) {
  const adRef = useRef<HTMLModElement>(null);
  const isAdSenseConfigured = Boolean(ADSENSE_CLIENT) && !ADSENSE_CLIENT.includes('XXXX');

  useEffect(() => {
    if (!isAdSenseConfigured) return;
    try {
      if (adRef.current && !adRef.current.hasAttribute('data-adsbygoogle-status')) {
        // @ts-ignore
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (err) {
      console.error('AdSense error:', err);
    }
  }, [isAdSenseConfigured]);

  if (!isAdSenseConfigured) {
    return (
      <div className="w-full my-4 bg-gradient-to-r from-dark-900 to-dark-800 text-white rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-dark-700">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-500/20 text-primary-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-sm">Recruteurs : boostez la visibilité de vos annonces au Maroc</p>
            <p className="text-xs text-dark-300 mt-0.5">
              Sponsorisez vos offres café, restaurant ou hôtel en tête de résultats et sur la carte interactive.
            </p>
          </div>
        </div>
        <Link
          to="/pricing"
          className="px-4 py-2 bg-primary-500 hover:bg-primary-600 text-white text-xs font-semibold rounded-md transition-colors shrink-0"
        >
          Voir les tarifs
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full overflow-hidden flex justify-center my-6 min-h-[100px]">
      <ins
        ref={adRef}
        className="adsbygoogle"
        style={{ display: 'block', minWidth: '250px' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={dataAdSlot}
        data-ad-format={dataAdFormat}
        data-full-width-responsive={dataFullWidthResponsive ? 'true' : 'false'}
      />
    </div>
  );
}
