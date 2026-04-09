import React from 'react';
import { cn } from '@/lib/utils';
import { Zap } from 'lucide-react';

interface LogoProps {
  width: number;
  height: number;
  className?: string;
  variant?: 'default' | 'dark';
}

export const Logo = ({ width, height, className, variant = 'default' }: LogoProps) => {
  return (
    <div
      className={cn(
        'flex items-center justify-center bg-white rounded-[5px]',
        className
      )}
      style={{ width, height }}
    >
      <Zap
        className="text-blue-900"
        style={{
          width: width * 0.6,
          height: height * 0.6,
          strokeWidth: 2.5
        }}
        fill="hsl(var(--primary))"
      />
    </div>
  );
};
