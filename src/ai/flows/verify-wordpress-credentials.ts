
'use server';
/**
 * @fileOverview A Genkit flow to verify WordPress API credentials.
 * - verifyWordPressCredentials - A function that checks if credentials are valid.
 */

import { ai } from '@/ai/genkit';
import {
    VerifyWordPressCredentialsInputSchema,
    type VerifyWordPressCredentialsInput,
    VerifyWordPressCredentialsOutputSchema,
    type VerifyWordPressCredentialsOutput
} from '@/ai/types';

export async function verifyWordPressCredentials(input: VerifyWordPressCredentialsInput): Promise<VerifyWordPressCredentialsOutput> {
  return verifyWordPressCredentialsFlow(input);
}

const verifyWordPressCredentialsFlow = ai.defineFlow(
    {
      name: 'verifyWordPressCredentialsFlow',
      inputSchema: VerifyWordPressCredentialsInputSchema,
      outputSchema: VerifyWordPressCredentialsOutputSchema,
    },
    async (input): Promise<VerifyWordPressCredentialsOutput> => {
        try {
            const { siteUrl, username, applicationPassword } = input;

            if (!siteUrl || !username || !applicationPassword) {
                throw new Error('Site URL, Username, and Application Password are required.');
            }

            // The 'users/me' endpoint is a standard, lightweight way to check auth.
            const validationUrl = `${siteUrl.replace(/\/$/, '')}/wp-json/wp/v2/users/me`;
            
            // Encode credentials for Basic Authentication
            const encodedAuth = Buffer.from(`${username}:${applicationPassword}`).toString('base64');
            
            const response = await fetch(validationUrl, {
                method: 'GET',
                headers: {
                    'Authorization': `Basic ${encodedAuth}`,
                    'Content-Type': 'application/json'
                },
            });

            if (response.ok) {
                return { success: true };
            }
            
            const errorData = await response.json();
            let errorMessage = errorData.message || `API returned status ${response.status}`;

            if (response.status === 401) {
                if (errorData.code === 'rest_no_route') {
                    errorMessage = "Verification failed. Could not find the WordPress REST API endpoint. Please check your site URL and ensure the REST API is not disabled.";
                } else if (errorData.code === 'rest_cannot_create_post') {
                    errorMessage = "The user does not have permission to create posts. Please check user roles and capabilities in WordPress.";
                } else {
                    errorMessage = 'Authentication failed. Please check your Username and Application Password. Ensure Application Passwords are not blocked on your site.';
                }
            }

            return { success: false, error: errorMessage };

        } catch (error: any) {
            console.error('WordPress credential verification failed:', error);
            if (error.cause?.code === 'ENOTFOUND') {
                return { success: false, error: `Could not resolve the site URL. Please ensure it is correct and the site is accessible.`};
            }
            return { success: false, error: error.message || 'An unknown error occurred during verification.' };
        }
    }
);
