'use server';

import {ai} from '@/ai/genkit';
import {
  GenerateBlogOutlineInputSchema,
  type GenerateBlogOutlineInput,
  GenerateBlogOutlineOutputSchema,
  type GenerateBlogOutlineOutput,
} from '@/ai/types';

export async function generateBlogOutline(input: GenerateBlogOutlineInput): Promise<GenerateBlogOutlineOutput> {
  return generateBlogOutlineFlow(input);
}

const outlinePrompt = ai.definePrompt({
  name: 'generateBlogOutlinePrompt',
  input: { schema: GenerateBlogOutlineInputSchema },
  output: { schema: GenerateBlogOutlineOutputSchema },
  prompt: `You are an expert content strategist. Generate a structured blog outline for the post described below.

## Blog Details
Title: {{{blogTitle}}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}}{{/if}}
Language: {{language}}
Tone: {{{tone}}}
Target Word Count: {{targetWordCount}} words

{{#if knowledgeBase}}
## Context
{{{knowledgeBase}}}
{{/if}}

## Instructions
- Create 3–6 main sections (H2 headings), proportional to the word count (~3 for ≤800 words, ~6 for ≥2000 words).
- Each section must have 3–5 key points — concise phrases (5–10 words), NOT full sentences.
- Make every section heading descriptive and SEO-friendly.
- The introduction field should be 1–2 sentences explaining what the reader will learn.
- The conclusion field should be 1–2 sentences describing the key takeaways.
- The entire outline must be written in {{language}}.
- Do NOT include the title as a section heading — start directly with the body sections.
`,
});

const generateBlogOutlineFlow = ai.defineFlow(
  {
    name: 'generateBlogOutlineFlow',
    inputSchema: GenerateBlogOutlineInputSchema,
    outputSchema: GenerateBlogOutlineOutputSchema,
  },
  async (input) => {
    const result = await outlinePrompt(input, { config: { temperature: 0.6 } });
    if (!result.output) {
      throw new Error('Failed to generate blog outline. The AI model did not return a valid outline.');
    }
    return result.output;
  }
);
