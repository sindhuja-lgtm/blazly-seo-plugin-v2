
'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { SerpSearchOutputSchema, type SerpSearchOutput } from '@/ai/types';

const SerpSearchInputSchema = z.object({
    query: z.string().describe('The search query.'),
});
type SerpSearchInput = z.infer<typeof SerpSearchInputSchema>;

export async function getSerpResults(input: SerpSearchInput): Promise<SerpSearchOutput> {
    return getSerpResultsFlow(input);
}

const serpPrompt = ai.definePrompt({
    name: 'serpSearchPrompt',
    input: { schema: SerpSearchInputSchema },
    output: { schema: SerpSearchOutputSchema },
    prompt: `You are a search engine simulator. For the given query, generate a realistic-looking list of the top 10 search engine results. Each result must include a compelling title, a valid-looking but fictional URL, and a short, descriptive snippet.

    Query: "{{query}}"
    
    Return the 10 results in the specified JSON format.`,
    config: {
      temperature: 0.7,
    },
});

const getSerpResultsFlow = ai.defineFlow(
    {
        name: 'getSerpResultsFlow',
        inputSchema: SerpSearchInputSchema,
        outputSchema: SerpSearchOutputSchema,
    },
    async (input) => {
        try {
            const { output } = await serpPrompt(input);
            if (!output || !output.results) {
                throw new Error("Failed to generate SERP results.");
            }
            return output;
        } catch (error: any) {
            console.error("Error in getSerpResultsFlow: ", error);
            return { results: [], error: error.message };
        }
    }
);
