
'use server';
/**
 * @fileOverview A Genkit flow to validate and claim a license key.
 *
 * This flow provides a secure, server-side mechanism to check a license key
 * against a local file and then assign it to a user's profile, ensuring it's only used once.
 */

import { ai } from '@/ai/genkit';
import { 
    ValidateLicenseKeyInputSchema,
    type ValidateLicenseKeyInput,
    ValidateLicenseKeyOutputSchema,
    type ValidateLicenseKeyOutput
} from '@/ai/types';
import { doc, getDoc, runTransaction, serverTimestamp, setDoc, query, collection, where, getDocs } from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';
import { app } from '@/lib/firebase';
import fs from 'fs';
import path from 'path';

const db = getFirestore(app);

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

      // Step 1: Verify the key exists in the master list file.
      const keysFilePath = path.join(process.cwd(), 'scripts', 'keys-to-upload.txt');
      const fileContent = fs.readFileSync(keysFilePath, 'utf-8');
      const validKeys = fileContent.split(/\r?\n/).map(k => k.trim()).filter(k => k.length > 0);
      
      if (!validKeys.includes(licenseKey)) {
          return { success: false, error: "This license key is invalid or does not exist." };
      }

      // Step 2: Check if the key has already been claimed in a single, atomic transaction.
      const claimedKeyRef = doc(db, 'claimedKeys', licenseKey);
      const userRef = doc(db, 'users', userId);

      await runTransaction(db, async (transaction) => {
        const claimedKeyDoc = await transaction.get(claimedKeyRef);
        
        if (claimedKeyDoc.exists()) {
          throw new Error("This license key has already been claimed.");
        }
        
        // Key is valid and unclaimed, so claim it and update the user.
        transaction.set(claimedKeyRef, {
          userId: userId,
          claimedAt: serverTimestamp(),
        });
        
        transaction.set(userRef, {
          isPaid: true,
          licenseKey: licenseKey,
          updatedAt: serverTimestamp()
        }, { merge: true });
      });

      return { success: true };

    } catch (error: any) {
      console.error('Error in validateLicenseKeyFlow:', error);
      // The transaction will throw an error if the key is already claimed, which we catch here.
      if (error.message === "This license key has already been claimed.") {
          return { success: false, error: error.message };
      }
      return {
        success: false,
        error: "An error occurred while activating the key. It may have been claimed by another user.",
      };
    }
  }
);
