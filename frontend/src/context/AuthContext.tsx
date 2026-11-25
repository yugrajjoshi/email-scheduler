import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loginWithGoogle: (credential: string) => Promise<void>;
  loginWithPassword: (email: string, password: string) => Promise<void>;
  registerWithPassword: (name: string, email: string, password: string) => Promise<void>;
  loginAsGuest: (email?: string, name?: string) => void;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('auth_token'));
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('auth_token');
      const storedUser = localStorage.getItem('auth_user');

      if (storedToken && storedUser) {
        setToken(storedToken);
        try {
          const parsedUser: User = JSON.parse(storedUser);
          setUser(parsedUser);

          // Verify with backend if real token
          if (!storedToken.startsWith('guest-token-')) {
            const me = await api.getMe();
            if (me) {
              const updatedUser: User = {
                ...parsedUser,
                ...me,
                picture: me.picture || parsedUser.picture,
                name: me.name || parsedUser.name,
              };
              setUser(updatedUser);
              localStorage.setItem('auth_user', JSON.stringify(updatedUser));
            }
          }
        } catch (err) {
          console.warn('Session refresh or guest mode fallback:', err);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const loginWithGoogle = async (credential: string) => {
    const res = await api.googleLogin(credential);
    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('auth_token', res.token);
    localStorage.setItem('auth_user', JSON.stringify(res.user));
  };

  const loginWithPassword = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('auth_token', res.token);
    localStorage.setItem('auth_user', JSON.stringify(res.user));
  };

  const registerWithPassword = async (name: string, email: string, password: string) => {
    const res = await api.register(name, email, password);
    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('auth_token', res.token);
    localStorage.setItem('auth_user', JSON.stringify(res.user));
  };

  const loginAsGuest = async (email = 'test.user@reachinbox.ai', name = 'ReachInbox Demo User') => {
    try {
      const res = await api.demoLogin(email, name);
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('auth_token', res.token);
      localStorage.setItem('auth_user', JSON.stringify(res.user));
    } catch {
      const guestUser: User = {
        id: 'guest-' + Date.now(),
        email,
        name,
        picture: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`,
      };
      const guestToken = 'guest-token-' + Date.now();
      setToken(guestToken);
      setUser(guestUser);
      localStorage.setItem('auth_token', guestToken);
      localStorage.setItem('auth_user', JSON.stringify(guestUser));
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        loginWithGoogle,
        loginWithPassword,
        registerWithPassword,
        loginAsGuest,
        logout,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
