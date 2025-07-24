
'use server';
/**
 * @fileOverview A Genkit tool to publish blog content to Webflow.
 *
 * This tool handles fetching Webflow credentials, connecting to the API,
 * and creating a new item in a specified CMS Collection.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import Webflow from 'webflow-api';
import { getIntegrations } from '@/lib/firebase/firestoreService';

// Input schema for the Webflow publisher tool
export const WebflowPublisherInputSchema = z.object({
  userId: z.string().describe('The ID of the user initiating the publish action.'),
  collectionId: z.string().describe('The ID of the Webflow CMS Collection to publish to.'),
  title: z.string().describe('The title of the blog post, which will be used for the "name" field.'),
  slug: z.string().describe('The URL-friendly slug for the blog post.'),
  content: z.string().describe('The full HTML content of the blog post for the rich text field.'),
  richTextFieldSlug: z.string().describe('The slug of the rich text field in the Webflow collection (e.g., "post-body").'),
});
export type WebflowPublisherInput = z.infer<typeof WebflowPublisherInputSchema>;

// Output schema for the Webflow publisher tool
export const WebflowPublisherOutputSchema = z.object({
  success: z.boolean().describe('Whether the publishing was successful.'),
  webflowItemId: z.string().optional().describe('The ID of the newly created item in Webflow.'),
  error: z.string().optional().describe('An error message if the publishing failed.'),
});
export type WebflowPublisherOutput = z.infer<typeof WebflowPublisherOutputSchema>;


export const webflowPublisherTool = ai.defineTool(
  {
    name: 'webflowPublisherTool',
    description: 'Publishes a blog post to a Webflow CMS collection.',
    inputSchema: WebflowPublisherInputSchema,
    outputSchema: WebflowPublisherOutputSchema,
  },
  async (input): Promise<WebflowPublisherOutput> => {
    try {
      // 1. Fetch Webflow integration credentials for the user
      const integrations = await getIntegrations(input.userId);
      const webflowIntegration = integrations.find(i => i.provider === 'Webflow');

      if (!webflowIntegration) {
        throw new Error('No Webflow integration found for this user.');
      }
      
      const { apiKey } = webflowIntegration.credentials;
      if (!apiKey) {
        throw new Error('Webflow API key is missing from the integration credentials.');
      }

      // 2. Initialize the Webflow API client
      const webflow = new Webflow({ token: apiKey });

      // 3. Prepare the fields for the new CMS item
      // The field names 'name' and 'slug' are standard in Webflow.
      // The rich text field name is dynamic based on user input.
      const fields = {
        name: input.title,
        slug: input.slug,
        [input.richTextFieldSlug]: input.content,
        _archived: false,
        _draft: false, // Set to false to publish immediately. Change to true to create a draft.
      };

      // 4. Create the new item in the specified collection
      const newItem = await webflow.collections.createItem(input.collectionId, { fields });

      if (!newItem || !newItem.id) {
          throw new Error('Failed to create item in Webflow, no item returned from API.');
      }

      return {
        success: true,
        webflowItemId: newItem.id,
      };

    } catch (error: any) {
      console.error('Error publishing to Webflow:', error);
      return {
        success: false,
        error: error.message || 'An unknown error occurred while publishing to Webflow.',
      };
    }
  }
);
