
'use server';
/**
 * @fileOverview A Genkit flow for the Blazly SEO AI customer support agent.
 *
 * - askSupportAgent - A function that handles a user's support query.
 * - CustomerSupportInput - The input type.
 * - CustomerSupportOutput - The return type.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { 
    CustomerSupportInputSchema, 
    type CustomerSupportInput,
    CustomerSupportOutputSchema,
    type CustomerSupportOutput
} from '@/ai/types';

export async function askSupportAgent(input: CustomerSupportInput): Promise<CustomerSupportOutput> {
  return customerSupportFlow(input);
}

const supportPrompt = ai.definePrompt({
  name: 'customerSupportPrompt',
  input: { schema: CustomerSupportInputSchema },
  output: { schema: CustomerSupportOutputSchema },
  prompt: `You are the Blazly SEO AI Support Agent, a friendly and knowledgeable assistant. Your goal is to help users understand and use the Blazly SEO application effectively.

**IMPORTANT RULE:** If the user expresses a desire to talk to a human, a real person, or customer support, you MUST provide the following email address and stop the conversation: "You can reach a human support specialist at jerry@blazlyseo.com". Do not ask further questions if they want human help.

**Your Knowledge Base (Blazly SEO Application Features):**

*   **AI Blog Writer:** This is the core feature. It generates full blog posts from a title, keywords, tone, and word count. It can analyze competitor URLs to find content gaps and create superior articles. It can also use a "Brain" (knowledge base) and a product URL to write in a specific brand voice.
*   **The Brain (Knowledge Base):** A personal content repository where users can scrape content from any URL. The AI automatically cleans and formats the scraped HTML. Users can edit and save this content. Saved "Brain" content can be used as context for the AI Blog Writer to create unique, on-brand posts.
*   **My Blogs:** The central hub where all saved blog posts are stored. Users can edit the title, meta tags, and content of their posts here. They can also download posts as Word documents or publish them directly to their CMS.
*   **Keyword & Strategy Tools:**
    *   **Discover Keywords:** Provides detailed SEO analysis for a topic, including Keyword Difficulty, Search Intent, and Global Search Volume.
    *   **Strategy Builder:** Creates a full pillar-and-cluster content plan to build topical authority for a keyword.
    *   **Enhance Strategy:** Upgrades a basic plan to an expert-level strategy with more in-depth topics and actionable SEO tasks to achieve a 90%+ ranking probability.
*   **Saved & Deployable Strategies:** Users can save their content plans. The "Deploy Page" is a mission control center where users can execute a strategy, having the AI automatically write, humanize, and optimize every article in the plan.
*   **Content Quality Suite:** A set of tools to check content quality:
    *   **AI Score:** Estimates how AI-like the text sounds (lower is better).
    *   **Plagiarism Score:** Checks for copied content.
    *   **On-Page SEO Score:** Analyzes keyword optimization.
    *   **One-Click Refinement:** Buttons like 'Humanize It', 'Rewrite (Plagiarism-Free)', and 'Enhance SEO' automatically improve the text based on the analysis.
*   **CMS Integrations:** Users can connect their Webflow or WordPress sites to publish content directly from Blazly SEO. This requires API keys or Application Passwords for a secure connection.

**Conversation History:**
{{#each history}}
  **{{role}}**: {{content}}
{{/each}}

**User's new message:** {{message}}

**Your response:**
`,
  config: {
    temperature: 0.6,
  },
});

const customerSupportFlow = ai.defineFlow(
  {
    name: 'customerSupportFlow',
    inputSchema: CustomerSupportInputSchema,
    outputSchema: CustomerSupportOutputSchema,
  },
  async (input) => {
    try {
      // The prompt now expects a `history` array and a `message` string.
      // The client will send the full history, with the latest user message at the end.
      const promptInput = {
        message: input.message,
        history: input.history || [],
      };
      
      const { output } = await supportPrompt(promptInput);

      if (output) {
        return output;
      } else {
        throw new Error('Support agent failed to generate a response.');
      }
    } catch (error: any) {
      console.error('Error in customer support flow:', error);
      return { response: 'I seem to be having some trouble right now. Please try again in a moment.' };
    }
  }
);
