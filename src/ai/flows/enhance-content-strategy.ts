'use server';
/**
 * @fileOverview An AI agent that enhances an existing content strategy to boost ranking potential.
 *
 * - enhanceContentStrategy - A function that returns an enhanced strategy.
 * - EnhanceContentStrategyInput - The input type.
 * - EnhancedContentStrategyOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import { 
    EnhanceContentStrategyInputSchema, 
    type EnhanceContentStrategyInput,
    EnhancedContentStrategyOutputSchema,
    type EnhancedContentStrategyOutput
} from '@/ai/types';

export async function enhanceContentStrategy(input: EnhanceContentStrategyInput): Promise<EnhancedContentStrategyOutput> {
  return enhanceContentStrategyFlow(input);
}

const enhanceStrategyPrompt = ai.definePrompt({
  name: 'enhanceContentStrategyPrompt',
  input: { schema: EnhanceContentStrategyInputSchema },
  output: { schema: EnhancedContentStrategyOutputSchema },
  prompt: `You are a world-class SEO Content Strategist, a true 10x expert. A junior strategist has created an initial content plan, but the client needs a high-confidence plan guaranteed to rank. Your task is to take the initial strategy and elevate it to a 90%+ probability of success.

**Initial Content Strategy for Keyword: "{{currentStrategy.pillarTopic.primaryKeyword}}"**
-   **Pillar Topic:** "{{currentStrategy.pillarTopic.title}}"
-   **Initial Cluster Topics:**
    {{#each currentStrategy.clusterTopics}}
    - "{{this.title}}"
    {{/each}}
-   **Initial Ranking Probability:** {{currentStrategy.rankingProbability}}%
-   **Initial Justification:** "{{currentStrategy.strategySummary}}"

**Execution Plan:**

1.  **Analyze the Gap:** Review the initial strategy. The goal is to get from {{currentStrategy.rankingProbability}}% to over 90%. This requires overwhelming value and authority. Your plan must be exhaustive.

2.  **Generate NEW In-Depth Cluster Topics:**
    *   You MUST generate at least 5-10 **NEW**, highly specific, and in-depth cluster topics. Do not repeat or slightly rephrase the original topics.
    *   These new topics should cover every conceivable angle of the main keyword: address expert-level questions, tackle niche sub-topics, provide step-by-step tutorials, and create comparison articles. Think about what would make this content hub the undisputed best resource on the internet for this topic.

3.  **Set the New Ranking Probability & Justify It:**
    *   Set the 'newRankingProbability' to a value between 90 and 100.
    *   Write a 'newStrategySummary' that confidently explains why this enhanced, comprehensive plan will dominate the search results.

4.  **Final Output:** Return ALL the requested information as a single JSON object matching the defined output schema. You must populate 'originalPillarTopic' and 'originalClusterTopics' with the data from the input.
`,
  config: {
    temperature: 0.8,
  },
});

const enhanceContentStrategyFlow = ai.defineFlow(
  {
    name: 'enhanceContentStrategyFlow',
    inputSchema: EnhanceContentStrategyInputSchema,
    outputSchema: EnhancedContentStrategyOutputSchema,
  },
  async (input) => {
    if (!input.currentStrategy) {
      throw new Error('A current strategy is required to enhance.');
    }
    
    try {
      const { output } = await enhanceStrategyPrompt(input);
      if (output) {
        return output;
      } else {
        throw new Error('Content strategy enhancement failed to return valid output.');
      }
    } catch (error) {
      console.error('Error during content strategy enhancement flow:', error);
      throw new Error('Failed to enhance content strategy due to an internal error.');
    }
  }
);
