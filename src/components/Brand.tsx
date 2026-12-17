import { Heart } from 'lucide-react';

export function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span className={`brand-mark brand-mark--${size}`} aria-hidden="true">
      <Heart size={size === 'lg' ? 26 : size === 'sm' ? 14 : 18} fill="currentColor" strokeWidth={2.2} />
    </span>
  );
}
