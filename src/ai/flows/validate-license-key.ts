
'use server';
/**
 * @fileOverview A Genkit flow to validate and claim a license key.
 *
 * This flow provides a secure, server-side mechanism to check a license key
 * against a local file and then the Firestore database, assigning it to a user
 * in an atomic transaction.
 */

import { ai } from '@/ai/genkit';
import { 
    ValidateLicenseKeyInputSchema,
    type ValidateLicenseKeyInput,
    ValidateLicenseKeyOutputSchema,
    type ValidateLicenseKeyOutput
} from '@/ai/types';
import { runTransaction, doc, serverTimestamp, setDoc, getDoc } from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';
import { app } from '@/lib/firebase';
import fs from 'fs';
import path from 'path';

const db = getFirestore(app);

// This function now lives directly in the server-side flow
const validateAndClaimLicenseKeyWithFileCheck = async (userId: string, key: string): Promise<ValidateLicenseKeyOutput> => {
    // Step 1: Verify the key exists in the master list file.
    const keysFilePath = path.join(process.cwd(), 'scripts', 'keys-to-upload.txt');
    let validKeys: string[] = [];
    try {
        const fileContent = fs.readFileSync(keysFilePath, 'utf-8');
        validKeys = fileContent.split(/\r?\n/).map(k => k.trim()).filter(k => !k.startsWith('#') && k.length > 0);
    } catch (error) {
        console.error("Could not read license key file:", error);
        return { success: false, error: "Internal Server Error: Could not process license keys." };
    }

    if (!validKeys.includes(key)) {
        return { success: false, error: "This license key is invalid or does not exist." };
    }

    // Step 2: Use a transaction to check if the key has been claimed and then claim it.
    const claimedKeyRef = doc(db, 'claimedKeys', key);
    const userRef = doc(db, 'users', userId);

    try {
        await runTransaction(db, async (transaction) => {
            const claimedDoc = await transaction.get(claimedKeyRef);

            // If the key is already in the 'claimedKeys' collection, it's already used.
            if (claimedDoc.exists()) {
                const claimedData = claimedDoc.data();
                if (claimedData.claimedBy === userId) {
                    throw new Error("You have already claimed this license key.");
                } else {
                    throw new Error("This license key has already been claimed by another user.");
                }
            }
            
            // If the key is valid (from file) and not claimed, claim it now.
            transaction.set(claimedKeyRef, {
                claimedBy: userId,
                claimedAt: serverTimestamp(),
            });

            // Update the user's profile to grant paid access
            transaction.set(userRef, {
                isPaid: true,
                licenseKey: key,
                updatedAt: serverTimestamp()
            }, { merge: true });
        });
        return { success: true };
    } catch (error: any) {
        console.error("License claim transaction failed: ", error);
        return { success: false, error: error.message };
    }
};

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
      
      // Call the function that now contains the file-checking logic
      const result = await validateAndClaimLicenseKeyWithFileCheck(userId, licenseKey);
      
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
