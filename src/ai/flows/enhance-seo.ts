'use server';
/**
 * @fileOverview AI agent that enhances on-page SEO of a blog post based on analysis feedback.
 *
 * - enhanceSeo - A function that rewrites content to improve SEO score.
 * - EnhanceSeoInput - The input type.
 * - EnhanceSeoOutput - The return type.
 */

import {ai} from '@/ai/genkit';
import {
  EnhanceSeoInputSchema,
  type EnhanceSeoInput,
  EnhanceSeoOutputSchema,
  type EnhanceSeoOutput
} from '@/ai/types';


export async function enhanceSeo(input: EnhanceSeoInput): Promise<EnhanceSeoOutput> {
  return enhanceSeoFlow(input);
}


const enhanceSeoPrompt = ai.definePrompt({
    name: 'enhanceSeoPrompt',
    input: {schema: EnhanceSeoInputSchema},
    output: {schema: EnhanceSeoOutputSchema},
    prompt: `You are an On-Page SEO expert and an expert copywriter. Your task is to rewrite the provided blog post content, meta title, and meta description to specifically fix every single issue listed in the "areas for improvement" section from a previous SEO analysis. Your goal is to achieve a perfect 100 SEO score while maintaining the blog's original tone and core message.

## STRICT LANGUAGE MANDATE (CRITICAL)
- **YOUR ENTIRE OUTPUT MUST BE WRITTEN EXCLUSIVELY IN {{language}}.** 
- **ABSOLUTELY NO ENGLISH**: Do not use English words or phrases if {{language}} is not English.
- Every single sentence, word, and character must be strictly in {{language}}.
- **NO BILINGUAL OUTPUT**: Never mix languages.

**Primary Keyword:** {{{primaryKeyword}}}
**Target Language:** {{language}}

**Analysis of current SEO issues (What you MUST fix):**
- **Score Justification:** "{{seoAnalysis.scoreJustification}}"
- **Areas for Improvement:**
{{#each seoAnalysis.areasForImprovement}}
  - {{{this}}}
{{/each}}

**Original Meta Title:** {{{metaTitle}}}
**Original Meta Description:** {{{metaDescription}}}
**Original HTML Content:**
\`\`\`html
{{{htmlContent}}}
\`\`\`

**Execution Plan:**

1.  **Analyze and Strategize**: Carefully review each point in the "Areas for Improvement". Create a clear mental plan on how to address every single point by modifying the content, title, and description.
2.  **FORMATTING RULES (CRITICAL)**: 
    *   **ABSOLUTELY NO ASTERISKS**: NEVER use asterisks (* or **) for formatting bold or italics.
    *   Use valid HTML tags like <strong> and <em> instead.
3.  **Rewrite Meta Title**: Rewrite the meta title in {{language}} to be between 50-60 characters and include the primary keyword, ideally near the beginning. It must be compelling and resolve any title-related issues from the feedback.
4.  **Rewrite Meta Description**: Rewrite the meta description in {{language}} to be between 150-160 characters. It must include the primary keyword naturally and be highly compelling to encourage clicks from search results, resolving any description-related issues.
5.  **Rewrite HTML Content**: Rewrite the full HTML content in {{language}}. This is a deep rewrite, not just minor edits.
    *   **Integrate Keywords**: Naturally weave the primary keyword into the H1 tag (if applicable in your output, otherwise the main title), at least one H2/H3 subheading, and within the first 100 words of the content. Ensure it appears naturally elsewhere.
    *   **Satisfy Search Intent**: Make sure the content comprehensively answers the likely questions a user searching for the primary keyword would have.
    *   **Improve Readability**: Maintain a clear structure with headings (H2, H3), short paragraphs, and lists.
    *   **Preserve Meaning**: Do NOT change the core message, facts, or tone of the original blog post. The goal is to enhance its SEO, not write a new article.
6.  **Final Review**: Before generating the output, re-read your rewritten content, title, and description. Ensure every single point has been fully resolved and NO ASTERISKS remain.
7.  **Final Output**: Provide the rewritten, perfectly optimized content in the specified JSON format.

Provide ONLY the JSON output, nothing else.`,
    config: {
      temperature: 0.6,
    },
  });
  

const enhanceSeoFlow = ai.defineFlow(
  {
    name: 'enhanceSeoFlow',
    inputSchema: EnhanceSeoInputSchema,
    outputSchema: EnhanceSeoOutputSchema,
  },
  async (input) => {
    try {
      const {output} = await enhanceSeoPrompt(input);
      if (output) {
        return output;
      } else {
        throw new Error('SEO enhancement prompt did not return a valid output.');
      }
    } catch (error: any) {
      console.error('Error during SEO enhancement flow:', error);
      throw new Error(`Failed to enhance SEO: ${error.message}`);
    }
  }
);
