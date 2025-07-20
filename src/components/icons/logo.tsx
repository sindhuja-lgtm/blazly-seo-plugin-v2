import React from 'react';

export const Logo = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 61 61"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <rect width="61" height="61" rx="15" fill="currentColor"/>
    <path
      d="M33.6641 13.791L20.5703 32.1794H29.9377L27.3359 47.209L40.4297 28.8206H31.0623L33.6641 13.791Z"
      fill="hsl(var(--background))"
      stroke="hsl(var(--background))"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
