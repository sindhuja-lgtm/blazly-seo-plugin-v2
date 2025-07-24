
'use server';
/**
 * @fileOverview An AI agent that generates a pillar/cluster content strategy for a given keyword.
 *
 * - generateContentStrategy - A function that returns a content strategy.
 * - GenerateContentStrategyInput - The input type.
 * - GenerateContentStrategyOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { GenerateContentStrategyInputSchema, GenerateContentStrategyOutputSchema, type GenerateContentStrategyOutput, type GenerateContentStrategyInput } from '@/ai/types';


export async function generateContentStrategy(input: GenerateContentStrategyInput): Promise<GenerateContentStrategyOutput> {
  return generateContentStrategyFlow(input);
}

const generateStrategyPrompt = ai.definePrompt({
  name: 'generateContentStrategyPrompt',
  input: { schema: GenerateContentStrategyInputSchema },
  output: { schema: GenerateContentStrategyOutputSchema },
  prompt: `You are an expert SEO Content Strategist. Your task is to develop a comprehensive pillar and cluster content model to help a user rank for a specific keyword on Google.

**Target Keyword:** "{{keyword}}"

**Current Date for Scheduling:** {{currentDate}}

**Execution Plan:**

1.  **Simulate SERP & Competition Analysis:**
    *   Imagine you have analyzed the top 10 Google search results for the keyword '{{keyword}}'.
    *   First, determine the keyword's likely competition level: 'Low', 'Medium', 'or 'High'. Consider factors like the authority of ranking domains, the quality of content, and the commercial intent.
    *   Identify the primary user intents (e.g., informational, commercial, transactional), common questions, and key sub-topics being covered.

2.  **Develop the Pillar Topic:**
    *   Create one central 'pillar' topic. This should be a broad, comprehensive guide that covers the target keyword extensively.
    *   The pillar topic's title should be engaging and target the main keyword.
    *   The summary should explain that this is a foundational piece designed to be the ultimate resource on the topic.
    *   Assign a relevant 'primaryKeyword'.
    *   **Crucially, also provide**:
        *   A list of 3-4 semantic 'secondaryKeywords'.
        *   A target 'wordCount' (e.g., 2000).
        *   A 'publishDate' for the pillar topic, which MUST be today's date ({{currentDate}}).

3.  **Develop Cluster Topics & Schedule (Adjust based on Competition):**
    *   Generate a list of 'cluster' topics. Each must be a more specific, in-depth article that links back to the pillar.
    *   **CRITICAL:** Adjust the number of cluster topics based on the competition level you determined:
        *   **Low Competition:** Generate 3-4 cluster topics.
        *   **Medium Competition:** Generate 5-6 cluster topics.
        *   **High Competition:** Generate 7-10+ cluster topics. You must be more comprehensive to compete.
    *   These clusters should address the specific user intents and questions you identified in your analysis.
    *   For each cluster, create a 'publishDate'. Create a content calendar by spacing out the cluster topics. A good SEO practice is to publish a new cluster article every 3-5 days after the pillar post. Stagger the dates accordingly.
    *   Each summary should clearly state the specific question or sub-topic it addresses.
    *   For each cluster, assign a relevant 'primaryKeyword'.
    *   **Crucially, for each cluster, also provide**:
        *   A list of 3-4 semantic 'secondaryKeywords'.
        *   A target 'wordCount' (e.g., 800).

4.  **Estimate Ranking Probability (Dynamic Score):**
    *   Based on the keyword's competition and the comprehensiveness of your proposed strategy, provide a 'rankingProbability' score (0-100).
    *   This score MUST be dynamic. High-competition keywords should have a lower probability (e.g., 20-45%), while low-competition keywords should have a higher probability (e.g., 65-85%).
    *   Provide a brief 'strategySummary' to justify this score. It MUST mention the assessed competition level and explain why the proposed strategy is strong enough (or what the challenges will be).

5.  **Final Output:** Return the pillar topic, cluster topics, ranking probability, and summary as a single JSON object matching the defined output schema. Dates must be in "Month Day, Year" format.
`,
  config: {
    temperature: 0.7,
  },
});

const generateContentStrategyFlow = ai.defineFlow(
  {
    name: 'generateContentStrategyFlow',
    inputSchema: GenerateContentStrategyInputSchema,
    outputSchema: GenerateContentStrategyOutputSchema,
  },
  async (input) => {
    if (!input.keyword.trim()) {
      throw new Error('Keyword cannot be empty.');
    }
    
    try {
      // Get current date to pass to the prompt for scheduling
      const currentDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      const { output } = await generateStrategyPrompt({ ...input, currentDate });
      if (output) {
        return output;
      } else {
        throw new Error('Content strategy generation failed to return valid output.');
      }
    } catch (error) {
      console.error('Error during content strategy generation flow:', error);
      throw new Error('Failed to generate content strategy due to an internal error.');
    }
  }
);
