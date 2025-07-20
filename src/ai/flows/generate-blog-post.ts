'use server';

/**
 * @fileOverview Blog post generation flow.
 *
 * - generateBlogPost - A function that generates a blog post based on a title or topic.
 * - GenerateBlogPostInput - The input type for the generateBlogPost function.
 * - GenerateBlogPostOutput - The return type for the generateBlogPost function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateBlogPostInputSchema = z.object({
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().optional().describe('The primary keyword for SEO.'),
  secondaryKeyword: z.string().optional().describe('The secondary keyword for SEO.'),
  tone: z.string().describe('The desired tone of the blog post (e.g., Informational, Casual, Formal).'),
  targetWordCount: z.string().optional().describe('The target word count for the blog post.'),
  productUrl: z.string().optional().describe('URL of a product to be reviewed or mentioned.'),
  generateComparisonTable: z.boolean().optional().describe('Whether to generate a comparison table.'),
  competitorUrls: z.array(z.string()).optional().describe('A list of competitor URLs for the comparison table.'),
  referenceUrls: z.array(z.string()).optional().describe('A list of reference blog URLs.'),
  knowledgeBase: z.string().optional().describe('Text content from a knowledge base file.'),
  brandGuidelines: z.string().optional().describe('Text content from a brand guidelines file.'),
});

export type GenerateBlogPostInput = z.infer<typeof GenerateBlogPostInputSchema>;

const GenerateBlogPostOutputSchema = z.object({
  blogPost: z.string().describe('The generated blog post content in HTML format.'),
  metaTitle: z.string().describe('The generated meta title for SEO.'),
  metaDescription: z.string().describe('The generated meta description for SEO.'),
});

export type GenerateBlogPostOutput = z.infer<typeof GenerateBlogPostOutputSchema>;

export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  return generateBlogPostFlow(input);
}

const generateBlogPostPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: GenerateBlogPostInputSchema},
  output: {schema: GenerateBlogPostOutputSchema},
  prompt: `You are an expert blog writer and SEO specialist. Generate a complete blog post based on the following details.
The blog post content should be in HTML format.

Blog Title: {{{blogTitle}}}
Tone: {{{tone}}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}}{{/if}}
{{#if targetWordCount}}Target Word Count: ~{{{targetWordCount}}} words{{/if}}

{{#if productUrl}}
Please analyze the product at this URL and incorporate it into the blog post: {{{productUrl}}}
{{/if}}

{{#if generateComparisonTable}}
The blog post should include a comparison table.
{{#if competitorUrls}}
Analyze the products/services at these competitor URLs for the comparison table:
{{#each competitorUrls}}
- {{{this}}}
{{/each}}
{{/if}}
{{/if}}

{{#if referenceUrls}}
Use the following reference URLs for inspiration and information:
{{#each referenceUrls}}
- {{{this}}}
{{/each}}
{{/if}}

{{#if knowledgeBase}}
Use the following information from our knowledge base:
---
{{{knowledgeBase}}}
---
{{/if}}

{{#if brandGuidelines}}
Adhere to the following brand guidelines:
---
{{{brandGuidelines}}}
---
{{/if}}

Based on all the above, generate a compelling, well-structured, and SEO-optimized blog post. Also generate a meta title and meta description.
The final output must be in the specified JSON format.
`,
});

const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: GenerateBlogPostInputSchema,
    outputSchema: GenerateBlogPostOutputSchema,
  },
  async input => {
    // Filter out empty reference URLs
    const filteredInput = {
      ...input,
      referenceUrls: input.referenceUrls?.filter(url => url.trim() !== ''),
      competitorUrls: input.competitorUrls?.filter(url => url.trim() !== ''),
    };
    
    const {output} = await generateBlogPostPrompt(filteredInput);
    return output!;
  }
);
