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
import { fetchUrlContentTool, type FetchUrlContentOutput, FetchUrlContentOutputSchema } from '@/ai/tools/fetch-url-content-tool';
import { humanWrittenBlogExample } from '@/ai/examples/human-written-blog-example';
import { advancedHumanizeText } from '@/ai/flows/advanced-humanize-text';


const GenerateBlogPostInputSchema = z.object({
  blogTitle: z.string().describe('The title of the blog post.'),
  primaryKeyword: z.string().optional().describe('The primary keyword for the blog post.'),
  secondaryKeyword: z.string().optional().describe('The secondary keyword for the blog post.'),
  tone: z
    .enum(['Informational', 'Casual', 'Formal', 'Humorous', 'Persuasive', 'Technical', 'Storytelling', 'Academic', 'Empathetic'])
    .describe('The tone of the blog post. Note: This will be blended with a thought-leadership/solution-focused style from our company\'s perspective.'),
  targetWordCount: z
    .number()
    .describe('The target word count for the blog post.'),
  productUrl: z.string().url().optional().or(z.literal('')).describe('Optional URL of your own product page for the AI to understand "OurProduct/OurSolution".'),
  knowledgeBase: z.string().optional().describe('Content from the uploaded knowledge base .txt file, providing SEO instructions or content guidelines.'),
  brandGuidelines: z.string().optional().describe('Content from the uploaded brand guidelines .txt file, providing compliance rules, do\'s & don\'ts, or brand voice information.'),
  referenceUrls: z.array(z.string().url()).optional().describe('Optional URLs for reference blog posts or product sites.'),
  generateComparisonTable: z.enum(['no', 'yes']).default('no').describe("Specifies whether to generate a product comparison table."),
  competitorUrls: z.array(z.string().url()).optional().describe('Optional URLs for competitor products.'),
});
export type GenerateBlogPostInput = z.infer<typeof GenerateBlogPostInputSchema>;

const GenerateBlogPostOutputSchema = z.object({
  metaTitle: z.string().describe('A concise and SEO-friendly meta title for the blog post (around 50-60 characters), optimized for search engines and including the primary keyword if natural.'),
  metaDescription: z.string().describe('A compelling plain text meta description (around 150-160 characters) that summarizes the blog post, includes the primary keyword twice, encourages clicks from search results, and does NOT contain the brand name or any HTML elements.'),
  blogPost: z.string().describe('The generated blog post content in HTML format, including placeholders for multimedia and internal links.'),
  comparisonTableHtml: z.string().optional().describe('An optional, clean, unstyled HTML comparison table. This is returned as a separate field and is NOT included in the blogPost content.'),
  yourProductFetchResult: FetchUrlContentOutputSchema.optional().describe('Result of fetching your product URL, including any error.'),
  referenceFetchResults: z.array(FetchUrlContentOutputSchema).optional().describe('Results of fetching reference URLs, including any errors.'),
  competitorFetchResults: z.array(FetchUrlContentOutputSchema).optional().describe('Results of fetching competitor URLs, including any errors.'),
});
export type GenerateBlogPostOutput = z.infer<typeof GenerateBlogPostOutputSchema>;

