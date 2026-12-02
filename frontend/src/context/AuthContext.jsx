import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services';
import { tokenStore } from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const toast = useToast();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get())); // true while restoring a saved session

  // Restore session on page load / refresh
  useEffect(() => {
    if (!tokenStore.get()) return;
    authService
      .me()
      .then((d) => setUser(d.user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      toast.info('Your session has expired. Please log in again.');
    };
    window.addEventListener('unieats:session-expired', onExpired);
    return () => window.removeEventListener('unieats:session-expired', onExpired);
  }, [toast]);

  const login = useCallback(async (email, password) => {
    const d = await authService.login({ email, password });
    tokenStore.set(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (form) => {
    const d = await authService.register(form);
    tokenStore.set(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    try { await authService.logout(); } catch { /* token may already be invalid - still log out locally */ }
    tokenStore.clear();
    setUser(null);
  }, []);

  const refreshUser = useCallback((u) => setUser(u), []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser: refreshUser, isStudent: user?.role === 'student' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const homePathFor = (role) => (role === 'admin' ? '/admin' : role === 'staff' ? '/staff' : '/menu');
