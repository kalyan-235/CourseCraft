import {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({children}) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const restoreSession = useCallback(() => {
    setLoading(true);
    setError('');
    if (!localStorage.getItem('token')) {
      setUser(null);
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(({data}) => setUser(data.user))
      .catch((requestError) => {
        if ([401, 403].includes(requestError.response?.status)) {
          localStorage.removeItem('token');
          setUser(null);
          return;
        }
        setError(requestError.response?.data?.message || 'Unable to connect to CourseCraft. Check the API server and retry.');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const value = useMemo(() => ({
    user,
    loading,
    error,
    retrySession: restoreSession,
    signIn(session) {
      localStorage.setItem('token', session.token);
      setUser(session.user);
      setError('');
    },
    signOut() {
      localStorage.removeItem('token');
      setUser(null);
    },
    updateUser(nextUser) {
      setUser(nextUser);
    }
  }), [user, loading, error, restoreSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
