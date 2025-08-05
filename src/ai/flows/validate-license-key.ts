
'use server';
/**
 * @fileOverview A Genkit flow to validate and claim a license key.
 *
 * This flow provides a secure, server-side mechanism to check a license key
 * against the Firestore database and assign it to a user in an atomic transaction.
 */

import { ai } from '@/ai/genkit';
import { 
    ValidateLicenseKeyInputSchema,
    type ValidateLicenseKeyInput,
    ValidateLicenseKeyOutputSchema,
    type ValidateLicenseKeyOutput
} from '@/ai/types';
import { validateAndClaimLicenseKeyInFirestore } from '@/lib/firebase/firestoreService';

export async function validateAndClaimLicenseKey(input: ValidateLicenseKeyInput): Promise<ValidateLicenseKeyOutput> {
  return validateLicenseKeyFlow(input);
}

const validateLicenseKeyFlow = ai.defineFlow(
  {
    name: 'validateLicenseKeyFlow',
    inputSchema: ValidateLicenseKeyInputSchema,
    outputSchema: ValidateLicenseKeyOutputSchema,
  },
  async ({ userId, licenseKey }): Promise<ValidateLicenseKeyOutput> => {
    try {
      if (!userId || !licenseKey) {
        throw new Error("User ID and License Key are required.");
      }
      
      const result = await validateAndClaimLicenseKeyInFirestore(userId, licenseKey);
      
      return result;

    } catch (error: any) {
      console.error('Error in validateLicenseKeyFlow:', error);
      return {
        success: false,
        error: error.message || 'An unknown error occurred while validating the license key.',
      };
    }
  }
);
