import { useEffect, useState } from 'react';
import { SunMedium } from 'lucide-react';
import { isSafeMediaUrl } from '../lib/format';
import { resolveMediaUrl } from '../lib/media';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
  objectPosition?: string;
  fit?: 'contain' | 'cover';
  naturalSize?: boolean;
  fallbackLabel?: string;
}

export function ProductImage({
  src,
  alt,
  className = '',
  objectPosition = 'center center',
  fit = 'contain',
  naturalSize = false,
  fallbackLabel,
}: ProductImageProps) {
  const resolvedSrc = resolveMediaUrl(src);
  const [failed, setFailed] = useState(false);
  const [useDefaultReferrer, setUseDefaultReferrer] = useState(false);

  useEffect(() => {
    setFailed(false);
    setUseDefaultReferrer(false);
  }, [resolvedSrc]);

  const canRender = isSafeMediaUrl(resolvedSrc) && !failed;

  if (!canRender) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-well text-muted ${
          naturalSize ? 'min-h-[220px] min-w-[240px] px-4 py-8' : ''
        } ${className}`}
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
      src={resolvedSrc}
      alt={alt}
      referrerPolicy={useDefaultReferrer ? undefined : 'no-referrer'}
      onError={() => {
        if (!useDefaultReferrer && /^https?:\/\//i.test(resolvedSrc)) {
          setUseDefaultReferrer(true);
        } else {
          setFailed(true);
        }
      }}
      style={{ objectPosition }}
      className={`${
        naturalSize
          ? 'block h-auto w-auto max-w-full object-contain'
          : fit === 'cover'
            ? 'object-cover'
            : 'object-contain'
      } ${className}`}
    />
  );
}
