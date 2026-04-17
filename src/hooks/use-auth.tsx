
'use client';

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import { 
  onAuthStateChanged, 
  signOut, 
  User, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendEmailVerification,
  sendPasswordResetEmail,
  confirmPasswordReset as firebaseConfirmPasswordReset,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  GoogleAuthProvider,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { getUserProfile, updateUserProfile, syncAppSumoLicense } from '@/lib/firebase/firestoreService';
import { serverTimestamp } from 'firebase/firestore';

interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}

interface AuthContextType {
  currentUser: AuthUser | null;
  rawUser: User | null; // Expose the raw Firebase user object
  loading: boolean;
  login: (email: string, pass: string) => Promise<any>;
  signup: (email: string, pass: string) => Promise<any>;
  logout: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (code: string, newPassword: string) => Promise<void>;
  updateUserDisplayName: (name: string) => Promise<void>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  signInWithGoogle: () => Promise<any>;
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
  const [rawUser, setRawUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const handleUser = useCallback(async (user: User | null) => {
    setRawUser(user);
    if (user) {
        let displayName = user.displayName;
        let isEmailVerified = user.emailVerified;

        const profile = await getUserProfile(user.uid);

        if (profile?.name) {
          displayName = profile.name;
        }

        if (profile?.isPaid) {
          isEmailVerified = true;
        }

        setCurrentUser({
          uid: user.uid,
          email: user.email,
          displayName: displayName,
          emailVerified: isEmailVerified,
        });
        setLoading(false);

        if (profile && !profile.isPaid) {
          syncAppSumoLicense(user.uid).then(async (synced) => {
            if (synced) {
              const updated = await getUserProfile(user.uid);
              setCurrentUser({
                uid: user.uid,
                email: user.email,
                displayName: updated?.name || displayName,
                emailVerified: true,
              });
            }
          }).catch(() => {});
        }
      } else {
        setCurrentUser(null);
        setLoading(false);
      }
  }, []);


  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, handleUser);
    return () => unsubscribe();
  }, [handleUser]);
  
  const login = (email: string, pass: string) => {
    return signInWithEmailAndPassword(auth, email, pass);
  };
  
  const signup = async (email: string, pass: string) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
    const user = userCredential.user;

    const defaultName = email.split('@')[0];
    await updateProfile(user, { displayName: defaultName });

    const trialStartDate = new Date();
    const trialEndDate = new Date();
    trialEndDate.setDate(trialStartDate.getDate() + 3);

    await updateUserProfile(user.uid, {
      name: defaultName,
      trialStatus: 'free_trial',
      trialStartDate: trialStartDate,
      trialEndDate: trialEndDate,
    });
    
    return userCredential;
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const userCredential = await signInWithPopup(auth, provider);
    const user = userCredential.user;

    // Check if user profile already exists, if not create one with trial
    const profile = await getUserProfile(user.uid);
    if (!profile) {
      const trialStartDate = new Date();
      const trialEndDate = new Date();
      trialEndDate.setDate(trialStartDate.getDate() + 3);

      await updateUserProfile(user.uid, {
        name: user.displayName || user.email?.split('@')[0] || '',
        trialStatus: 'free_trial',
        trialStartDate: trialStartDate,
        trialEndDate: trialEndDate,
      });
    }
    return userCredential;
  };

  const logout = async () => {
    await signOut(auth);
  };
  
  const resendVerificationEmail = async () => {
    // This function is kept for potential future use but is no longer called in the primary signup flow.
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    } else {
      throw new Error("You must be logged in to resend a verification email.");
    }
  };

  const sendPasswordReset = async (email: string) => {
    const actionCodeSettings = {
        url: 'https://app.blazlyseo.com/login',
        handleCodeInApp: false,
    };
    await sendPasswordResetEmail(auth, email, actionCodeSettings);
  };

  const confirmPasswordReset = async (code: string, newPassword: string) => {
    await firebaseConfirmPasswordReset(auth, code, newPassword);
  };

  const updateUserDisplayName = async (name: string) => {
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, { displayName: name });
      handleUser(auth.currentUser);
    }
  };

  const changeUserPassword = async (currentPassword: string, newPassword: string) => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error("User not properly authenticated.");
    }
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  };


  const value = {
    currentUser,
    rawUser,
    loading,
    login,
    signup,
    logout,
    resendVerificationEmail,
    sendPasswordReset,
    confirmPasswordReset,
    updateUserDisplayName,
    changeUserPassword,
    signInWithGoogle,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
