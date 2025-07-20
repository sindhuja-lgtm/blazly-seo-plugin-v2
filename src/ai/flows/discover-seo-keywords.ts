'use server';
/**
 * @fileOverview An AI agent that discovers relevant SEO keywords for a given topic.
 *
 * - discoverSeoKeywords - A function that returns a list of keyword ideas.
 */

import {ai} from '@/ai/genkit';
import {
  DiscoverSeoKeywordsInputSchema,
  DiscoverSeoKeywordsOutputSchema,
  type DiscoverSeoKeywordsInput,
  type DiscoverSeoKeywordsOutput,
} from '@/ai/types';


export async function discoverSeoKeywords(input: DiscoverSeoKeywordsInput): Promise<DiscoverSeoKeywordsOutput> {
  return discoverSeoKeywordsFlow(input);
}

const discoverKeywordsPrompt = ai.definePrompt({
  name: 'discoverSeoKeywordsPrompt',
  input: {schema: DiscoverSeoKeywordsInputSchema},
  output: {schema: DiscoverSeoKeywordsOutputSchema},
  prompt: `You are an expert SEO strategist using a tool similar to Google Keyword Planner.
Your task is to generate a list of relevant SEO keywords for the given topic: "{{topic}}".

The list should include:
- The primary keyword itself.
- A mix of related short-tail (1-2 words) and long-tail (3+ words) keywords.
- Question-based keywords (e.g., "how to...", "what is...").

For each keyword, you must provide:
1.  'keyword': The keyword phrase.
2.  'avgMonthlySearches': An estimated monthly search volume. Use common ranges like '10K - 100K', '1K - 10K', '100 - 1K', '10 - 100', or '0 - 10'.
3.  'competition': An estimated competition level, which can be 'Low', 'Medium', or 'High'.

Generate a list of 15-20 keyword suggestions.
Prioritize keywords that are most relevant to the user's topic.

Topic: {{{topic}}}

Return the response as a JSON object matching the defined schema.
`,
  config: {
    temperature: 0.6,
  },
});

const discoverSeoKeywordsFlow = ai.defineFlow(
  {
    name: 'discoverSeoKeywordsFlow',
    inputSchema: DiscoverSeoKeywordsInputSchema,
    outputSchema: DiscoverSeoKeywordsOutputSchema,
  },
  async (input): Promise<DiscoverSeoKeywordsOutput> => {
    if (!input.topic.trim()) {
      return { keywords: [] };
    }
    
    try {
      const {output} = await discoverKeywordsPrompt(input);
      if (output) {
        return output;
      } else {
        throw new Error('Keyword discovery prompt did not return a valid output.');
      }
    } catch (error) {
      console.error('Error during keyword discovery flow:', error);
      // Fallback response in case of error
      const fallbackResponse: DiscoverSeoKeywordsOutput = {
        keywords: [
          { keyword: 'Error fetching keywords', avgMonthlySearches: 'N/A', competition: 'Low' }
        ]
      };
      return fallbackResponse;
    }
  }
);
