/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, decodeToken, getToken, setToken } from './api';

const AuthContext = createContext(null);

function userFrom(token) {
  if (!token) return null;
  const p = decodeToken(token);
  if (!p || (p.exp && p.exp * 1000 < Date.now())) return null;
  return { id: p.user_id, email: p.email || '', role: p.role || 'member' };
}

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => {
    const t = getToken();
    if (t && !userFrom(t)) {
      setToken(null);
      return null;
    }
    return t;
  });
  const [expired, setExpired] = useState(false);
  const user = useMemo(() => userFrom(token), [token]);

  const logout = useCallback(() => {
    setToken(null);
    setTokenState(null);
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      setTokenState(null);
      setExpired(true);
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  // Tự đăng xuất đúng lúc token hết hạn
  useEffect(() => {
    if (!token) return undefined;
    const exp = decodeToken(token)?.exp;
    if (!exp) return undefined;
    const ms = exp * 1000 - Date.now();
    const id = setTimeout(() => window.dispatchEvent(new CustomEvent('auth:expired')), Math.max(ms, 0));
    return () => clearTimeout(id);
  }, [token]);

  const login = useCallback(async (email, password) => {
    const data = await api('/api/auth/token', { method: 'POST', form: { username: email.trim(), password }, auth: false });
    setToken(data.access_token);
    setTokenState(data.access_token);
    setExpired(false);
    return userFrom(data.access_token);
  }, []);

  const value = useMemo(
    () => ({ token, user, login, logout, expired, clearExpired: () => setExpired(false) }),
    [token, user, login, logout, expired],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
