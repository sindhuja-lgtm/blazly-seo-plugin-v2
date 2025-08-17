// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDvsDujUzKn-0GHqPdML-LKFmq0xABLZwE",
  authDomain: "tregno.firebaseapp.com",
  projectId: "tregno",
  storageBucket: "tregno.appspot.com",
  messagingSenderId: "383072803557",
  appId: "1:383072803557:web:7e337136699a772cc6920c"
};


// Initialize Firebase for client-side and server-side
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);

export { app, auth };
