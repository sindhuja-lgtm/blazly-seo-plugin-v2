'use server';
/**
 * @fileOverview AI agent that analyzes the on-page SEO of a blog post.
 *
 * - analyzeOnPageSEO - A function that provides an SEO score and feedback.
 * - AnalyzeOnPageSEOInput - The input type.
 * - AnalyzeOnPageSEOOutput - The return type.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

export const AnalyzeOnPageSEOInputSchema = z.object({
  htmlContent: z.string().describe('The full HTML content of the blog post.'),
  metaTitle: z.string().describe('The meta title of the blog post.'),
  metaDescription: z.string().describe('The meta description for the blog post.'),
  primaryKeyword: z.string().describe('The primary keyword to analyze for.'),
});
export type AnalyzeOnPageSEOInput = z.infer<typeof AnalyzeOnPageSEOInputSchema>;

export const AnalyzeOnPageSEOOutputSchema = z.object({
  seoScore: z.number().min(0).max(100).describe('An overall on-page SEO score (0-100).'),
  scoreJustification: z.string().describe('A brief, high-level justification for the assigned score.'),
  whatIsDoneWell: z.array(z.string()).describe('A list of positive SEO elements that were found.'),
  areasForImprovement: z.array(z.string()).describe('A list of specific, actionable suggestions for improvement.'),
});
export type AnalyzeOnPageSEOOutput = z.infer<typeof AnalyzeOnPageSEOOutputSchema>;

export async function analyzeOnPageSEO(input: AnalyzeOnPageSEOInput): Promise<AnalyzeOnPageSEOOutput> {
  return analyzeOnPageSEOFlow(input);
}

const seoAnalysisPrompt = ai.definePrompt({
  name: 'analyzeOnPageSEOPrompt',
  input: {schema: AnalyzeOnPageSEOInputSchema},
  output: {schema: AnalyzeOnPageSEOOutputSchema},
  prompt: `You are an On-Page SEO expert. Your task is to analyze the provided blog post content, meta title, and meta description based *only* on the given primary keyword.
Do not analyze for technical SEO, backlinks, or off-page factors.

**Primary Keyword:** {{{primaryKeyword}}}

**Meta Title:** {{{metaTitle}}}

**Meta Description:** {{{metaDescription}}}

**Blog Post HTML Content:**
\`\`\`html
{{{htmlContent}}}
\`\`\`

**Analysis and Scoring Criteria:**

1.  **Meta Title (Weight: 25%)**:
    *   Does it contain the exact primary keyword? (High impact)
    *   Is the keyword near the beginning? (Medium impact)
    *   Is the title length appropriate (50-60 characters)? (Low impact)

2.  **Meta Description (Weight: 20%)**:
    *   Does it contain the exact primary keyword? (High impact)
    *   Is it a compelling summary that encourages clicks? (Medium impact)
    *   Is the length appropriate (150-160 characters)? (Low impact)

3.  **H1 Tag (Weight: 20%)**:
    *   Find the \`<h1>\` tag in the HTML. Does it contain the primary keyword? (High impact)

4.  **Subheadings (H2, H3) (Weight: 15%)**:
    *   Are there \`<h2>\` or \`<h3>\` tags? (Medium impact)
    *   Does at least one subheading contain the primary keyword? (Medium impact)

5.  **Content Body (Weight: 20%)**:
    *   Is the primary keyword present in the first 100 words? (High impact)
    *   Is the keyword used naturally throughout the text (Keyword Density)? Avoid keyword stuffing. (Medium impact)
    *   Does the content seem to satisfy the search intent for the keyword? (High impact)

**Execution Steps:**

1.  **Analyze Each Criterion**: Go through each of the 5 criteria above and evaluate the provided content against them.
2.  **Calculate Score**: Assign points for each criterion based on its weight and how well it's met. Sum them up to get a final score out of 100.
3.  **Formulate Feedback**:
    *   **seoScore**: The final calculated score.
    *   **scoreJustification**: A brief, one or two-sentence summary explaining the main reasons for the score.
    *   **whatIsDoneWell**: Create a bulleted list of 2-4 things the content does correctly based on your analysis (e.g., "Primary keyword is well-placed in the meta title.").
    *   **areasForImprovement**: Create a bulleted list of 2-4 specific, actionable recommendations for what to fix (e.g., "Consider adding the primary keyword to an \`<h2>\` subheading.").

Provide the final output in the required JSON format.
`,
  config: {
    temperature: 0.4,
  },
});

const analyzeOnPageSEOFlow = ai.defineFlow(
  {
    name: 'analyzeOnPageSEOFlow',
    inputSchema: AnalyzeOnPageSEOInputSchema,
    outputSchema: AnalyzeOnPageSEOOutputSchema,
  },
  async (input) => {
    if (!input.htmlContent.trim() || !input.primaryKeyword.trim()) {
      return {
        seoScore: 0,
        scoreJustification: 'Content or primary keyword was empty. SEO analysis could not be performed.',
        whatIsDoneWell: [],
        areasForImprovement: ['Provide blog content and a primary keyword to analyze.'],
      };
    }
    
    try {
      const {output} = await seoAnalysisPrompt(input);
      if (output) {
        return output;
      } else {
        throw new Error('On-page SEO analysis prompt did not return a valid output.');
      }
    } catch (error) {
      console.error('Error during on-page SEO analysis flow:', error);
      // Fallback response in case of error
      return {
        seoScore: 0,
        scoreJustification: 'Could not perform analysis due to an internal error. Please try again.',
        whatIsDoneWell: [],
        areasForImprovement: ['An unexpected error occurred during analysis.'],
      };
    }
  }
);
