import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "test-api-key-1a3b5c7d9e1f3a5b7d9",
  authDomain: "cariodeme-default-rtdb.firebaseio.com",
  projectId: "cariodeme",
  storageBucket: "cariodeme.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:1a2b3c4d5e6f7a8b9c0d1e",
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
