
'use server';
/**
 * @fileOverview A Genkit tool to publish blog content to Webflow.
 *
 * This tool handles fetching Webflow credentials, connecting to the API,
 * and creating a new item in a specified CMS Collection.
 */

import { ai } from '@/ai/genkit';
import { getIntegrations } from '@/lib/firebase/firestoreService';
import {
    WebflowPublisherInputSchema,
    type WebflowPublisherInput,
    WebflowPublisherOutputSchema,
    type WebflowPublisherOutput
} from '@/ai/types';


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

      // 2. Prepare the fields for the new CMS item
      // The field names 'name' and 'slug' are standard in Webflow.
      // The rich text field name is dynamic based on user input.
      const fields = {
        name: input.title,
        slug: input.slug,
        [input.richTextFieldSlug]: input.content,
        _archived: false,
        _draft: true, // Set to true to create a draft. This works with standard CMS permissions.
      };

      // 3. Create the new item in the specified collection using fetch
      const response = await fetch(`https://api.webflow.com/v2/collections/${input.collectionId}/items`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'accept': 'application/json',
            'authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ fields }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.message || `Webflow API Error: ${response.status}`;

        if (response.status === 403) {
            if (errorMessage.includes('cms:write')) {
                throw new Error("Publishing failed. Your API key is missing required permissions. Please edit your API token in Webflow and add the 'cms:write' scope.");
            }
            if (errorMessage.includes('sites:publish')) {
                throw new Error("Publishing live failed. Your API key is missing the 'sites:publish' scope. The item can be created as a draft instead.");
            }
        }

        throw new Error(errorMessage);
      }

      const newItem = await response.json();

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
