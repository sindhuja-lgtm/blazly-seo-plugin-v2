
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
  sendEmailVerification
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


  const value = {
    currentUser,
    loading,
    login,
    signup,
    logout,
    signInWithGoogle,
    resendVerificationEmail,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
