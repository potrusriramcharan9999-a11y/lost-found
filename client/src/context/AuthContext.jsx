import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authConfig, setAuthConfig] = useState({ googleEnabled: false, googleClientId: '' });

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      return res.user;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    Promise.all([
      api.getAuthConfig().then(setAuthConfig).catch(() => {}),
      refreshUser(),
    ]).finally(() => setLoading(false));
  }, [refreshUser]);

  async function login(email, password) {
    const res = await api.login({ email, password });
    setUser(res.user);
    return res.user;
  }

  async function register(name, email, password) {
    const res = await api.register({ name, email, password });
    setUser(res.user);
    return res.user;
  }

  async function loginWithGoogle(credential) {
    const res = await api.loginWithGoogle(credential);
    setUser(res.user);
    return res.user;
  }

  async function logout() {
    await api.logout();
    setUser(null);
  }

  async function updateProfile(payload) {
    const res = await api.updateProfile(payload);
    setUser(res.user);
    return res.user;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authConfig,
        login,
        register,
        loginWithGoogle,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
