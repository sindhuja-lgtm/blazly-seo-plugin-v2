
'use server';
/**
 * @fileOverview A Genkit tool to fetch the fields for a specific Webflow CMS collection.
 */

import { ai } from '@/ai/genkit';
import { getIntegrations } from '@/lib/firebase/firestoreService';
import { 
    GetWebflowCollectionFieldsInputSchema, 
    GetWebflowCollectionFieldsOutputSchema,
    type GetWebflowCollectionFieldsOutput
} from '@/ai/types';

export const getWebflowCollectionFieldsTool = ai.defineTool(
  {
    name: 'getWebflowCollectionFieldsTool',
    description: 'Fetches the fields for a specific Webflow CMS collection.',
    inputSchema: GetWebflowCollectionFieldsInputSchema,
    outputSchema: GetWebflowCollectionFieldsOutputSchema,
  },
  async (input): Promise<GetWebflowCollectionFieldsOutput> => {
    try {
      // 1. Fetch Webflow integration credentials for the user
      const integrations = await getIntegrations(input.userId);
      const webflowIntegration = integrations.find(i => i.provider === 'Webflow');

      if (!webflowIntegration) {
        throw new Error('No Webflow integration found for this user.');
      }
      
      const { apiKey } = webflowIntegration.credentials;
      if (!apiKey) {
        throw new Error('Webflow API key is missing from credentials.');
      }

      // 2. Fetch the collection details, which include the fields
      const response = await fetch(`https://api.webflow.com/v2/collections/${input.collectionId}`, {
        method: 'GET',
        headers: {
            'accept': 'application/json',
            'authorization': `Bearer ${apiKey}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || `Webflow API Error: ${response.status}`);
      }
      
      const collectionData = await response.json();
      
      const fields = collectionData.fields.map((field: any) => ({
        id: field.id,
        displayName: field.displayName,
        slug: field.slug,
        type: field.type,
        isRequired: field.isRequired,
      }));

      return { fields };

    } catch (error: any) {
      console.error('Error fetching Webflow collection fields:', error);
      return {
        error: error.message || 'An unknown error occurred while fetching collection fields.',
      };
    }
  }
);
