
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
import { doc, getDoc, runTransaction, serverTimestamp, setDoc, query, collection, where, getDocs } from 'firebase/firestore';
import { getFirestore } from 'firebase/firestore';
import { app } from '@/lib/firebase';
import fs from 'fs';
import path from 'path';

const db = getFirestore(app);

// This function now lives directly in the server-side flow
const validateAndClaimLicenseKeyWithFileCheck = async (userId: string, key: string): Promise<ValidateLicenseKeyOutput> => {
    try {
        // Step 1: Verify the key exists in the master list file.
        const keysFilePath = path.join(process.cwd(), 'scripts', 'keys-to-upload.txt');
        const fileContent = fs.readFileSync(keysFilePath, 'utf-8');
        const validKeys = fileContent.split(/\r?\n/).map(k => k.trim()).filter(k => !k.startsWith('#') && k.length > 0);

        if (!validKeys.includes(key)) {
            return { success: false, error: "This license key is invalid or does not exist." };
        }

        // Step 2: Check if another user has already claimed this key.
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('licenseKey', '==', key));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
            // Check if it's the current user who has already claimed it.
            let alreadyClaimedByUser = false;
            querySnapshot.forEach(doc => {
                if (doc.id === userId) {
                    alreadyClaimedByUser = true;
                }
            });
            if (alreadyClaimedByUser) {
                 return { success: false, error: "You have already activated this license key." };
            }
            return { success: false, error: "This license key has already been claimed by another user." };
        }


        // Step 3: Update the user's profile with the license key
        const userRef = doc(db, 'users', userId);
        await setDoc(userRef, {
            isPaid: true,
            licenseKey: key,
            updatedAt: serverTimestamp()
        }, { merge: true });

        return { success: true };

    } catch (error: any) {
        console.error("License claim process failed: ", error);
        return { success: false, error: error.message || "An unknown error occurred during license validation." };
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
