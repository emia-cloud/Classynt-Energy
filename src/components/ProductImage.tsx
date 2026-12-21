import { useState } from 'react';
import { SunMedium } from 'lucide-react';
import { isSafeMediaUrl } from '../lib/format';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  objectPosition?: string;
  fallbackLabel?: string;
}

export function ProductImage({
  src,
  alt,
  className = '',
  objectPosition = 'center center',
  fallbackLabel,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const canRender = isSafeMediaUrl(src) && !failed;

  if (!canRender) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-well text-muted ${className}`}
        role="img"
        aria-label={alt}
      >
        <SunMedium className="h-6 w-6 text-accent/80" strokeWidth={1.5} />
        {fallbackLabel && (
          <span className="px-4 text-center text-xs font-medium text-muted">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ objectPosition }}
      className={`object-cover ${className}`}
    />
  );
}
