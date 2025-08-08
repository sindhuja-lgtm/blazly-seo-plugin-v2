
'use server';
/**
 * @fileOverview A Genkit tool to publish blog content to Wix using the CMS API.
 *
 * This tool handles connecting to the Wix API and creating a new item in a
 * specified CMS Collection, then publishing it.
 */

import { ai } from '@/ai/genkit';
import {
    WixPublisherInputSchema,
    type WixPublisherInput,
    WixPublisherOutputSchema,
    type WixPublisherOutput
} from '@/ai/types';

// Helper function to create a URL-friendly slug
const createSlug = (title: string): string => {
  return title
    .toLowerCase()
    .replace(/ /g, '-')
    .replace(/[^\w-]+/g, '');
};

export const wixPublisherTool = ai.defineTool(
  {
    name: 'wixPublisherTool',
    description: 'Publishes a blog post to a Wix CMS collection.',
    inputSchema: WixPublisherInputSchema,
    outputSchema: WixPublisherOutputSchema,
  },
  async (input): Promise<WixPublisherOutput> => {
    try {
      const { apiKey, collectionId, title, content, excerpt } = input;
      if (!apiKey || !collectionId || !title || !content) {
        throw new Error('Wix API Key, Collection ID, Title, and Content are required.');
      }

      // 1. Prepare the authorization header
      const headers = {
        'Content-Type': 'application/json',
        'Authorization': apiKey,
      };

      // 2. Prepare the payload to create the new item in the collection
      const slug = createSlug(title);
      const createPayload = {
        data: {
          title,
          slug,
          content,
          excerpt: excerpt || content.substring(0, 150),
        },
      };
      
      // 3. Create the new item using the Wix CMS API
      const createResponse = await fetch(`https://www.wixapis.com/cms/v2/collections/${collectionId}/items`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(createPayload),
      });

      const createData = await createResponse.json();

      if (!createResponse.ok) {
        throw new Error(createData.message || `Wix API Error (${createResponse.status}): Failed to create item.`);
      }

      const newItemId = createData.item?.id;
      if (!newItemId) {
          throw new Error('Failed to create item in Wix, no item ID returned from API.');
      }
      
      // 4. Publish the newly created item
      const publishResponse = await fetch(`https://www.wixapis.com/cms/v2/collections/${collectionId}/items/${newItemId}/publish`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({}) // Publish endpoint requires an empty JSON body
      });
      
      if(!publishResponse.ok) {
        const publishErrorData = await publishResponse.json();
        // Log the item creation but notify user of publish failure
        console.warn(`Wix item ${newItemId} created but failed to publish.`);
        throw new Error(publishErrorData.message || `Wix API Error (${publishResponse.status}): Item created but failed to publish.`);
      }


      return {
        success: true,
        postId: newItemId,
      };

    } catch (error: any) {
      console.error('Error publishing to Wix:', error);
      return {
        success: false,
        error: error.message || 'An unknown error occurred while publishing to Wix.',
      };
    }
  }
);
