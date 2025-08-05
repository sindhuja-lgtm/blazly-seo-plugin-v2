
// This script uploads license keys from a text file to your Firestore database.
//
// INSTRUCTIONS:
// 1. Ensure you are logged into the Firebase CLI. If not, run: `firebase login`
// 2. Select your project by running: `firebase use <your-project-id>`
//    (You can find your Project ID in your Firebase project settings).
// 3. Place your license keys (one per line) in the `keys-to-upload.txt` file in this same directory.
// 4. Run this script from your project's root directory using Node.js:
//    node scripts/upload-keys.mjs
//
// The script will then read each key and upload it to the 'licenseKeys' collection in Firestore.

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, writeBatch } from 'firebase/firestore';
import { readFileSync } from 'fs';
import { resolve } from 'path';

// IMPORTANT: Your Firebase project configuration.
// This must match the configuration in your app's environment variables.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function uploadKeys() {
  console.log('Starting license key upload...');

  try {
    // Read keys from the text file
    const keysFilePath = resolve(process.cwd(), 'scripts', 'keys-to-upload.txt');
    const keys = readFileSync(keysFilePath, 'utf-8').split('\n').filter(key => key.trim() !== '');

    if (keys.length === 0) {
      console.log('No keys found in keys-to-upload.txt. Exiting.');
      return;
    }

    console.log(`Found ${keys.length} keys to upload.`);

    // Firestore allows a maximum of 500 writes in a single batch.
    const batchSize = 500;
    for (let i = 0; i < keys.length; i += batchSize) {
      const batch = writeBatch(db);
      const batchKeys = keys.slice(i, i + batchSize);
      
      console.log(`Processing batch ${i / batchSize + 1}...`);

      batchKeys.forEach(key => {
        const trimmedKey = key.trim();
        if (trimmedKey) {
          const docRef = doc(db, 'licenseKeys', trimmedKey);
          batch.set(docRef, { status: 'available' });
        }
      });

      // Commit the batch
      await batch.commit();
      console.log(`Batch ${i / batchSize + 1} committed successfully.`);
    }

    console.log('\n✅ All license keys have been uploaded successfully!');
    console.log("You can now verify them in your Firebase Console under Firestore > licenseKeys.");
  
  } catch (error) {
    console.error('\n❌ An error occurred during the upload:');
    if (error.code === 'ENOENT') {
        console.error("Error: 'scripts/keys-to-upload.txt' not found. Please make sure the file exists and contains your keys.");
    } else {
        console.error(error.message);
    }
    console.error("\nPlease ensure your Firebase config is correct and you are authenticated with the Firebase CLI.");
  } finally {
    // Since this is a script, we might need to explicitly exit
    process.exit(0);
  }
}

uploadKeys();
