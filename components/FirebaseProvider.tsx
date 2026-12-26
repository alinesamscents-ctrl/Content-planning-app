'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, logOut, signInWithGoogle } from '@/lib/firebase';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  authError: string | null;
  authErrorCode: string | null;
  unauthorizedHost: string | null;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    setAuthErrorCode(null);
    setUnauthorizedHost(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      const rawMessage = (error as { message?: string })?.message ?? '';
      console.error('Firebase Google Sign-In error:', code, rawMessage);
      setAuthErrorCode(code || null);

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
        setAuthErrorCode(null);
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setUnauthorizedHost(host || null);
        setAuthError(
          host
            ? `This domain (${host}) is not authorized in Firebase Authentication yet.`
            : 'This app domain is not authorized in Firebase Authentication yet.'
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('Google Sign-In is not enabled for this Firebase project yet.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while connecting to Google Sign-In. Check your connection and try again.');
      } else {
        setAuthError(
          code
            ? `Google Sign-In failed (${code}). Please try again.`
            : 'Could not complete Google sign-in. Please try again.'
        );
      }
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    setUnauthorizedHost(null);
    await logOut();
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        authError,
        authErrorCode,
        unauthorizedHost,
        signIn,
        signOutUser,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebaseAuth() {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error('useFirebaseAuth must be used inside FirebaseProvider');
  return ctx;
}
