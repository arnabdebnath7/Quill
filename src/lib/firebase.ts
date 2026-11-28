import { getApp, getApps, initializeApp, FirebaseError } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { firebaseConfig } from "@/lib/firebase-config";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Firebase remembers the signed-in user in IndexedDB. We only need the ID
// token for one server exchange.
auth.useDeviceLanguage();

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export class SignInCancelled extends Error {
  constructor() {
    super("cancelled");
    this.name = "SignInCancelled";
  }
}

export function isFirebaseError(error: unknown): error is FirebaseError {
  return error instanceof FirebaseError || (
    typeof error === "object" &&
    error !== null &&
    typeof (error as { code?: unknown }).code === "string" &&
    String((error as { code: string }).code).startsWith("auth/")
  );
}

/** Starts Google sign-in in a popup and returns the Firebase ID token. */
export async function signInWithGoogle(): Promise<string> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return await result.user.getIdToken();
  } catch (error) {
    if (isFirebaseError(error) && (
      error.code === "auth/popup-closed-by-user" ||
      error.code === "auth/cancelled-popup-request"
    )) {
      throw new SignInCancelled();
    }
    throw error;
  }
}

/** Drops the Firebase-side session so the next visit to /login starts clean. */
export async function signOutFirebase() {
  try {
    await signOut(auth);
  } catch {
    // Ignore — the server session is already gone, and Firebase state is only a convenience.
  }
}
