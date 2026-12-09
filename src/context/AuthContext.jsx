import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getAuthToken, setAuthToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(Boolean(getAuthToken()));
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    if (!getAuthToken()) {
      return;
    }
    let active = true;
    api('/auth/me')
      .then((result) => active && setUser(result.user))
      .catch((error) => {
        if (!active) return;
        if (error.status === 401 || error.status === 404) {
          setAuthToken(null);
        } else {
          setSessionError(error.message);
        }
      })
      .finally(() => active && setCheckingSession(false));
    return () => { active = false; };
  }, []);

  const authenticate = useCallback(async (mode, values) => {
    setLoading(true);
    setSessionError('');
    try {
      const result = await api(`/auth/${mode}`, { method: 'POST', body: values });
      setAuthToken(result.token);
      setUser(result.user);
      return result.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setSessionError('');
  }, []);

  const value = useMemo(
    () => ({ user, loading, checkingSession, sessionError, authenticate, logout }),
    [user, loading, checkingSession, sessionError, authenticate, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return context;
}
