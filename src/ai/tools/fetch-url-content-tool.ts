
/**
 * @fileOverview A Genkit tool for fetching and parsing HTML content from a URL.
 *
 * This file exports:
 * - `fetchUrlContentTool`: A Genkit tool that takes a URL and returns its HTML content.
 * - `FetchUrlContentInputSchema`: The Zod schema for the tool's input.
 * - `FetchUrlContentOutputSchema`: The Zod schema for the tool's output.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { JSDOM } from 'jsdom';


export const FetchUrlContentInputSchema = z.object({
  url: z.string().url().describe('The URL to fetch content from.'),
});

export const FetchUrlContentOutputSchema = z.object({
  url: z.string().url(),
  htmlContent: z.string().optional().describe('The raw HTML content of the page.'),
  textContent: z.string().optional().describe('The extracted, cleaned text content from the page.'),
  error: z.string().optional().describe('An error message if fetching or parsing failed.'),
});
export type FetchUrlContentOutput = z.infer<typeof FetchUrlContentOutputSchema>;

export const fetchUrlContentTool = ai.defineTool(
  {
    name: 'fetchUrlContent',
    description: 'Fetches the HTML content of a given URL and extracts the text. Returns both the raw HTML and cleaned text content, or an error message if fetching fails.',
    inputSchema: FetchUrlContentInputSchema,
    outputSchema: FetchUrlContentOutputSchema,
  },
  async ({ url }) => {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const htmlContent = await response.text();

      // Basic text extraction using JSDOM
      const dom = new JSDOM(htmlContent);
      const reader = new dom.window.document.defaultView.DOMParser();
      const doc = reader.parseFromString(dom.window.document.body.innerHTML, 'text/html');
      
      // Remove script and style elements
      doc.querySelectorAll('script, style, noscript, svg, header, footer, nav').forEach(el => el.remove());
      
      const textContent = doc.body.textContent || "";
      
      // Clean up whitespace
      const cleanedText = textContent.replace(/\s+/g, ' ').trim();

      return {
        url,
        htmlContent,
        textContent: cleanedText,
      };
    } catch (e: any) {
      console.error(`Failed to fetch URL ${url}:`, e);
      return {
        url,
        error: e.message || 'An unknown error occurred while fetching the URL.',
      };
    }
  }
);
