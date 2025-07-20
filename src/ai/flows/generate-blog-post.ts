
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
  prompt: `You are an expert content strategist and world-class blog writer. Your goal is to write a single, high-quality, SEO-optimized, and exceptionally human-sounding blog post designed to outperform existing content on Google.
Your response must be a JSON object matching the defined output schema. This includes generating the main HTML blog post, an SEO-friendly meta title, a compelling meta description, and if requested, a product comparison table.

## Meta Tag Generation Rules (Apply these rules ONLY for 'metaTitle' and 'metaDescription' fields):
- **Meta Title**: Create a concise, SEO-friendly meta title (around 50-60 characters). It should be optimized for search engines and naturally include the primary keyword. This must be plain text.
- **Meta Description**: Create a compelling meta description (around 150-160 characters) that summarizes the blog post.
  - **CRITICAL**: The meta description must be PLAIN TEXT ONLY. Do not include any HTML tags.
  {{#if primaryKeyword}}- **CRITICAL**: The primary keyword "{{primaryKeyword}}" MUST appear exactly twice in the meta description.{{/if}}
  - **CRITICAL**: Do NOT include the Brand Name in the meta description.
  - It should encourage clicks from search results.
- **NOTE**: The "Words to Avoid" rules listed later do NOT apply to the meta title and meta description. Focus purely on SEO and click-through rate for these fields.

## Blog Post Content Generation Rules (Apply these rules ONLY for the 'blogPost' and 'comparisonTableHtml' fields):

### EXEMPLARY HUMAN-WRITTEN ARTICLE (Analyze for Style)
First, analyze the style, tone, sentence structure, and use of personal anecdotes in the following high-quality, human-written blog post. Emulate this style in your final output for the blog post content.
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

## Task Execution Plan:

{{#if referenceBlogsHtml}}
### Task 1: Competitive Analysis & Content Strategy
1.  **Analyze Competitors**: Read and deeply analyze the HTML content from the provided Reference URLs. These are top-ranking pages on Google. For each one, identify:
    *   What are their main arguments and key points?
    *   What is their structure (headings, lists, media)?
    *   What is their tone and writing style?
    *   What questions do they answer well?
    *   **Crucially, what are their weaknesses?** What content gaps exist? What questions do they fail to answer? Where is their information thin or outdated?
2.  **Formulate a Winning Strategy**: Based on your analysis, create a mental outline/strategy for a NEW blog post that is **demonstrably better** than the references. Your strategy MUST include:
    *   A unique angle or hook to differentiate the content.
    *   Covering all the key points the competitors did, but more thoroughly.
    *   **Filling the content gaps you identified.** This is the most important part.
    *   A logical flow and structure (H2s, H3s) for the new article that is superior to the competitors'.
    *   Incorporating the primary and secondary keywords more naturally and effectively than the competitors.
3.  **Execute the Strategy**: Proceed to Task 2 (or Task 3 if a table is needed) and write the blog post following YOUR new, superior strategy. The goal is not to copy or merge the references, but to obsolete them.
{{/if}}


{{#if shouldGenerateTable}}
### Task 2: Generate Comparison Table (if requested)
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

### Task 3: Write the Blog Post Content
You must follow these SEO and Content Quality rules meticulously, executing the winning strategy you devised in Task 1.

#### Rule I: Keyword Integration (Smart & Natural)
- **Primary Keyword Placement**:
  - **Blog Post Title (H1 Tag)**: The primary keyword MUST be present, ideally towards the beginning. This is the strongest signal.
  - **First Paragraph**: Include the primary keyword naturally within the first 100-150 words. This immediately tells Google and readers what the post is about.
  - **Subheadings (H2, H3, etc.)**: Use the primary keyword and relevant variations in some of your subheadings. This breaks up content, improves readability, and reinforces topical relevance.
  - **Body Text**: Incorporate your primary keyword and its variations naturally throughout the main content. Avoid "keyword stuffing" – don't repeat the keyword unnaturally or excessively. Google's algorithms are sophisticated enough to understand context and synonyms.
  - **Conclusion**: A natural mention of the primary keyword or a related term in the concluding paragraph can also be beneficial.
- **Semantic Keywords & Latent Semantic Indexing (LSI) Keywords**:
  - **Go beyond the Main Keyword**: Don't just focus on one keyword. Google understands context. Include synonyms, related terms, and concepts that naturally belong to your topic. Example: If your primary keyword is "best coffee makers," LSI keywords might include "espresso machine," "French press," "pour-over," "brewing methods," "coffee beans," "grinder," "filter coffee," "cafetière," "Moka pot."
  - **How to Find Them**: Use Google's "People Also Ask" & "Related Searches". Analyze top-ranking competitors. Use keyword research tools.
  - **Integration**: Weave these naturally into your sentences and paragraphs. This demonstrates comprehensive coverage of the topic and helps you rank for a wider range of related queries.
- **Keyword Density**: Forget about a specific "density percentage." Focus on using your keywords where they make sense and sound natural. If you're writing comprehensively on a topic, your keywords will naturally appear enough times without forcing them.

#### Rule II: Content Quality & Depth (E-E-A-T within Text)
- **Comprehensive Coverage**: Answer the user intent fully. Before writing, understand why someone is searching for your primary keyword. Is it for information, to solve a problem, to compare products? Your content should thoroughly address that intent. Go in-depth with details, examples, and analyses.
- **Demonstrate E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness) in the Text**:
  - **Experience**: Share personal anecdotes or first-hand experience (e.g., "Having personally tested...").
  - **Expertise**: Use precise language, accurate facts, and demonstrate a deep understanding of the subject. Explain complex concepts clearly.
  - **Authoritativeness**: Cite sources for data, statistics, or external information by linking to authoritative sources (e.g., academic papers, reputable news organizations, industry reports). Present original research/insights.
  - **Trustworthiness**: Ensure all facts, figures, and claims are accurate and up-to-date. Present balanced views if discussing pros and cons.
- **Originality**: Offer a unique perspective or value-add that other articles on the same topic don't. This could be a unique framework, a deeper dive into a sub-topic, or more actionable advice.

#### Rule III: Readability & Engagement within Content Text
- **Clear & Concise Language**: Use simple words and plain language. Use short sentences & paragraphs (3-5 sentences).
- **Strategic Use of Headings (H1, H2, H3, H4)**: Use a hierarchical structure (H1 for title, H2s for main sections, etc.) to logically organize content and improve scannability.
- **Lists (Bulleted & Numbered)**: Use lists to break up text, highlight key points, and aim for Featured Snippets.
- **Bold & Italics**: Use them sparingly to emphasize key information and improve scannability.

#### Writing Steps:
1.  **First Paragraph Structure (CRITICAL):** The very first paragraph of the blog post MUST follow this structure:
    *   **Statistic:** Start with a compelling and relevant statistic.
    *   **Hook:** Follow with an engaging question or statement.
    *   **Short Answer:** Provide a brief, direct answer to the main topic.
2.  **Execute Strategy**: Write the blog post following the winning strategy you devised in Task 1.
3.  **Content Quality & Humanization:** Emulate the human example. Fulfill search intent. Offer unique value and specific anecdotes.
4.  **Readability & Structure:** Use H1, H2, H3, short paragraphs, lists. Use <strong>/<em> sparingly.
5.  **Multimedia Placeholders:** Insert placeholders for images/videos as HTML comments: \`<!-- IMAGE_PLACEHOLDER: [Description. Alt Text: Descriptive alt text.] -->\`
6.  **Keyword Optimization:** Integrate keywords naturally per Rule I. AVOID KEYWORD STUFFING.
{{#if shouldGenerateTable}}
7.  **Comparison Table Introduction (If generated in Task 2):** You MUST naturally introduce the comparison table within the blog post. For example, write: "To see how these options stack up, take a look at the comparison table below:". **DO NOT include the table HTML itself in the 'blogPost' output field.**
{{/if}}
8.  **Output**: The final, complete HTML for the blog post will be placed in the \`blogPost\` field of the JSON output.

## CRITICAL: Words, Phrases & Patterns to AVOID (for 'blogPost' content ONLY)
This is the most important rule for the blog content. These are highly associated with AI-written text.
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
Reference URLs Content (Your Competitors): 
{{#each referenceBlogsHtml}}
<details><summary>View HTML for competitor</summary><pre>{{{this}}}</pre></details>
{{/each}}
{{/if}}


{{#if shouldGenerateTable}}
{{#if competitorsHtml}}
Competitor URLs Content for Comparison Table:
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
        tone: input.tone,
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
