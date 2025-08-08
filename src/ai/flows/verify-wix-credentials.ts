
'use server';
/**
 * @fileOverview A Genkit flow to verify Wix API credentials.
 * - verifyWixCredentials - A function that checks if credentials are valid.
 */

import { ai } from '@/ai/genkit';
import {
    VerifyWixCredentialsInputSchema,
    type VerifyWixCredentialsInput,
    VerifyWixCredentialsOutputSchema,
    type VerifyWixCredentialsOutput
} from '@/ai/types';

export async function verifyWixCredentials(input: VerifyWixCredentialsInput): Promise<VerifyWixCredentialsOutput> {
  return verifyWixCredentialsFlow(input);
}

const verifyWixCredentialsFlow = ai.defineFlow(
    {
      name: 'verifyWixCredentialsFlow',
      inputSchema: VerifyWixCredentialsInputSchema,
      outputSchema: VerifyWixCredentialsOutputSchema,
    },
    async (input): Promise<VerifyWixCredentialsOutput> => {
        try {
            const { apiKey } = input;

            if (!apiKey) {
                throw new Error('Wix API Key is required.');
            }

            // A lightweight endpoint to check if credentials are valid by fetching collections.
            const validationUrl = `https://www.wixapis.com/cms/v2/collections`;
            
            const response = await fetch(validationUrl, {
                method: 'GET',
                headers: {
                    'Authorization': apiKey,
                    'Content-Type': 'application/json'
                },
            });

            if (response.ok) {
                return { success: true };
            }
            
            const errorData = await response.json();
            let errorMessage = errorData.message || `API returned status ${response.status}`;

            if (response.status === 401 || response.status === 403) {
                errorMessage = 'Authentication failed. The provided Wix API Key is invalid or does not have permissions to read CMS collections.';
            }

            return { success: false, error: errorMessage };

        } catch (error: any) {
            console.error('Wix credential verification failed:', error);
            return { success: false, error: error.message || 'An unknown error occurred during verification.' };
        }
    }
);
