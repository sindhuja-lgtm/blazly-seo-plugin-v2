// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBjqFs_kJbpYqo4H2ozS6wgmKgeBvjFonY",
  authDomain: "blazlyseo2.firebaseapp.com",
  projectId: "blazlyseo2",
  storageBucket: "blazlyseo2.appspot.com",
  messagingSenderId: "319465916619",
  appId: "1:319465916619:web:9e332eaf3eecf32a71b34e"
};


// Initialize Firebase for client-side and server-side
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);

export { app, auth };
