import { useState } from 'react';
import { Cpu } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({ src, alt, className = '', fallbackTitle }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EBEBE6] dark:bg-[#232320] text-[#686763] dark:text-[#A1A19B] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Cpu className="w-7 h-7 mb-2 text-[#686763] dark:text-[#A1A19B]" />
        <span className="text-xs font-medium text-[#141413] dark:text-[#F4F4F0] line-clamp-2">
          {fallbackTitle || alt}
        </span>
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
