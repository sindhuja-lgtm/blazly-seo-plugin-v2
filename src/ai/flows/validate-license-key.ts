
'use server';
/**
 * @fileOverview A Genkit flow to validate a license key and determine its plan type.
 *
 * This flow provides a secure, server-side mechanism to check a license key
 * against a local file and identify it as a 'pro' or 'standard' plan.
 */

import { ai } from '@/ai/genkit';
import { 
    ValidateLicenseKeyInputSchema,
    type ValidateLicenseKeyInput,
    ValidateLicenseKeyOutputSchema,
    type ValidateLicenseKeyOutput
} from '@/ai/types';
import fs from 'fs';
import path from 'path';

export async function validateLicenseKey(input: ValidateLicenseKeyInput): Promise<ValidateLicenseKeyOutput> {
  return validateLicenseKeyFlow(input);
}

const validateLicenseKeyFlow = ai.defineFlow(
  {
    name: 'validateLicenseKeyFlow',
    inputSchema: ValidateLicenseKeyInputSchema,
    outputSchema: ValidateLicenseKeyOutputSchema,
  },
  async ({ licenseKey }): Promise<ValidateLicenseKeyOutput> => {
    try {
      if (!licenseKey) {
        return { success: false, error: "License Key cannot be empty." };
      }

      // Step 1: Verify the key exists in the master list file.
      const keysFilePath = path.join(process.cwd(), 'scripts', 'keys-to-upload.txt');
      const fileContent = fs.readFileSync(keysFilePath, 'utf-8');
      const validKeys = fileContent.split(/\r?\n/).map(k => k.trim()).filter(k => k.length > 0);
      
      if (validKeys.includes(licenseKey)) {
          // Step 2: Determine the plan type based on the key content.
          const planId = licenseKey.includes('PRO') ? 'pro' : 'standard';
          
          return { success: true, planId };
      } else {
          // If key is not found, return an error.
          return { success: false, error: "Invalid license key." };
      }

    } catch (error: any) {
      console.error('Error in validateLicenseKeyFlow:', error);
      // This will catch errors like the file not being found.
      return {
        success: false,
        error: "An internal error occurred while validating the key. Please contact support.",
      };
    }
  }
);
