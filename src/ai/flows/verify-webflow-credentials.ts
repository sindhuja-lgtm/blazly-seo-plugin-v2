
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
import Webflow from 'webflow-api';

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

    const webflow = new Webflow({ token: input.apiKey });

    // The 'info' call is a lightweight way to check if the token is valid.
    // It will throw an error if the token is unauthorized.
    await webflow.info();

    return { success: true };
  } catch (error: any) {
    console.error('Webflow credential verification failed:', error);
    // Provide a user-friendly error message.
    let errorMessage = 'An unknown error occurred during verification.';
    if (error.response && error.response.status === 401) {
      errorMessage = 'The provided API Key is invalid or does not have the required permissions.';
    } else if (error.message) {
      errorMessage = error.message;
    }
    return { success: false, error: errorMessage };
  }
}
