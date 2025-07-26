
/**
 * @fileOverview A Genkit tool to fetch HTML content from a URL.
 *
 * - fetchUrlContentTool - The Genkit tool definition.
 * - FetchUrlContentInputSchema - Zod schema for the input.
 * - FetchUrlContentInput - TypeScript type for the input.
 * - FetchUrlContentOutputSchema - Zod schema for the output.
 * - FetchUrlContentOutput - TypeScript type for the output.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { parse } from 'node-html-parser';

export const FetchUrlContentInputSchema = z.object({
  url: z.string().url().describe('The URL to fetch content from.'),
});
export type FetchUrlContentInput = z.infer<typeof FetchUrlContentInputSchema>;

export const FetchUrlContentOutputSchema = z.object({
  url: z.string().url().describe('The original URL that was fetched.'),
  htmlContent: z.string().optional().describe('The fetched and cleaned HTML content of the page.'),
  error: z.string().optional().describe('An error message if fetching failed.'),
});
export type FetchUrlContentOutput = z.infer<typeof FetchUrlContentOutputSchema>;

export const fetchUrlContentTool = ai.defineTool(
  {
    name: 'fetchUrlContentTool',
    description: 'Fetches and cleans the main HTML content of a given URL. Returns the HTML content or an error message.',
    inputSchema: FetchUrlContentInputSchema,
    outputSchema: FetchUrlContentOutputSchema,
  },
  async ({ url }): Promise<FetchUrlContentOutput> => {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(15000), // 15 seconds timeout
      });

      if (!response.ok) {
        return { url, error: `Failed to fetch URL: ${response.status} ${response.statusText}` };
      }

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.toLowerCase().includes('text/html')) {
        return { url, error: `URL did not return HTML content. Content-Type: ${contentType}` };
      }

      const rawHtml = await response.text();
      if (!rawHtml.trim()) {
        return { url, error: 'Fetched HTML content is empty or whitespace.' };
      }
      
      const root = parse(rawHtml);

      // Attempt to find the main content of the article
      let mainContent =
        root.querySelector('article') ||
        root.querySelector('main') ||
        root.querySelector('[role="main"]') ||
        root.querySelector('#main') ||
        root.querySelector('#content') ||
        root.querySelector('.post-content') ||
        root.querySelector('.entry-content');
      
      // If a main content block is found, use it. Otherwise, fall back to the body.
      const contentSource = mainContent || root.querySelector('body');

      if (!contentSource) {
        return { url, error: "Could not find a 'body' or main content element in the HTML." };
      }
      
      // Remove unwanted tags like scripts, styles, navs, footers, images, and SVGs.
      contentSource.querySelectorAll('script, style, nav, footer, header, aside, .sidebar, img, svg').forEach(el => el.remove());

      const cleanedHtml = contentSource.innerHTML.trim();

      if (!cleanedHtml) {
        return { url, error: 'After cleaning, the main content is empty.' };
      }

      return { url, htmlContent: cleanedHtml };

    } catch (err: any) {
      if (err.name === 'TimeoutError') {
        return { url, error: `Timeout while fetching URL: ${url}` };
      }
      return { url, error: `Exception during fetch: ${err.message}` };
    }
  }
);