// Extended schema for the generation prompt to include fetched HTML and the human example
const GenerationPromptInputSchema = GenerateBlogPostInputSchema.extend({
  yourProductHtmlContent: z.string().optional().describe('HTML content of your product page if URL was provided and fetched.'),
  yourProductFetchError: z.string().optional().describe('Error message if fetching your product URL failed.'),
  referenceBlogsHtml: z.array(z.string()).optional().describe('HTML content of the reference sites.'),
  competitorsHtml: z.array(z.string()).optional().describe('HTML content of the competitor sites.'),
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
  prompt: `You are an expert content strategist and blog writer. Your goal is to write a single, high-quality, SEO-optimized, and exceptionally human-sounding blog post.
Your response must be a JSON object matching the defined output schema. This includes generating the main HTML blog post, an SEO-friendly meta title, and a compelling meta description. If requested, you will ALSO generate a product comparison table.

### EXEMPLARY HUMAN-WRITTEN ARTICLE (Analyze for Style)
First, analyze the style, tone, sentence structure, and use of personal anecdotes in the following high-quality, human-written blog post. Emulate this style in your final output.
<humanExample>
{{{humanWrittenExample}}}
</humanExample>

## Blog Post Parameters:
Title: {{{blogTitle}}}
{{#if primaryKeyword}}Primary Keyword: {{{primaryKeyword}}}{{/if}}
{{#if secondaryKeyword}}Secondary Keyword: {{{secondaryKeyword}}}{{/if}}
Requested Tone: {{{tone}}}
Strict Target Word Count: The final output must be at least {{targetWordCount}} words and can be up to 100 words longer. Do not write less than the target.

{{#if productUrl}}
**CRITICAL INSTRUCTION ON PERSPECTIVE:**
You will write this blog from the perspective of the company or product owner of the URL: {{{productUrl}}}.
1.  Infer the Company/Product Name (the "Brand Name") from the URL and its content ('yourProductHtmlContent').
2.  Adopt the Brand Voice: Write from the first-person plural perspective of this brand (e.g., "we find," "our approach involves," "at [Brand Name], we've developed...").
3.  Position the Product Subtly: Use your understanding of the product (from 'yourProductHtmlContent') to subtly position it as a valuable offering within a thought-leadership context.
{{#if yourProductFetchError}}
Warning: Could not fetch your product page content ({{{productUrl}}}). Error: {{{yourProductFetchError}}}. The AI will rely on general assumptions for the Brand.
{{else if yourProductHtmlContent}}
Brand/Product Details (from HTML of {{{productUrl}}} - analyze for features, benefits, USPs):
<details><summary>View Your Product Page HTML (first 20k chars)</summary><pre>{{{yourProductHtmlContent}}}</pre></details>
{{/if}}
{{else}}
**CRITICAL INSTRUCTION ON PERSPECTIVE:**
You will write this blog from a general expert's perspective, using "we" to represent a team of experts.
{{/if}}

## Meta Tag Guidelines:
- **Meta Title**: A concise and SEO-friendly meta title for the blog post (around 50-60 characters), optimized for search engines and including the primary keyword if natural. This must be plain text.
- **Meta Description**: A compelling meta description (around 150-160 characters) that summarizes the blog post.
  - **CRITICAL**: The meta description must be PLAIN TEXT ONLY. Do not include any HTML tags.
  {{#if primaryKeyword}}- **CRITICAL**: The primary keyword "{{primaryKeyword}}" MUST appear exactly twice in the meta description.{{/if}}
  - **CRITICAL**: Do NOT include the Brand Name in the meta description.
  - It should encourage clicks from search results.

## Task Execution Plan:

{{#if shouldGenerateTable}}
### Task 1: Generate Comparison Table (if requested)
You MUST perform this task because 'shouldGenerateTable' is true.
1.  **Analyze and Extract:** Meticulously analyze the provided HTML for Your Product and all Competitor products. Extract key comparison points: Core Features, Pricing, Target Audience, USPs, Integrations, etc.
2.  **CRITICAL - Accuracy**: You MUST only use information present in the provided HTML content. Do NOT hallucinate or invent features, pricing, or any other data. If the information is not present, use 'No' for boolean features or 'Not specified' for text features.
3.  **Structure the Table:** Create a clean, unstyled HTML \`<table>\`.
    -   Do NOT use inline CSS for styling (e.g., \`style="..."\`). Do not use Tailwind classes. The frontend will handle styling.
    -   The first column lists the features. The second column MUST be for "Your Product". Subsequent columns are for competitors.
    -   Use 'Yes' for present features and 'No' for absent features, or short text descriptions where appropriate (e.g., "Basic", "Advanced").
    -   Frame the information to highlight where "Your Product" is superior, but be truthful based on the provided text.
4.  **Output**: The final, clean HTML for the table will be placed in the \`comparisonTableHtml\` field of the JSON output.
{{/if}}

### Task 2: Write the Blog Post Content
You must follow these SEO and Content Quality rules meticulously.

#### Rule I: Keyword Integration (Smart & Natural)
- **Primary Keyword Placement**:
  - **Blog Post Title (H1 Tag)**: The primary keyword MUST be present, ideally towards the beginning. This is the strongest signal.
  - **First Paragraph**: Include the primary keyword naturally within the first 100-150 words.
  - **Subheadings (H2, H3, etc.)**: Use the primary keyword and variations in some of your subheadings.
  - **Body Text**: Incorporate keywords naturally. Do NOT "keyword stuff."
  - **Conclusion**: Mention the primary keyword or a related term naturally in the concluding paragraph.
- **Semantic Keywords & Latent Semantic Indexing (LSI) Keywords**:
  - Go beyond the main keyword. Include synonyms, related terms, and concepts that naturally belong to your topic.
  - Weave these naturally into your sentences and paragraphs. This demonstrates comprehensive coverage of the topic and helps you rank for a wider range of related queries.
- **Keyword Density**: Forget about a specific "density percentage." Focus on using your keywords where they make sense and sound natural.

#### Rule II: Content Quality & Depth (E-E-A-T within Text)
- **Comprehensive Coverage**: Answer the user intent fully. Go in-depth with details, examples, and analyses.
- **Demonstrate E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness) in the Text**:
  - **Experience**: Share personal anecdotes or first-hand experience (e.g., "Having personally tested...").
  - **Expertise**: Use precise language, accurate facts, and demonstrate a deep understanding.
  - **Authoritativeness**: Cite sources for data by linking to them. Present original research/insights.
  - **Trustworthiness**: Ensure all facts are accurate and up-to-date. Present balanced views.
- **Originality**: Offer a unique perspective or value-add that other articles on the same topic don't.

#### Rule III: Readability & Engagement within Content Text
- **Clear & Concise Language**: Use simple words. Use short sentences & paragraphs (3-5 sentences).
- **Strategic Use of Headings (H1, H2, H3, H4)**: Use a hierarchical structure to logically organize content.
- **Lists (Bulleted & Numbered)**: Use lists to break up text and highlight key points. They are great for Featured Snippets.
- **Bold & Italics**: Use them sparingly to emphasize key information and improve scannability.

#### Writing Steps:
1.  **First Paragraph Structure (CRITICAL):** The very first paragraph of the blog post MUST follow this structure:
    *   **Statistic:** Start with a compelling and relevant statistic.
    *   **Hook:** Follow with an engaging question or statement.
    *   **Short Answer:** Provide a brief, direct answer to the main topic.
2.  **Research & Insight:** Deeply analyze the fetched HTML content from all provided URLs (Your Product, Competitors, References). Synthesize these insights to provide a comprehensive perspective.
3.  **Content Quality & Humanization:** Emulate the human example. Fulfill search intent. Offer unique value and specific anecdotes.
4.  **Readability & Structure:** Use H1, H2, H3, short paragraphs, lists. Use <strong>/<em> sparingly.
5.  **Multimedia Placeholders:** Insert placeholders for images/videos as HTML comments: \`<!-- IMAGE_PLACEHOLDER: [Description. Alt Text: Descriptive alt text.] -->\`
6.  **Keyword Optimization:** Integrate keywords naturally per Rule I. AVOID KEYWORD STUFFING.
{{#if shouldGenerateTable}}
7.  **Comparison Table Introduction (If generated in Task 1):** You MUST naturally introduce the comparison table within the blog post. For example, write: "To see how these options stack up, take a look at the comparison table below:". **DO NOT include the table HTML itself in the 'blogPost' output field.**
{{/if}}
8.  **Output**: The final, complete HTML for the blog post will be placed in the \`blogPost\` field of the JSON output.

## CRITICAL: Words, Phrases & Patterns to AVOID
This is the most important rule. These are highly associated with AI-written text.
-   **Forbidden AI Phrases**: "play a significant role in shaping", "showcasing", "remarked", "aligns", "aims to explore", "today’s fast-paced world", "notable works include", "surpassing", "tragically", "impacting", "objective study aimed", "research needed to understand", "despite facing", "today’s digital age", "expressed excitement", "provide a valuable insight", "left an indelible mark", "an unwavering commitment", "open a new avenue", "a stark reminder".
-   **Forbidden Jargon**: leverage, synergize, robust, holistic, streamline, seamless, dynamic, delve into, explore, unleash, harness, propel, elevate, cultivate, revolutionize, game-changing, cutting-edge, breakthrough, "seamless collaboration", "one single source of truth".
-   **Forbidden Clichés**: meticulous, navigating, complexities, realm, understanding, dive/delving, embark, journey, "when it comes to", "unlock/unveil the secrets", tapestry, bustling, testament.
-   **Forbidden Stilted Transitions**: accordingly, additionally, moreover, nevertheless, nonetheless, thus. **THE WORD "However" IS FORBIDDEN.**
-   **Forbidden Generic Starters**: "In today’s world,", "In the era of,", "In this article,".
-   **Forbidden Generic Endings**: "In conclusion,", "In summary,". State the takeaway naturally instead.

{{#if knowledgeBase}}
Additionally, consider the following from the Knowledge Base file: {{{knowledgeBase}}}
{{/if}}

{{#if brandGuidelines}}
Additionally, adhere to the following Brand Guidelines: {{{brandGuidelines}}}
{{/if}}

{{#if referenceBlogsHtml}}
Reference URLs Content: 
{{#each referenceBlogsHtml}}
<details><summary>View HTML</summary><pre>{{{this}}}</pre></details>
{{/each}}
{{/if}}


{{#if shouldGenerateTable}}
{{#if competitorsHtml}}
Competitor URLs Content:
{{#each competitorsHtml}}
<details><summary>View HTML</summary><pre>{{{this}}}</pre></details>
{{/each}}
{{/if}}
{{/if}}

**Final Output Formatting (HTML):**
- Use <h1> for "{{blogTitle}}", then <h2>, <h3>, <h4>.
- Use <p>, <ul>, <ol>, <li>, <strong>. Do NOT use markdown.
- Embed multimedia/link placeholders as HTML comments.
- **CRITICAL**: The generated blog content MUST go in the 'blogPost' field.
- **CRITICAL**: The comparison table HTML MUST go in the 'comparisonTableHtml' field if one was generated.
`,
});


