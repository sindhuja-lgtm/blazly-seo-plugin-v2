import React from 'react';
import Image from 'next/image';

interface LogoProps {
  width: number;
  height: number;
  variant?: 'default' | 'dark';
  className?: string;
}

export const Logo = ({ width, height, className }: LogoProps) => (
  <Image
    src="https://iili.io/FSkEH1R.png"
    alt="Blazly SEO Logo"
    width={width}
    height={height}
    className={className}
    priority
  />
);
