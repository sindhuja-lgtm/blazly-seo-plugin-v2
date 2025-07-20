'use client';

import * as React from 'react';
import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    // Return a placeholder to prevent layout shift and hydration mismatch
    return <div className="w-[98px] h-8" />;
  }

  const isChecked = theme === 'dark';

  const handleCheckboxChange = () => {
    setTheme(isChecked ? 'light' : 'dark');
  };

  return (
    <label className='relative inline-flex cursor-pointer select-none items-center'>
      <input
        type='checkbox'
        checked={isChecked}
        onChange={handleCheckboxChange}
        className='sr-only'
      />
      <span className='flex items-center text-sm font-medium text-foreground'>
        <Sun className="h-5 w-5" />
      </span>
      <span
        className={`slider mx-3 flex h-7 w-[52px] items-center rounded-full p-1 duration-200 ${
          isChecked ? 'bg-primary' : 'bg-muted'
        }`}
      >
        <span
          className={`dot h-5 w-5 rounded-full bg-background shadow-md duration-200 ${
            isChecked ? 'translate-x-[24px]' : ''
          }`}
        ></span>
      </span>
      <span className='flex items-center text-sm font-medium text-foreground'>
        <Moon className="h-5 w-5" />
      </span>
    </label>
  );
}
