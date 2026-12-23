import React, { useState } from 'react';
import { sanitizeUrl } from '../../lib/themeUtils';

interface StorefrontImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  aspectClass?: string;
}

export const StorefrontImage: React.FC<StorefrontImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  aspectClass = '',
}) => {
  const [failed, setFailed] = useState(false);
  const safeSrc = sanitizeUrl(src);

  if (!safeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center p-6 text-center select-none ${aspectClass} ${className}`}
        style={{
          background:
            'linear-gradient(145deg, var(--mv-surface, #F3EFE7) 0%, var(--mv-border, #E5DFD3) 100%)',
          color: 'var(--mv-muted, #6B655E)',
        }}
        role="img"
        aria-label={alt}
      >
        <div
          className="w-10 h-10 mb-3 border flex items-center justify-center font-display text-lg tracking-widest"
          style={{ borderColor: 'var(--mv-accent, #A68A5B)', color: 'var(--mv-text, #1C1917)' }}
        >
          MV
        </div>
        <span className="text-[11px] uppercase tracking-[0.18em] max-w-[180px] leading-relaxed">
          {fallbackLabel || alt || 'Atelier Archive'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${aspectClass} ${className}`}
      loading="lazy"
    />
  );
};
