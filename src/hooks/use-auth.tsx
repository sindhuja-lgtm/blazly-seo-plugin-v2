
'use client';

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { 
  onAuthStateChanged, 
  signOut, 
  User, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  GoogleAuthProvider, 
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  confirmPasswordReset as firebaseConfirmPasswordReset,
  updateProfile,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { getUserProfile, updateUserProfile } from '@/lib/firebase/firestoreService';

interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

interface AuthContextType {
  currentUser: AuthUser | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<any>;
  signup: (email: string, pass: string) => Promise<any>;
  logout: () => Promise<void>;
  signInWithGoogle: () => Promise<any>;
  resendVerificationEmail: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (code: string, newPassword: string) => Promise<void>;
  updateUserDisplayName: (name: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const handleUser = useCallback(async (user: User | null) => {
    if (user) {
        let displayName = user.displayName;
        // Check Firestore for a display name if it's not on the auth object
        if (!displayName) {
          const profile = await getUserProfile(user.uid);
          displayName = profile?.name || null;
        }

        setCurrentUser({
          uid: user.uid,
          email: user.email,
          displayName: displayName,
          emailVerified: user.emailVerified,
        });
      } else {
        setCurrentUser(null);
      }
      setLoading(false);
  }, []);


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, handleUser);
    return () => unsubscribe();
  }, [handleUser]);
  
  // Periodically re-check verification status when a user is on the verify page
  useEffect(() => {
    if (currentUser && !currentUser.emailVerified) {
      const interval = setInterval(async () => {
        await auth.currentUser?.reload();
        if(auth.currentUser) {
            handleUser(auth.currentUser);
        }
      }, 5000); // Check every 5 seconds
      return () => clearInterval(interval);
    }
  }, [currentUser, handleUser]);
  
  const actionCodeSettings = {
    // URL to redirect back to. The domain (www.example.com) must be authorized
    // in the Firebase console.
    url: `${typeof window !== 'undefined' ? window.location.origin : ''}/dashboard`,
    // This must be true.
    handleCodeInApp: true,
  };


  const login = (email: string, pass: string) => {
    return signInWithEmailAndPassword(auth, email, pass);
  };
  
  const signup = async (email: string, pass: string) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
    const user = userCredential.user;

    // Set a default display name from the email and save to Firestore
    const defaultName = email.split('@')[0];
    await updateProfile(user, { displayName: defaultName });
    await updateUserProfile(user.uid, { name: defaultName });

    await sendEmailVerification(user, actionCodeSettings);
    return userCredential;
  };

  const logout = async () => {
    await signOut(auth);
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    const user = result.user;

    // Check if it's a new user
    const profile = await getUserProfile(user.uid);
    if (!profile) {
      // It's a new user, save their name to Firestore
      const displayName = user.displayName || user.email?.split('@')[0] || 'User';
      await updateUserProfile(user.uid, { name: displayName });
    }
    return result;
  };
  
  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser, actionCodeSettings);
    } else {
      throw new Error("You must be logged in to resend a verification email.");
    }
  };

  const sendPasswordReset = async (email: string) => {
    const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
    if (!authDomain) {
      throw new Error("Firebase auth domain is not configured.");
    }
    
    await sendPasswordResetEmail(auth, email);
  };

  const confirmPasswordReset = async (code: string, newPassword: string) => {
    await firebaseConfirmPasswordReset(auth, code, newPassword);
  };

  const updateUserDisplayName = async (name: string) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, { displayName: name });
      // Manually trigger a state update as onAuthStateChanged might not fire for profile updates
      handleUser(auth.currentUser);
    }
  };


  const value = {
    currentUser,
    loading,
    login,
    signup,
    logout,
    signInWithGoogle,
    resendVerificationEmail,
    sendPasswordReset,
    confirmPasswordReset,
    updateUserDisplayName,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
