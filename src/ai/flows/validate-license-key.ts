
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

      // Step 2: Check if the key has already been claimed by any user.
      const usersCollectionRef = collection(db, 'users');
      const q = query(usersCollectionRef, where("licenseKey", "==", licenseKey), where("isPaid", "==", true));
      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        return { success: false, error: "This license key has already been claimed by another user." };
      }
      
      // Step 3: Key is valid and unclaimed, so update the current user's profile.
      const userRef = doc(db, 'users', userId);
      await setDoc(userRef, {
        isPaid: true,
        licenseKey: licenseKey,
        updatedAt: serverTimestamp()
      }, { merge: true });

      return { success: true };

    } catch (error: any) {
      console.error('Error in validateLicenseKeyFlow:', error);
      return {
        success: false,
        error: error.message || "An error occurred while activating the key. Please check your Firestore rules.",
      };
    }
  }
);
