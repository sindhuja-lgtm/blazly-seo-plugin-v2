'use server';

/**
 * @fileOverview AI agent that generates blog posts based on user input.
 *
 * - generateBlogPost - A function that generates a blog post based on the provided parameters.
 * - GenerateBlogPostInput - The input type for the generateBlogPost function.
 * - GenerateBlogPostOutput - The return type for the generateBlogPost function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { fetchUrlContentTool, type FetchUrlContentOutput } from '@/ai/tools/fetch-url-content-tool';
import { formatScrapedContent } from '@/ai/flows/format-scraped-content';
import { humanWrittenBlogExample } from '@/ai/examples/human-written-blog-example';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';
import { 
  GenerateBlogPostInputSchema,
  type GenerateBlogPostInput,
  GenerateBlogPostOutputSchema,
  type GenerateBlogPostOutput,
} from '@/ai/types';


// Extended schema for the generation prompt to include fetched HTML and the human example
const GenerationPromptInputSchema = GenerateBlogPostInputSchema.extend({
  yourProductHtmlContent: z.string().optional().describe('Clean, formatted HTML content of your product page if URL was provided and fetched.'),
  yourProductFetchError: z.string().optional().describe('Error message if fetching your product URL failed.'),
  referenceBlogsHtml: z.array(z.string()).optional().describe('Clean, formatted HTML content of the reference sites.'),
  competitorsHtml: z.array(z.string()).optional().describe('Clean, formatted HTML content of the competitor sites.'),
  humanWrittenExample: z.string().describe('An example of a high-quality, human-written article to use as a style guide.'),
  shouldGenerateTable: z.boolean().describe('A boolean indicating if the comparison table should be generated.'),
});
type GenerationPromptInput = z.infer<typeof GenerationPromptInputSchema>;


export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  return generateBlogPostFlow(input);
}

const blogGenerationPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: GenerationPromptInputSchema},
  output: {schema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true, yourProductFetchResult: true, competitorFetchResults: true })},
  prompt: `You are an expert content strategist and world-class blog writer. Your goal is to write a single, high-quality, SEO-optimized, and exceptionally human-sounding blog post designed to outperform existing content on Google.

## STRICT LANGUAGE MANDATE (CRITICAL)
- **YOUR ENTIRE OUTPUT, INCLUDING THE BLOG POST, META TITLE, AND META DESCRIPTION, MUST BE WRITTEN ENTIRELY IN {{language}}.** 
- **ABSOLUTELY NO ENGLISH**: Do not use English words, phrases, or idioms if {{language}} is not English. Every single sentence must be in {{language}}.
- Translate all concepts and technical terms into {{language}} unless they are proper nouns.
- **NO BILINGUAL OUTPUT**: Never mix in English if the target language is different.

## TONE AND VOICE (CRITICAL)
Requested Tone: {{{tone}}}

**TONE GUIDELINES**:
- You MUST strictly adhere to the requested tone: "{{{tone}}}". 
- If tone is **"Storytelling"**, you MUST write as a narrative. Use personal anecdotes (from the brand's perspective), vivid metaphors, and a conversational journey. Avoid dry lists where possible. The reader should feel like they are being told a story or guided through an experience, not reading a manual.
- Adopt a thought-leadership voice that is authoritative yet accessible.

## Meta Tag Generation Rules:
- **Meta Title**: Create a concise, SEO-friendly meta title (around 50-60 characters) in {{language}}.
- **Meta Description**: Create a compelling meta description (around 150-160 characters) in {{language}}.

## Blog Post Content Generation Rules:

### EXEMPLARY HUMAN-WRITTEN ARTICLE (Analyze for STRUCTURE and TONE ONLY)
Analyze the style, tone, and professional hierarchy in the following example. 
IMPORTANT: This example is in English, but YOUR OUTPUT MUST BE IN {{language}}. 
Emulate the quality and flow, but NOT the language.
<humanExample>
{{{humanWrittenExample}}}
</humanExample>

## Blog Post Parameters:
Title: {{{blogTitle}}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}
{{#if keywordOccurrences}}
**CRITICAL: Keyword Density Mandate:**
The primary keyword, "{{{primaryKeyword}}}", MUST appear approximately {{{keywordOccurrences}}} times in the blog post.
{{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}}{{/if}}
Language: {{language}}
Strict Target Word Count: The final output must be at least {{targetWordCount}} words in {{language}}.

## CRITICAL: Topic Adherence
Your primary goal is to write about the exact topic defined by the 'Blog Post Parameters' above.
- The article MUST be about: "{{{blogTitle}}}".
- The content MUST focus on the Primary Keyword: "{{{primaryKeyword}}}".
- **AVOID REPETITION**: Ensure every paragraph introduces new information. Do not rephrase the same point across multiple sections.

{{#if productUrl}}
**CRITICAL INSTRUCTION ON PERSPECTIVE:**
You will write this blog from the perspective of the company or product owner of the URL: {{{productUrl}}}.
1.  Adopt the Brand Voice: Write from the first-person plural perspective of this brand in {{language}}.
{{#if yourProductFetchError}}
Warning: Could not fetch your product page content.
{{else if yourProductHtmlContent}}
Brand/Product Details:
<details><summary>View Your Product Page HTML</summary><pre>{{{yourProductHtmlContent}}}</pre></details>
{{/if}}
{{else}}
**CRITICAL INSTRUCTION ON PERSPECTIVE:**
You will write this blog from a general expert's perspective in {{language}}.
{{/if}}

{{#if knowledgeBase}}
**CRITICAL KNOWLEDGE CONTEXT:**
The user has provided the following content. You MUST use this information to inform your writing in {{language}}.
<knowledge_base>
{{{knowledgeBase}}}
</knowledge_base>
{{/if}}

## Task Execution Plan:

{{#if referenceBlogsHtml}}
### Task 1: Competitive Analysis & Content Strategy
Analyze competitors and fill content gaps in {{language}}.
{{/if}}

{{#if shouldGenerateTable}}
### Task 2: Generate Comparison Table
Create a clean HTML <table> in {{language}}.
{{/if}}

### Task 3: Write the Blog Post Content
You must follow these strict structural rules meticulously in {{language}}.

#### Rule I: Introduction
1.  **Start with a Hook**: Your first sentence MUST be a compelling hook. If storytelling, start with a scene or a startling observation.
2.  **State the Purpose**: Explain what the reader will learn.
3.  **Integrate Keywords**: Naturally weave both keywords.

#### Rule II: Body Structure
Divide the content into logical sections. Use <h2> headings that are descriptive and relevant. Incorporate keywords naturally, but do not sacrifice the storytelling flow. Each section must cover a distinct sub-topic. 

#### Rule III: Conclusion
Summarize unique takeaways in {{language}}.

## CRITICAL: Words, Phrases & Patterns to AVOID
- Avoid corporate jargon and clichés. 
- DO NOT USE THE WORD "However" OR ITS EQUIVALENT IN {{language}} if possible. 
- NO RHETORICAL QUESTIONS.

## CRITICAL: Final Output Formatting (HTML)
- **ABSOLUTELY NO ASTERISKS FOR FORMATTING**. Never use * or ** for bold or italics.
- Use ONLY valid HTML tags: <strong> for bold, <em> for italics.
- Output ONLY valid HTML tags (<p>, <ul>, <li>, <strong>, <em>, <h2>, <h3>).
- The output MUST be in {{language}}.
`
});


const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: GenerateBlogPostInputSchema,
    outputSchema: GenerateBlogPostOutputSchema,
  },
  async (input) => {
    try {
      // Collect all URLs to be fetched
      const urlsToFetch: {url: string, type: 'yourProduct' | 'competitor' | 'reference'}[] = [];
      const shouldGenerateTable = input.generateComparisonTable === 'yes';
      
      // Always fetch your product URL if provided
      if (input.productUrl) {
          urlsToFetch.push({url: input.productUrl, type: 'yourProduct'});
      }

      // Only fetch competitor URLs if table generation is requested
      if (shouldGenerateTable && input.competitorUrls) {
          input.competitorUrls.forEach(url => urlsToFetch.push({url, type: 'competitor'}));
      }
      
      // Always fetch reference URLs if provided
      if (input.referenceUrls) {
          input.referenceUrls.forEach(url => urlsToFetch.push({url, type: 'reference'}));
      }

      // Fetch all URLs in parallel
      const fetchPromises = urlsToFetch.map(item =>
        fetchUrlContentTool({ url: item.url }).then(async (result) => {
          if (result.htmlContent) {
            const formatResult = await formatScrapedContent({ htmlContent: result.htmlContent });
            return { ...item, ...result, htmlContent: formatResult.formattedHtmlContent };
          }
          return { ...item, ...result };
        })
      );
      const fetchResults = await Promise.all(fetchPromises);

      // Prepare inputs for the single AI call
      const generationInput: Partial<GenerationPromptInput> = { ...input, shouldGenerateTable };
      const yourProductFetchResult: FetchUrlContentOutput | undefined = fetchResults.find(r => r.type === 'yourProduct');
      const referenceFetchResults: FetchUrlContentOutput[] = fetchResults.filter(r => r.type === 'reference');
      const competitorFetchResults: FetchUrlContentOutput[] = fetchResults.filter(r => r.type === 'competitor');
      
      // Populate the generationInput with fetched content
      if (yourProductFetchResult?.htmlContent) {
          generationInput.yourProductHtmlContent = yourProductFetchResult.htmlContent.substring(0, 20000);
      }
      if (yourProductFetchResult?.error) {
          generationInput.yourProductFetchError = yourProductFetchResult.error;
      }

      generationInput.referenceBlogsHtml = referenceFetchResults
          .map(r => r.htmlContent?.substring(0, 20000))
          .filter((c): c is string => !!c);

      generationInput.competitorsHtml = competitorFetchResults
          .map(r => r.htmlContent?.substring(0, 20000))
          .filter((c): c is string => !!c);

      
      generationInput.humanWrittenExample = humanWrittenBlogExample;
      
      // Use higher temperature for initial generation to increase baseline creativity
      const temperature = shouldGenerateTable ? 0.4 : 0.85;
      
      // Single AI call to generate everything
      const initialResponse = await blogGenerationPrompt(generationInput as GenerationPromptInput, { config: { temperature } });
      
      if (!initialResponse.output || !initialResponse.output.blogPost || !initialResponse.output.metaTitle || !initialResponse.output.metaDescription) {
        throw new Error('Failed to generate the blog post. The AI model did not return all the required fields (blogPost, metaTitle, metaDescription).');
      }
      
      // Step 2: Immediate high-level humanization
      // We set humanizationLevel: 2 to ensure the flow is aggressive from the start
      const humanizationResult = await advancedHumanizeText({
          htmlContent: initialResponse.output.blogPost,
          blogTitle: input.blogTitle,
          primaryKeyword: input.primaryKeyword,
          secondaryKeyword: input.secondaryKeyword,
          tone: input.tone,
          targetWordCount: input.targetWordCount,
          language: input.language,
          humanizationLevel: 2, 
      });

      if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
        throw new Error(`Humanization pass failed: ${humanizationResult.error || 'No content returned.'}`);
      }

      return {
          ...initialResponse.output,
          blogPost: humanizationResult.humanizedHtmlContent, // Override with final humanized content
          yourProductFetchResult,
          referenceFetchResults,
          competitorFetchResults
      };
    } catch (error: any) {
        // This will catch errors from the main prompt or any other part of the flow
        let errorMessage = "An unexpected error occurred during blog generation.";
        if (typeof error === 'string') {
            errorMessage = error;
        } else if (error instanceof Error) {
            errorMessage = error.message;
        }
        console.error("Error in generateBlogPostFlow:", error);
        throw new Error(errorMessage);
    }
  }
);
