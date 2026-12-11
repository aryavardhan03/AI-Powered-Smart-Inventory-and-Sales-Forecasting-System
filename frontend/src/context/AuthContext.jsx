import React, { createContext, useContext, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

function resolveRoleName(user) {
  const role = String(user?.role || '').trim().toLowerCase();
  const email = String(user?.email || '').trim().toLowerCase();
  if (role === 'admin' || email === 'admin@si.in') return 'Admin';
  if (role === 'manager' || email === 'manager@si.in') return 'Manager';
  if (role === 'staff' || email === 'staff@si.in') return 'Staff';
  return user?.full_name || 'User';
}

function getNavigationType() {
  try {
    const entries = window.performance?.getEntriesByType?.('navigation');
    if (entries && entries.length > 0) return entries[0].type;
    return 'navigate';
  } catch {
    return 'navigate';
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const navType = getNavigationType();

      // Clear session on fresh address-bar visit, dropdown link, or Ctrl+Shift+T.
      // Only preserve the session when the user manually reloads the tab (F5 / Ctrl+R).
      if (params.get('fresh') === '1' || navType !== 'reload') {
        sessionStorage.removeItem('si_token');
        sessionStorage.removeItem('si_user');
        if (params.get('fresh') === '1') {
          window.history.replaceState({}, '', window.location.pathname);
        }
        return null;
      }

      const saved = sessionStorage.getItem('si_user');
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      return { ...parsed, full_name: resolveRoleName(parsed) };
    } catch {
      return null;
    }
  });

  const login = async (email, password) => {
    const { data } = await api.post('/api/auth/login', { email, password });
    const resolvedUser = {
      ...data.user,
      full_name: resolveRoleName(data.user),
    };
    sessionStorage.setItem('si_token', data.access_token);
    sessionStorage.setItem('si_user', JSON.stringify(resolvedUser));
    setUser(resolvedUser);
    return resolvedUser;
  };

  const register = async (full_name, email, password, role = 'staff') => {
    const { data } = await api.post('/api/auth/register', { full_name, email, password, role });
    return data;
  };

  const logout = () => {
    sessionStorage.removeItem('si_token');
    sessionStorage.removeItem('si_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading: false, login, register, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);