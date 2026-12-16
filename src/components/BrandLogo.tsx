import React from 'react';

const FILES = {
  /** The logo with its tagline. The tagline needs a width of about 140 px or more to be readable. */
  full: 'seeakk-logo',
  /** The name alone, for small places. */
  wordmark: 'seeakk-wordmark',
  symbol: 'seeakk-symbol',
};

type BrandLogoProps = {
  variant?: keyof typeof FILES;
  /** `white` is for dark backgrounds. */
  tone?: 'color' | 'white';
  alt?: string;
  width?: number;
  height?: number;
  className?: string;
  imgClassName?: string;
};

const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'full',
  tone = 'color',
  alt = 'Seeakk',
  width = 160,
  height = 44,
  className = '',
  imgClassName = '',
}) => (
  <div
    className={`shrink-0 overflow-hidden flex items-center ${className}`.trim()}
    style={{ width: width ? `${width}px` : undefined, height: height ? `${height}px` : undefined }}
  >
    <img
      src={`/brand/${FILES[variant]}${tone === 'white' ? '-white' : ''}.png`}
      alt={alt}
      className={`h-full w-auto max-w-full object-contain object-left ${imgClassName}`.trim()}
    />
  </div>
);

export default BrandLogo;
