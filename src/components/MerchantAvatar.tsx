import { ShapesLogo } from './ShapesLogo';
import type { MerchantStore } from '../types/marketplace';

interface MerchantAvatarProps {
  merchant?: Pick<MerchantStore, 'id' | 'storeName' | 'logoText' | 'accentColor'> | null;
  fallbackName?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function MerchantAvatar({
  merchant,
  fallbackName = 'Shapes Devices',
  size = 'md',
}: MerchantAvatarProps) {
  const name = merchant?.storeName || fallbackName;
  const isShapes = merchant?.id === 'shapes_inc' || name === 'Shapes Devices';

  const sizeClass =
    size === 'lg'
      ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl text-lg'
      : size === 'sm'
        ? 'w-8 h-8 rounded-lg text-xs'
        : 'w-10 h-10 rounded-xl text-sm';

  const logoSizeClass =
    size === 'lg' ? 'w-7 h-7 sm:w-8 sm:h-8' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  if (isShapes) {
    return (
      <div
        className={`${sizeClass} bg-[#141413] dark:bg-[#F4F4F0] text-white dark:text-[#141413] flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <ShapesLogo className={logoSizeClass} />
      </div>
    );
  }

  const initials =
    merchant?.logoText ||
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') ||
    'ST';

  const bgColor = merchant?.accentColor || '#1E5F74';

  return (
    <div
      className={`${sizeClass} text-white font-display font-bold tracking-tight flex items-center justify-center shrink-0 select-none`}
      style={{ backgroundColor: bgColor }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}
