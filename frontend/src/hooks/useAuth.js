import { useCallback, useState } from 'react';
import {
  clearAdminSession,
  getAdminToken,
  getAdminUser,
  setAdminSession,
} from '../services/api';

export function useAdminAuth() {
  const [token, setToken] = useState(() => getAdminToken());
  const [user, setUser] = useState(() => getAdminUser());

  const login = useCallback((newToken, newUser) => {
    setAdminSession(newToken, newUser);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    clearAdminSession();
    setToken(null);
    setUser(null);
  }, []);

  return {
    token,
    user,
    isAuthenticated: Boolean(token && user),
    login,
    logout,
  };
}
