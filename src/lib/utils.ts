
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

export const createSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/ /g, '-')
    .replace(/[^\w-]+/g, '');
};

/** Next.js production often replaces server-action errors with a generic RSC message; map it to something actionable. */
export function formatServerActionGenerationError(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : 'An unexpected error occurred.';
  if (
    raw.includes('An error occurred in the Server Components render') ||
    raw.toLowerCase().includes('digest')
  ) {
    return 'Blog generation failed. Check server logs, GEMINI_API_KEY / GOOGLE_API_KEY, and model availability, then try again.';
  }
  return raw;
}
  