import React, { createContext, useContext, useEffect, useState } from 'react';

const AuthContext = createContext(null);
const backend = (process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000').replace(/\/$/, '');

export async function getAuthToken() {
  const { auth } = await import('../utils/firebase');
  return auth.currentUser?.getIdToken() ?? null;
}

async function logout() {
  const { auth } = await import('../utils/firebase');
  await auth.signOut();
}

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null });

  useEffect(() => {
    let disposed = false;
    let unsubscribe;
    let request;
    localStorage.removeItem('session_token');
    import('../utils/firebase').then(({ auth }) => {
      if (disposed) return;
      unsubscribe = auth.onAuthStateChanged(async account => {
        request?.abort();
        if (!account) {
          setState({ loading: false, user: null });
          return;
        }
        setState({ loading: true, user: null });
        const controller = new AbortController();
        request = controller;
        const { signal } = controller;
        const timer = setTimeout(() => controller.abort('timeout'), 12000);
        try {
          const token = await account.getIdToken();
          const response = await fetch(backend + '/api/auth/sync', {
            method: 'POST', headers: { Authorization: 'Bearer ' + token }, signal,
          });
          if (!response.ok) throw new Error();
          const { user } = await response.json();
          if (!user?.id || user.id !== account.uid) throw new Error();
          if (!signal.aborted) setState({ loading: false, user: { ...user, picture: user.photo_url } });
        } catch {
          if (!disposed && (!signal.aborted || signal.reason === 'timeout') && auth.currentUser === account) {
            setState({ loading: false, user: null, error: 'Could not connect to your account. Check your connection and retry.' });
          }
        } finally {
          clearTimeout(timer);
        }
      });
    }).catch(() => {
      if (!disposed) setState({ loading: false, user: null, error: 'Sign-in could not load. Refresh to retry.' });
    });
    return () => {
      disposed = true;
      unsubscribe?.();
      request?.abort();
    };
  }, []);

  return <AuthContext.Provider value={{ ...state, logout, getAuthToken }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
