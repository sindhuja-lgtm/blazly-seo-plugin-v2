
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
} from 'firebase/auth';
import { auth } from '@/lib/firebase';

interface AuthUser {
  uid: string;
  email: string | null;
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

  const handleUser = useCallback((user: User | null) => {
    if (user) {
        setCurrentUser({
          uid: user.uid,
          email: user.email,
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
    url: `${typeof window !== 'undefined' ? window.location.origin : ''}/login`,
    // This must be true.
    handleCodeInApp: true,
  };


  const login = (email: string, pass: string) => {
    return signInWithEmailAndPassword(auth, email, pass);
  };
  
  const signup = async (email: string, pass: string) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
    await sendEmailVerification(userCredential.user, actionCodeSettings);
    return userCredential;
  };

  const logout = async () => {
    await signOut(auth);
  };

  const signInWithGoogle = () => {
    const provider = new GoogleAuthProvider();
    return signInWithPopup(auth, provider);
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
    // Use the Firebase authDomain to construct the continue URL.
    // This domain is guaranteed to be whitelisted in your Firebase project.
    const continueUrl = `https://${authDomain}/__/auth/action`;
    
    await sendPasswordResetEmail(auth, email, {
      url: continueUrl,
      handleCodeInApp: true,
    });
  };

  const confirmPasswordReset = async (code: string, newPassword: string) => {
    await firebaseConfirmPasswordReset(auth, code, newPassword);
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
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
