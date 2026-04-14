import React from 'react';
import { cn } from '@/lib/utils';
import Image from 'next/image';

interface LogoProps {
  width: number;
  height: number;
  className?: string;
  variant?: 'default' | 'dark';
}

export const Logo = ({ width, height, className, variant = 'default' }: LogoProps) => {
  return (
    <Image
      src="/logo.png"
      alt="Blazly SEO"
      width={width}
      height={height}
      className={cn('object-contain', className)}
      priority
    />
  );
};
