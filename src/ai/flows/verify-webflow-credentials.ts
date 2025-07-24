
'use server';
/**
 * @fileOverview A Genkit flow to verify Webflow API credentials.
 *
 * - verifyWebflowCredentials - A function that checks if an API key is valid.
 * - VerifyWebflowCredentialsInputSchema - The input schema for the verification function.
 * - VerifyWebflowCredentialsOutputSchema - The output schema for the verification function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

export const VerifyWebflowCredentialsInputSchema = z.object({
  apiKey: z.string().describe('The Webflow API key to verify.'),
});
export type VerifyWebflowCredentialsInput = z.infer<typeof VerifyWebflowCredentialsInputSchema>;

export const VerifyWebflowCredentialsOutputSchema = z.object({
  success: z.boolean().describe('Whether the credentials are valid or not.'),
  error: z.string().optional().describe('An error message if verification failed.'),
});
export type VerifyWebflowCredentialsOutput = z.infer<typeof VerifyWebflowCredentialsOutputSchema>;

export async function verifyWebflowCredentials(input: VerifyWebflowCredentialsInput): Promise<VerifyWebflowCredentialsOutput> {
  try {
    if (!input.apiKey) {
      throw new Error('API Key is required for verification.');
    }

    // A lightweight API endpoint to check if the token is valid.
    const response = await fetch('https://api.webflow.com/v2/sites', {
      method: 'GET',
      headers: {
        'accept': 'application/json',
        'authorization': `Bearer ${input.apiKey}`,
      },
    });

    if (response.ok) {
      return { success: true };
    } else {
      const errorData = await response.json();
      const errorMessage = errorData?.message || `API returned status ${response.status}`;
      if (response.status === 401) {
          return { success: false, error: 'The provided API Key is invalid or does not have the required permissions.' };
      }
      return { success: false, error: errorMessage };
    }

  } catch (error: any) {
    console.error('Webflow credential verification failed:', error);
    return { success: false, error: error.message || 'An unknown error occurred during verification.' };
  }
}
