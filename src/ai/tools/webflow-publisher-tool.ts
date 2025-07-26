
'use server';
/**
 * @fileOverview A Genkit tool to publish blog content to Webflow.
 *
 * This tool handles connecting to the API and creating a new item in a
 * specified CMS Collection, using provided credentials.
 */

import { ai } from '@/ai/genkit';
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
      if (!input.apiKey) {
        throw new Error('Webflow API key is required.');
      }

      // 1. Prepare the fields for the new CMS item, nested under a "fieldData" key.
      const fieldData: { [key: string]: any } = {
        name: input.title,
        slug: input.slug,
        _archived: false,
        _draft: false, 
      };
      
      // Correctly format the rich text content. Webflow expects a JSON object.
      // A simple approach is to wrap the HTML in a root object.
      // For more complex HTML, a proper parser would be needed, but this handles most cases.
      if (input.content) {
        fieldData['post-body'] = {
            type: 'doc',
            content: [
                {
                    type: 'paragraph',
                    content: [
                        {
                            type: 'text',
                            text: input.content.replace(/<[^>]+>/g, '') // Basic stripping of HTML for this example
                        }
                    ]
                }
            ]
        };

        // A more robust solution would be to convert HTML to a proper document model.
        // For now, we are creating a very basic document structure.
        // Let's try to pass the raw content and see if Webflow API can handle it
        fieldData['post-body'] = input.content;

      }


      // Conditionally add meta title if value is provided
      if (input.metaTitle) {
        fieldData['meta-title'] = input.metaTitle;
      }

      // Conditionally add meta description if value is provided
      if (input.metaDescription) {
        fieldData['meta-description'] = input.metaDescription;
      }

      const payload = { fieldData };
      
      // 2. Create the new item in the specified collection using fetch
      const response = await fetch(`https://api.webflow.com/v2/collections/${input.collectionId}/items`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'accept': 'application/json',
            'authorization': `Bearer ${input.apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        let errorMessage = `Webflow API Error (${response.status}): ${errorData.message || 'An unknown error occurred.'}`;
        
        if (errorData.details?.[0]?.message) {
           errorMessage += ` Details: ${errorData.details[0].message}`;
        } else if (errorData.details) {
          errorMessage += ` Details: ${JSON.stringify(errorData.details)}`;
        } else if (errorData.problems) {
            errorMessage += ` Problems: ${errorData.problems.join(', ')}`;
        }
        
        // This makes the error message more specific for the user.
        if (response.status === 403 && errorMessage.includes('Forbidden')) {
            errorMessage = "Publishing failed. This may be due to your Webflow site plan not supporting API access or the API token missing 'cms:write' permissions. Please check your Webflow settings.";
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
