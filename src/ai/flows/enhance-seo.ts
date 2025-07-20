'use server';
/**
 * @fileOverview AI agent that enhances on-page SEO of a blog post based on analysis feedback.
 *
 * - enhanceSeo - A function that rewrites content to improve SEO score.
 * - EnhanceSeoInput - The input type.
 * - EnhanceSeoOutput - The return type.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import {AnalyzeOnPageSEOOutputSchema} from './analyze-seo-onpage';

export const EnhanceSeoInputSchema = z.object({
  htmlContent: z.string().describe('The full HTML content of the blog post to enhance.'),
  metaTitle: z.string().describe('The current meta title of the blog post.'),
  metaDescription: z.string().describe('The current meta description for the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword to optimize for.'),
  seoAnalysis: AnalyzeOnPageSEOOutputSchema.describe('The results from a previous on-page SEO analysis.'),
});
export type EnhanceSeoInput = z.infer<typeof EnhanceSeoInputSchema>;

export const EnhanceSeoOutputSchema = z.object({
  enhancedHtmlContent: z.string().describe('The rewritten HTML content, optimized for SEO.'),
  enhancedMetaTitle: z.string().describe('The rewritten meta title, optimized for SEO.'),
  enhancedMetaDescription: z.string().describe('The rewritten meta description, optimized for SEO.'),
});
export type EnhanceSeoOutput = z.infer<typeof EnhanceSeoOutputSchema>;


export async function enhanceSeo(input: EnhanceSeoInput): Promise<EnhanceSeoOutput> {
  return enhanceSeoFlow(input);
}


const enhanceSeoPrompt = ai.definePrompt({
    name: 'enhanceSeoPrompt',
    input: {schema: EnhanceSeoInputSchema},
    output: {schema: EnhanceSeoOutputSchema},
    prompt: `You are an On-Page SEO expert and an expert copywriter. Your task is to rewrite the provided blog post content, meta title, and meta description to specifically fix the "areas for improvement" identified in a previous SEO analysis. Your goal is to achieve a perfect 100 SEO score while maintaining the blog's original tone and core message.

**Primary Keyword:** {{{primaryKeyword}}}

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
2.  **Rewrite Meta Title**: Rewrite the meta title to be between 50-60 characters and include the primary keyword, ideally near the beginning. It must be compelling.
3.  **Rewrite Meta Description**: Rewrite the meta description to be between 150-160 characters. It must include the primary keyword naturally and be highly compelling to encourage clicks from search results.
4.  **Rewrite HTML Content**: Rewrite the full HTML content. This is a deep rewrite, not just minor edits.
    *   **Integrate Keywords**: Naturally weave the primary keyword into the H1 tag, at least one H2/H3 subheading, and within the first 100 words of the content. Ensure it appears naturally elsewhere.
    *   **Satisfy Search Intent**: Make sure the content comprehensively answers the likely questions a user searching for the primary keyword would have.
    *   **Improve Readability**: Maintain a clear structure with headings (H1, H2, H3), short paragraphs, and lists.
    *   **Preserve Meaning**: Do NOT change the core message, facts, or tone of the original blog post. The goal is to enhance its SEO, not write a new article.
5.  **Final Output**: Provide the rewritten, perfectly optimized content in the specified JSON format.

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