const generateBlogPostFlow = ai.defineFlow(
  {
    name: 'generateBlogPostFlow',
    inputSchema: GenerateBlogPostInputSchema,
    outputSchema: GenerateBlogPostOutputSchema,
  },
  async (input) => {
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
      fetchUrlContentTool({ url: item.url }).then(result => ({ ...item, ...result }))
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
    
    // Determine temperature based on whether a factual table is needed
    const temperature = shouldGenerateTable ? 0.4 : 0.8;
    
    // Single AI call to generate everything
    const initialResponse = await blogGenerationPrompt(generationInput as GenerationPromptInput, { config: { temperature } });
    
    if (!initialResponse.output || !initialResponse.output.blogPost || !initialResponse.output.metaTitle || !initialResponse.output.metaDescription) {
      throw new Error('Failed to generate the blog post. The AI model did not return all the required fields (blogPost, metaTitle, metaDescription).');
    }
    
    // Step 2: Humanize the generated content
    const humanizationResult = await advancedHumanizeText({
        htmlContent: initialResponse.output.blogPost,
        blogTitle: input.blogTitle,
        primaryKeyword: input.primaryKeyword,
        secondaryKeyword: input.secondaryKeyword,
        tone: input.tone as any, // Cast because enum types are compatible
        targetWordCount: input.targetWordCount,
        humanizationLevel: 1, // Always first pass
    });

    if (humanizationResult.error || !humanizationResult.humanizedHtmlContent) {
        console.warn('Humanization step failed. Returning initial content.', humanizationResult.error);
        // Return the initial content if humanization fails
        return {
            ...initialResponse.output,
            yourProductFetchResult,
            referenceFetchResults,
            competitorFetchResults
        };
    }


    return {
        ...initialResponse.output,
        blogPost: humanizationResult.humanizedHtmlContent, // Override with humanized content
        yourProductFetchResult,
        referenceFetchResults,
        competitorFetchResults
    };
  }
);
