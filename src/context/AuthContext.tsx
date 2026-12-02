import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
}

interface AuthContextValue {
  firebaseUser: User | null;
  dbUser: DbUser | null;
  loading: boolean;
  isAdmin: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncMe = useCallback(async (user: User | null) => {
    if (!user) {
      setDbUser(null);
      return;
    }
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDbUser(data.user ?? null);
      }
    } catch {
      setDbUser(null);
    }
  }, []);

  const isDev = import.meta.env.DEV;
  const isDevAdmin = typeof window !== 'undefined' && (
    new URLSearchParams(window.location.search).get('dev_admin') === 'true' ||
    localStorage.getItem('cedi_dev_admin') === 'true'
  );

  useEffect(() => {
    if (isDev && isDevAdmin) {
      setFirebaseUser({
        uid: 'NeGkQDE7y6PtrsfKqjUdbmmrA6s2',
        email: 'annordanso6919@gmail.com',
        displayName: 'Richmond Annor-Danso',
        getIdToken: async () => 'dev-admin-token',
      } as any);
      setDbUser({
        id: 1,
        uid: 'NeGkQDE7y6PtrsfKqjUdbmmrA6s2',
        email: 'annordanso6919@gmail.com',
        displayName: 'Richmond Annor-Danso',
        role: 'admin',
      });
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await syncMe(user);
      setLoading(false);
    });
    return () => unsub();
  }, [syncMe, isDev, isDevAdmin]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      await syncMe(cred.user);
    } catch (err: any) {
      setAuthError(err?.message || 'Sign-in cancelled or failed.');
    }
  }, [syncMe]);

  const signOut = useCallback(async () => {
    await fbSignOut(auth);
    setDbUser(null);
  }, []);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { ...init, headers });
    },
    [firebaseUser]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        loading,
        isAdmin: dbUser?.role === 'admin',
        authError,
        signIn,
        signOut,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
