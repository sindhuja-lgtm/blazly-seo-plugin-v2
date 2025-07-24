
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const convertHtmlToText = (html: string): string => {
  if (typeof document === 'undefined') {
      // Fallback for server-side rendering
      return html.replace(/<[^>]*>?/gm, '');
  }
  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = html;
  return tempDiv.textContent || tempDiv.innerText || '';
};
