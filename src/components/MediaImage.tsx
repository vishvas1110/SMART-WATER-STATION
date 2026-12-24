import { useState } from 'react';
import { Droplets } from 'lucide-react';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function MediaImage({ src, alt, className = 'w-full h-full object-cover', fallbackTitle }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#0a1f3c] via-[#102d54] to-[#0284c7] text-white p-6 text-center"
        role="img"
        aria-label={alt}
      >
        <Droplets className="w-10 h-10 text-sky-300" />
        <span className="text-sm font-medium text-sky-100">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
