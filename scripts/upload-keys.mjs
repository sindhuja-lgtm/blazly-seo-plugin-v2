// This script is used to bulk-upload license keys to your Firestore database.
//
// TO USE THIS SCRIPT:
// 1. Make sure you have Node.js installed on your computer.
// 2. Open a terminal or command prompt in your project's root directory.
// 3. Run `npm install` to ensure all dependencies are installed.
// 4. Run `npm install -g firebase-tools` to get the Firebase CLI.
// 5. Run `firebase login` and log in to the Google account associated with your Firebase project.
// 6. Paste your license keys (one per line) into the `keys-to-upload.txt` file in this same `scripts` directory.
// 7. Run the script from your terminal using the command: `node scripts/upload-keys.mjs`

import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

// --- IMPORTANT: CONFIGURE YOUR PROJECT ID ---
// Replace this with your actual Firebase Project ID.
// You can find this in your Firebase project settings.
const FIREBASE_PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'your-project-id-here';

if (FIREBASE_PROJECT_ID === 'your-project-id-here') {
    console.error('\x1b[31m%s\x1b[0m', 'ERROR: Please set your FIREBASE_PROJECT_ID in the scripts/upload-keys.mjs file.');
    process.exit(1);
}

// Initialize Firebase Admin SDK
try {
    initializeApp({
        projectId: FIREBASE_PROJECT_ID,
    });
    console.log('Firebase Admin SDK initialized successfully.');
} catch (error) {
    console.error('Error initializing Firebase Admin SDK. Make sure you have run "firebase login".', error);
    process.exit(1);
}


const db = getFirestore();
const licenseKeysCollection = db.collection('licenseKeys');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const keysFilePath = path.join(__dirname, 'keys-to-upload.txt');

async function uploadKeys() {
    try {
        console.log(`Reading keys from: ${keysFilePath}`);
        const fileContent = readFileSync(keysFilePath, 'utf-8');
        const keys = fileContent.split(/\r?\n/).map(key => key.trim()).filter(Boolean);

        if (keys.length === 0) {
            console.log('No keys found in keys-to-upload.txt. Exiting.');
            return;
        }

        console.log(`Found ${keys.length} keys to upload.`);

        const batch = db.batch();
        let operations = 0;

        for (const key of keys) {
            const keyRef = licenseKeysCollection.doc(key);
            batch.set(keyRef, { status: 'available' });
            operations++;

            // Firestore allows a maximum of 500 operations per batch.
            if (operations >= 499) {
                console.log('Committing a batch of', operations, 'keys...');
                await batch.commit();
                batch = db.batch(); // Start a new batch
                operations = 0;
            }
        }

        // Commit any remaining operations in the last batch.
        if (operations > 0) {
            console.log('Committing the final batch of', operations, 'keys...');
            await batch.commit();
        }

        console.log('\x1b[32m%s\x1b[0m', `\nSuccessfully uploaded ${keys.length} license keys!`);
        console.log('You can now see them in your Firestore "licenseKeys" collection in the Firebase Console.');

    } catch (error) {
        if (error.code === 'ENOENT') {
            console.error('\x1b[31m%s\x1b[0m', `ERROR: The file 'keys-to-upload.txt' was not found in the 'scripts' directory.`);
            console.error('Please create the file and paste your license keys into it.');
        } else {
            console.error('\x1b[31m%s\x1b[0m', 'An error occurred during the upload process:');
            console.error(error);
        }
    }
}

uploadKeys();
