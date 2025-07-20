'use server';

/**
 * @fileOverview AI agent that rewrites blog post content to be plagiarism-free
 * while maintaining core meaning, keywords, and tone.
 *
 * - rewritePlagiarismFree - A function that processes HTML content to make it plagiarism-free.
 * - RewritePlagiarismFreeInput - The input type.
 * - RewritePlagiarismFreeOutput - The return type.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const RewritePlagiarismFreeInputSchema = z.object({
  htmlContent: z.string().describe('The HTML content of the blog post to be rewritten.'),
  blogTitle: z.string().describe('The title of the blog post, for context.'),
  primaryKeyword: z.string().describe('The primary keyword, to be maintained and naturally integrated.'),
  secondaryKeyword: z.string().describe('The secondary keyword, to be maintained and naturally integrated.'),
  tone: z.enum(['Informational', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic']).describe('The desired tone of the blog post, to be maintained.'),
  targetWordCount: z.number().describe('The approximate target word count.'),
});
export type RewritePlagiarismFreeInput = z.infer<typeof RewritePlagiarismFreeInputSchema>;

const RewritePlagiarismFreeOutputSchema = z.object({
  rewrittenHtmlContent: z.string().describe('The rewritten blog post content in HTML format, optimized to be plagiarism-free.'),
});
export type RewritePlagiarismFreeOutput = z.infer<typeof RewritePlagiarismFreeOutputSchema>;

export async function rewritePlagiarismFree(input: RewritePlagiarismFreeInput): Promise<RewritePlagiarismFreeOutput> {
  return rewritePlagiarismFreeFlow(input);
}

// Prompt to convert HTML to plain text for easier rewriting
const htmlToTextPrompt = ai.definePrompt({
  name: 'htmlToPlainTextPromptForPlagiarismRewrite',
  input: {schema: z.object({ htmlContent: z.string() })},
  output: {schema: z.object({ plainTextContent: z.string() })},
  prompt: `Convert the following HTML content into clean, well-structured plain text.
Preserve paragraph breaks (as newlines) and the core meaning of list structures.
Remove all HTML tags. Focus on extracting the textual content.

HTML Content:
{{{htmlContent}}}

Plain Text Content:`,
  config: {
    temperature: 0.2,
  },
});

// Prompt for core plagiarism-free rewrite
const coreRewritePrompt = ai.definePrompt({
  name: 'corePlagiarismFreeRewritePrompt',
  input: {
    schema: z.object({
      plainTextContent: z.string(),
      blogTitle: z.string(),
      primaryKeyword: z.string(),
      secondaryKeyword: z.string(),
      tone: z.string(),
      targetWordCount: z.number(),
    }),
  },
  output: {schema: z.object({ rewrittenPlainText: z.string() })},
  prompt: `You are an expert editor tasked with rewriting the following text to make it original and plagiarism-free.
Your goal is to significantly alter the wording and sentence structure while preserving the original meaning, factual information, keywords, tone, and approximate word count.

Original Topic Context: "{{blogTitle}}"
Primary Keyword to maintain: "{{primaryKeyword}}"
Secondary Keyword to maintain: "{{secondaryKeyword}}"
Desired Tone: {{tone}}
Strict Target Word Count: At least {{targetWordCount}} words. The final output must be at least this long, and can be up to 100 words longer. Do not write less than the target.

Original Text:
{{{plainTextContent}}}

Rewrite this text comprehensively, applying the following techniques to ensure originality:

1.  **Deep Paraphrasing**: Do not just replace a few words. Rephrase entire ideas and concepts in new ways.
2.  **Sentence Structure Variation**: Radically change sentence structures. Combine short sentences, break up long ones, change active to passive voice (and vice-versa) where appropriate, and alter clause order.
3.  **Vocabulary Diversification**: Use a wide range of synonyms and alternative phrasing. Avoid using the same key non-common words as the original text if suitable alternatives exist.
4.  **Reorganization of Information (Subtle)**: If possible without changing the core message, slightly alter the order in which points or arguments are presented within paragraphs.
5.  **Maintain All Constraints**:
    *   The fundamental message, factual accuracy, and core intent of the original text MUST be preserved.
    *   The primary keyword "{{primaryKeyword}}" and secondary keyword "{{secondaryKeyword}}" must be naturally and seamlessly integrated into the rewritten text.
    *   The "{{tone}}" tone must be consistently maintained.
    *   The final output must be at least {{targetWordCount}} words long and can be up to 100 words longer. Do not write less than the target.
    *   All specific examples, data points, or unique terminology from the original text that are essential to its meaning should be retained, but presented within new sentence structures.
6.  **Apply SEO Best Practices**:
    *   **Keyword Integration**: Ensure the primary keyword is in the title (if rewritten), the first paragraph, and some subheadings. Use semantic/LSI keywords naturally.
    *   **Readability**: Use short paragraphs, lists where appropriate, and clear headings (H2, H3). Use bolding to emphasize key points.
    *   **E-E-A-T**: Write with a tone that conveys expertise and trustworthiness.

Provide ONLY the rewritten, plagiarism-free plain text. Do not include preambles, apologies, or meta-commentary.
Rewritten Plagiarism-Free Text:`,
  config: {
    temperature: 0.75, 
    safetySettings: [
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
    ],
  },
});

// Prompt to convert rewritten plain text back to HTML
const textToHtmlPrompt = ai.definePrompt({
  name: 'rewrittenTextToHtmlPromptForPlagiarism',
  input: {schema: z.object({ rewrittenPlainText: z.string(), blogTitle: z.string() })},
  output: {schema: z.object({ finalHtmlOutput: z.string() })},
  prompt: `Convert the following rewritten plain text into well-structured HTML.

Guidelines:
- Use <h1> for the main blog title if the first significant line of the text seems to be the title (e.g., "{{blogTitle}}"). If the text doesn't clearly start with the main title, begin with <h2> for the first major section heading or <p> if it's introductory content.
- Use <h2>, <h3>, and <h4> for other headings as appropriate, based on the structure implied by the plain text.
- Use <p> for paragraphs. Ensure distinct paragraphs in the plain text (separated by newlines) become distinct <p> tags.
- Use <ul> with <li> for bullet points (lines typically starting with '*' or '-').
- Use <ol> with <li> for numbered lists.
- Use <strong> for bold text.
- Use <em> for italic text.
- Ensure the output is ONLY the HTML content itself. Do not include \`<html>\`, \`<head>\`, or \`<body>\` tags.

Plain Text:
{{{rewrittenPlainText}}}

HTML Output:`,
  config: {
    temperature: 0.2,
  },
});


const rewritePlagiarismFreeFlow = ai.defineFlow(
  {
    name: 'rewritePlagiarismFreeFlow',
    inputSchema: RewritePlagiarismFreeInputSchema,
    outputSchema: RewritePlagiarismFreeOutputSchema,
  },
  async (input) => {
    // Step 1: Convert HTML to Plain Text
    const htmlToTextResult = await htmlToTextPrompt({ htmlContent: input.htmlContent });
    const plainTextContent = htmlToTextResult.output?.plainTextContent;

    if (!plainTextContent) {
      throw new Error('Failed to convert HTML to plain text for plagiarism rewrite.');
    }

    // Step 2: Core Plagiarism-Free Rewrite
    const coreRewriteResult = await coreRewritePrompt({
      plainTextContent,
      blogTitle: input.blogTitle,
      primaryKeyword: input.primaryKeyword,
      secondaryKeyword: input.secondaryKeyword,
      tone: input.tone,
      targetWordCount: input.targetWordCount,
    });
    const rewrittenPlainText = coreRewriteResult.output?.rewrittenPlainText;

    if (!rewrittenPlainText) {
      throw new Error('Failed to perform core plagiarism-free rewrite.');
    }

    // Step 3: Convert Rewritten Plain Text back to HTML
    const textToHtmlResult = await textToHtmlPrompt({ rewrittenPlainText, blogTitle: input.blogTitle });
    const finalHtmlOutput = textToHtmlResult.output?.finalHtmlOutput;

    if (!finalHtmlOutput) {
      throw new Error('Failed to convert rewritten text back to HTML.');
    }

    return { rewrittenHtmlContent: finalHtmlOutput };
  }
);
