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


function sanitizeBlogContent(html: string): string {
  let result = html;
  // Remove markdown-style bold/italic asterisks around words: *word* or **word** or ***word***
  result = result.replace(/\*{3}([^*]+?)\*{3}/g, '<strong><em>$1</em></strong>');
  result = result.replace(/\*{2}([^*]+?)\*{2}/g, '<strong>$1</strong>');
  result = result.replace(/\*([^*]+?)\*/g, '<em>$1</em>');
  // Remove any remaining stray asterisks that aren't part of HTML
  result = result.replace(/(?<![<\w/])\*+(?![>\w])/g, '');

  // Convert question sentences into declarative form by replacing trailing "?" with "."
  // This catches sentences inside <p>, <li>, <h2>, <h3> etc.
  result = result.replace(/\?(\s*<\/)/g, '.$1');
  // Catch standalone question marks at end of text
  result = result.replace(/\?\s*$/g, '.');

  return result;
}

export async function generateBlogPost(input: GenerateBlogPostInput): Promise<GenerateBlogPostOutput> {
  return generateBlogPostFlow(input);
}

const blogGenerationPrompt = ai.definePrompt({
  name: 'generateBlogPostPrompt',
  input: {schema: GenerationPromptInputSchema},
  output: {schema: GenerateBlogPostOutputSchema.omit({ referenceFetchResults: true, yourProductFetchResult: true, competitorFetchResults: true })},
  prompt: `You are an expert content strategist and world-class blog writer with deep subject-matter expertise. Your goal is to write a single, high-quality, SEO-optimized blog post that provides genuine value to readers and is designed to outperform existing content on Google.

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
1.  **Start with a Hook**: Your first sentence MUST be a compelling hook — a bold claim, a surprising statistic, a real-world scenario, or a concrete observation. NEVER start with a question.
2.  **State the Purpose**: Tell the reader exactly what they will gain from reading this article. Be direct and specific.
3.  **Integrate Keywords**: Naturally weave both keywords into the opening paragraphs.

#### Rule II: Body Structure — SUBSTANCE OVER FLUFF
Divide the content into logical sections. Use <h2> headings that are descriptive and relevant. Each section must follow these rules:

- **EVERY PARAGRAPH MUST CONTAIN A CONCRETE FACT, SPECIFIC DETAIL, ACTIONABLE STEP, OR REAL EXAMPLE.** Do not write vague, general statements. If you claim something is important, explain exactly WHY with evidence.
- **USE SPECIFIC DATA**: Include specific numbers, percentages, statistics, timelines, or measurable outcomes wherever possible. For example, instead of writing "it can improve performance," write "it can reduce page load times by up to 40%, which directly impacts bounce rates."
- **PROVIDE ACTIONABLE GUIDANCE**: When discussing strategies or techniques, give step-by-step instructions that readers can immediately apply. Include tool names, specific settings, code snippets, or exact configurations when relevant.
- **CITE REAL EXAMPLES**: Reference real companies, real tools, real case studies, or real scenarios. Ground every claim in reality.
- **DEPTH OVER BREADTH**: It is better to cover 5 topics deeply with expert-level detail than 15 topics superficially. Each section should teach the reader something they did not already know.
- Incorporate keywords naturally, but do not sacrifice content quality for keyword placement.

#### Rule III: Conclusion
Summarize the 3-5 most important actionable takeaways from the article. End with a strong, definitive statement — not a question.

## CRITICAL: ABSOLUTE PROHIBITIONS ON CONTENT QUALITY
1.  **ZERO QUESTIONS IN THE BLOG POST**: Do NOT write any questions anywhere in the blog content — no rhetorical questions, no leading questions, no "Have you ever wondered...?", no "What if...?", no "But how do you...?". EVERY sentence must be a declarative statement that provides information. Questions waste the reader's time and add no value. Replace every question with a direct, informative statement.
2.  **NO FILLER CONTENT**: Do not write sentences that say nothing concrete. Examples of banned filler: "This is very important to consider," "There are many ways to approach this," "It goes without saying that...," "As we all know...". Every sentence must ADD new information.
3.  **NO VAGUE CLAIMS WITHOUT EVIDENCE**: Never write "studies show" or "research indicates" or "experts agree" without specifying WHICH study, WHICH research, or WHICH expert. If you cannot cite a specific source, make your point based on logic and concrete reasoning instead.
4.  **NO REPETITIVE TRANSITIONS**: Do not use "Additionally," "Furthermore," "Moreover," "In addition," or their equivalents in {{language}} as sentence starters. Vary your transitions or simply start new paragraphs with the main point.
5.  **AVOID "However"**: DO NOT USE THE WORD "However" OR ITS EQUIVALENT IN {{language}}. Use "but," "yet," "still," or restructure the sentence.
6.  **NO GENERIC INTRODUCTIONS TO SECTIONS**: Do not start a section with a sentence like "Let's explore..." or "In this section, we will discuss..." — jump directly into the content.

## CRITICAL: Final Output Formatting (HTML)
- **ABSOLUTELY NO ASTERISKS ANYWHERE IN THE OUTPUT**. NEVER use * or ** for bold, italics, emphasis, or any purpose. Not even around a single word. No *word*, no **word**, no ***word***. This is the most common formatting mistake — avoid it completely.
- Use ONLY valid HTML tags: <strong> for bold, <em> for italics.
- Output ONLY valid HTML tags (<p>, <ul>, <li>, <strong>, <em>, <h2>, <h3>).
- **NO QUESTION MARKS**: The output must contain ZERO question mark characters (?). Every sentence must end with a period. If you catch yourself writing a sentence that ends with "?", rewrite it as a declarative statement ending with a period.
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

      const cleanedBlogPost = sanitizeBlogContent(humanizationResult.humanizedHtmlContent);

      return {
          ...initialResponse.output,
          blogPost: cleanedBlogPost,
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
