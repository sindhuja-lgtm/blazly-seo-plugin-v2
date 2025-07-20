'use client';

import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ScoreGaugeProps {
  value: number;
  isLoading?: boolean;
  isInitial?: boolean;
}

const GAUGE_MAX = 100;
const START_ANGLE = 180;
const END_ANGLE = 0;
const CORNER_RADIUS = '50%';

const getFillColor = (value: number) => {
  if (value <= 20) return 'hsl(var(--chart-1))'; // Green
  if (value <= 60) return 'hsl(var(--chart-4))'; // Yellow
  return 'hsl(var(--destructive))'; // Red
};

export function ScoreGauge({ value, isLoading = false, isInitial = false }: ScoreGaugeProps) {
  const adjustedValue = Math.min(Math.max(value, 0), GAUGE_MAX);
  const fillColor = getFillColor(adjustedValue);

  const data = [
    { name: 'Value', value: adjustedValue, color: fillColor },
    { name: 'Remaining', value: GAUGE_MAX - adjustedValue, color: 'hsl(var(--muted))' },
  ];

  if (isLoading) {
    return (
        <div className="flex items-center justify-center h-[70px]">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
    );
  }

  if (isInitial) {
     return (
        <div className="flex items-center justify-center h-[70px]">
             <p className="text-3xl font-bold text-muted-foreground">N/A</p>
        </div>
    );
  }

  return (
    <div className="relative w-full h-[70px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="100%"
            startAngle={START_ANGLE}
            endAngle={END_ANGLE}
            innerRadius="70%"
            outerRadius="100%"
            paddingAngle={0}
            dataKey="value"
            cornerRadius={CORNER_RADIUS}
            isAnimationActive={true}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} stroke={entry.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-center">
        <span className={cn("text-3xl font-bold")} style={{color: fillColor}}>
          {`${Math.round(adjustedValue)}%`}
        </span>
        <span className="text-xs text-muted-foreground -mt-1">AI Written</span>
      </div>
    </div>
  );
}
