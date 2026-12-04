import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  role: 'user' | 'admin';
  mfaEnabled: boolean;
  mfaMethod: string;
  hasPassword: boolean;
  lastLoginAt: string | null;
  loginCount: number;
  createdAt: string;
}

interface AuthResult {
  ok: boolean;
  requiresMfa?: boolean;
  error?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  dbUser: DbUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  mfaRequired: boolean;
  pendingMfaEmail: string | null;
  authError: string | null;
  signIn: () => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  signInWithPassword: (email: string, password: string) => Promise<AuthResult>;
  registerWithPassword: (email: string, displayName: string, password: string) => Promise<AuthResult>;
  claimAdminPassword: (email: string, password: string) => Promise<AuthResult>;
  verifyMfaCode: (code: string) => Promise<AuthResult>;
  cancelMfaChallenge: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfileState: () => Promise<void>;
  applyAuthUpdate: (update: { user?: DbUser; token?: string; mfaAssertionToken?: string }) => void;
  trackActivity: (eventType: 'page_view' | 'export' | 'search', section: string, detail: string) => void;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [dbUser, setDbUser] = useState<DbUser | null>(null);
  // Session & MFA tokens stay strictly in React memory (never persisted to browser storage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [mfaAssertionToken, setMfaAssertionToken] = useState<string | null>(null);
  const [pendingMfaEmail, setPendingMfaEmail] = useState<string | null>(null);
  const [firebaseMfaRequired, setFirebaseMfaRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncFirebaseUser = useCallback(
    async (user: User | null, assertionOverride?: string | null) => {
      if (!user) {
        if (!sessionToken) {
          setDbUser(null);
          setFirebaseMfaRequired(false);
        }
        return;
      }
      try {
        const token = await user.getIdToken();
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
        };
        const assertion = assertionOverride ?? mfaAssertionToken;
        if (assertion) {
          headers['X-MFA-Assertion'] = assertion;
        }
        const res = await fetch('/api/me', { headers, credentials: 'same-origin' });
        if (res.ok) {
          const data = await res.json();
          setDbUser(data.user ?? null);
          setFirebaseMfaRequired(Boolean(data.mfaRequired));
          if (data.mfaRequired && data.user?.email) {
            setPendingMfaEmail(data.user.email);
          } else {
            setPendingMfaEmail(null);
          }
        }
      } catch {
        setDbUser(null);
      }
    },
    [sessionToken, mfaAssertionToken]
  );

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await syncFirebaseUser(user);
      } else if (!sessionToken) {
        try {
          const res = await fetch('/api/me', { credentials: 'same-origin' });
          if (active && res.ok) {
            const data = await res.json();
            if (data.authenticated && data.user) {
              setDbUser(data.user);
              setFirebaseMfaRequired(Boolean(data.mfaRequired));
              setPendingMfaEmail(data.mfaRequired && data.user?.email ? data.user.email : null);
            } else {
              setDbUser(null);
              setFirebaseMfaRequired(false);
            }
          } else if (active) {
            setDbUser(null);
            setFirebaseMfaRequired(false);
          }
        } catch {
          if (active) {
            setDbUser(null);
            setFirebaseMfaRequired(false);
          }
        }
      }
      if (active) setLoading(false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [syncFirebaseUser, sessionToken]);

  const signInWithGoogle = useCallback(async (): Promise<AuthResult> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      setSessionToken(null);
      setMfaChallengeToken(null);
      const token = await cred.user.getIdToken();
      const res = await fetch('/api/auth/firebase-session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Unable to verify Google sign-in.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      setDbUser(data.user ?? null);
      setFirebaseMfaRequired(Boolean(data.mfaRequired));
      if (data.mfaRequired && data.user?.email) {
        setPendingMfaEmail(data.user.email);
        return { ok: true, requiresMfa: true };
      }
      return { ok: true, requiresMfa: false };
    } catch (err: any) {
      const msg = err?.message || 'Google sign-in cancelled or failed.';
      setAuthError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Invalid email or password.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      if (data.requiresMfa) {
        setMfaChallengeToken(data.mfaChallengeToken);
        setPendingMfaEmail(data.email || email);
        setDbUser(null);
        setSessionToken(null);
        return { ok: true, requiresMfa: true };
      }

      setSessionToken(data.token);
      setDbUser(data.user);
      setMfaChallengeToken(null);
      setPendingMfaEmail(null);
      setFirebaseMfaRequired(false);
      return { ok: true, requiresMfa: false };
    } catch (err: any) {
      const msg = err?.message || 'Unable to sign in.';
      setAuthError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  const registerWithPassword = useCallback(
    async (email: string, displayName: string, password: string): Promise<AuthResult> => {
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, displayName, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          const msg = data.error || 'Registration failed.';
          setAuthError(msg);
          return { ok: false, error: msg };
        }
        setSessionToken(data.token);
        setDbUser(data.user);
        setMfaChallengeToken(null);
        setPendingMfaEmail(null);
        setFirebaseMfaRequired(false);
        return { ok: true, requiresMfa: false };
      } catch (err: any) {
        const msg = err?.message || 'Registration failed.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    []
  );

  const claimAdminPassword = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/admin-setup', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Administrator setup failed.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      if (data.requiresMfa) {
        setMfaChallengeToken(data.mfaChallengeToken);
        setPendingMfaEmail(data.email || email);
        return { ok: true, requiresMfa: true };
      }
      setSessionToken(data.token);
      setDbUser(data.user);
      setMfaChallengeToken(null);
      setPendingMfaEmail(null);
      setFirebaseMfaRequired(false);
      return { ok: true, requiresMfa: false };
    } catch (err: any) {
      const msg = err?.message || 'Administrator setup failed.';
      setAuthError(msg);
      return { ok: false, error: msg };
    }
  }, []);

  const verifyMfaCode = useCallback(
    async (code: string): Promise<AuthResult> => {
      setAuthError(null);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        let body: Record<string, unknown> = { code };

        if (mfaChallengeToken) {
          body.mfaChallengeToken = mfaChallengeToken;
        } else if (firebaseUser) {
          const idToken = await firebaseUser.getIdToken();
          headers.Authorization = `Bearer ${idToken}`;
        }

        const res = await fetch('/api/auth/mfa/verify', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) {
          const msg = data.error || 'Multi-factor verification failed.';
          setAuthError(msg);
          return { ok: false, error: msg };
        }

        if (data.token) {
          setSessionToken(data.token);
        }
        if (data.mfaAssertionToken) {
          setMfaAssertionToken(data.mfaAssertionToken);
        }
        setDbUser(data.user ?? null);
        setMfaChallengeToken(null);
        setPendingMfaEmail(null);
        setFirebaseMfaRequired(false);
        return { ok: true, requiresMfa: false };
      } catch (err: any) {
        const msg = err?.message || 'Verification failed.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    [mfaChallengeToken, firebaseUser]
  );

  const signOut = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } catch {
      // Ignore network errors when clearing cookie
    }
    setSessionToken(null);
    setMfaChallengeToken(null);
    setMfaAssertionToken(null);
    setPendingMfaEmail(null);
    setFirebaseMfaRequired(false);
    setDbUser(null);
    setAuthError(null);
    try {
      await fbSignOut(auth);
    } catch {
      // Ignore if not signed into Firebase
    }
  }, []);

  const cancelMfaChallenge = useCallback(async () => {
    await signOut();
  }, [signOut]);

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (sessionToken) {
        headers.set('Authorization', `Bearer ${sessionToken}`);
      } else if (firebaseUser) {
        const token = await firebaseUser.getIdToken();
        headers.set('Authorization', `Bearer ${token}`);
        if (mfaAssertionToken) {
          headers.set('X-MFA-Assertion', mfaAssertionToken);
        }
      }
      if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, { credentials: 'same-origin', ...init, headers });
    },
    [sessionToken, firebaseUser, mfaAssertionToken]
  );

  const refreshProfileState = useCallback(async () => {
    try {
      const res = await authFetch('/api/me');
      if (res.ok) {
        const data = await res.json();
        setDbUser(data.user ?? null);
        setFirebaseMfaRequired(Boolean(data.mfaRequired));
      }
    } catch {
      // Ignore refresh failure
    }
  }, [authFetch]);

  const applyAuthUpdate = useCallback(
    (update: { user?: DbUser; token?: string; mfaAssertionToken?: string }) => {
      if (update.user) setDbUser(update.user);
      if (update.token) setSessionToken(update.token);
      if (update.mfaAssertionToken) setMfaAssertionToken(update.mfaAssertionToken);
    },
    []
  );

  const trackActivity = useCallback(
    (eventType: 'page_view' | 'export' | 'search', section: string, detail: string) => {
      if (!sessionToken && !firebaseUser && !dbUser) return;
      if (firebaseMfaRequired || mfaChallengeToken) return;
      authFetch('/api/profile/activity', {
        method: 'POST',
        body: JSON.stringify({ eventType, section, detail }),
      }).catch(() => {
        // Non-blocking telemetry
      });
    },
    [sessionToken, firebaseUser, dbUser, firebaseMfaRequired, mfaChallengeToken, authFetch]
  );

  const mfaRequired = Boolean(mfaChallengeToken || firebaseMfaRequired);
  const isAuthenticated = Boolean(dbUser && !mfaRequired);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        loading,
        isAuthenticated,
        isAdmin: Boolean(isAuthenticated && dbUser?.role === 'admin'),
        mfaRequired,
        pendingMfaEmail,
        authError,
        signIn: signInWithGoogle,
        signInWithGoogle,
        signInWithPassword,
        registerWithPassword,
        claimAdminPassword,
        verifyMfaCode,
        cancelMfaChallenge,
        signOut,
        refreshProfileState,
        applyAuthUpdate,
        trackActivity,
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
