'use client';

import { useCallback, useState } from 'react';
import { ImageOff } from 'lucide-react';

export function PropertyImage({
  src,
  alt,
  className,
  loading,
}: {
  src: string;
  alt: string;
  className: string;
  loading?: 'lazy' | 'eager';
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const checkImage = useCallback(
    (image: HTMLImageElement | null) => {
      // A cached/SSR failure may happen before React attaches the error listener.
      if (image?.complete && image.naturalWidth === 0) setFailedSrc(src);
    },
    [src],
  );
  if (failedSrc === src)
    return (
      <div
        className={`${className} property-photo-unavailable`}
        role="img"
        aria-label="Property photo unavailable"
      >
        <ImageOff aria-hidden="true" />
        <span>Photo unavailable</span>
      </div>
    );
  return (
    <img
      ref={checkImage}
      src={src}
      alt={alt}
      className={className}
      loading={loading}
      onError={() => setFailedSrc(src)}
    />
  );
}
