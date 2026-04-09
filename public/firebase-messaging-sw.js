
// This file needs to be in the public directory
import { initializeApp } from 'firebase/app';
import { getMessaging } from 'firebase/messaging';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDvsDujUzKn-0GHqPdML-LKFmq0xABLZwE",
  authDomain: "tregno.firebaseapp.com",
  projectId: "tregno",
  storageBucket: "tregno.appspot.com",
  messagingSenderId: "383072803557",
  appId: "1:383072803557:web:7e337136699a772cc6920c"
};

const app = initializeApp(firebaseConfig);
const messaging = getMessaging(app);

// This service worker is intentionally left somewhat empty. 
// Firebase's SDK handles the magic of displaying notifications
// when the app is in the background.
