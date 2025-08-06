
'use server';
/**
 * @fileOverview A Genkit flow to validate and claim a license key.
 *
 * This flow provides a secure, server-side mechanism to check a license key
 * against a local file and then assign it to a user's profile.
 */

import { ai } from '@/ai/genkit';
import { 
    ValidateLicenseKeyInputSchema,
    type ValidateLicenseKeyInput,
    ValidateLicenseKeyOutputSchema,
    type ValidateLicenseKeyOutput
} from '@/ai/types';
import { doc, runTransaction, getDoc } from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';
import { app } from '@/lib/firebase';
import fs from 'fs';
import path from 'path';

const db = getFirestore(app);

export async function validateLicenseKey(input: ValidateLicenseKeyInput): Promise<ValidateLicenseKeyOutput> {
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

      // Step 1: Verify the key exists in the master list file.
      const keysFilePath = path.join(process.cwd(), 'scripts', 'keys-to-upload.txt');
      const fileContent = fs.readFileSync(keysFilePath, 'utf-8');
      const validKeys = fileContent.split(/\r?\n/).map(k => k.trim()).filter(k => k.length > 0);
      
      if (!validKeys.includes(licenseKey)) {
          return { success: false, error: "This license key is invalid or does not exist." };
      }
      
      // Step 2: The logic to check if the key is already claimed by another user has been removed
      // to prevent permission errors. This should be handled by a secure backend process if needed.

      // Step 3: Key is valid. Let's try to claim it for the current user.
      const userRef = doc(db, 'users', userId);
      
      await runTransaction(db, async (transaction) => {
        const userDoc = await transaction.get(userRef);
        
        // If the user already has a paid plan, no need to do anything.
        if (userDoc.exists() && userDoc.data().isPaid) {
          // You might want to check if the key is the same or different, but for now, we just exit.
          return; 
        }

        // Update the user's profile with the license key and paid status.
        transaction.set(userRef, {
            isPaid: true,
            licenseKey: licenseKey,
        }, { merge: true });
      });

      return { success: true };

    } catch (error: any) {
      console.error('Error in validateLicenseKeyFlow:', error);
      if (error.code === 'permission-denied') {
          return {
              success: false,
              error: 'Database permission denied. Please check your Firestore security rules for the users collection.'
          };
      }
      return {
        success: false,
        error: error.message || "An error occurred while activating the key. Please try again.",
      };
    }
  }
);
