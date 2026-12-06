import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { fetchMe, loginRequest, logoutRequest } from '@/features/auth/api/auth.api';
import { clearStoredToken, setStoredToken } from '@/shared/api/token-storage';
import type { AuthUser, Permission } from '@/shared/types/auth.types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  hasPermission: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchMe()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);


// processing sign in request
  const signIn = useCallback(async (username: string, password: string) => {
    const res = await loginRequest(username, password);
    if (res.token) {
      await setStoredToken(res.token);
    }
    setUser(res.user);
  }, []);

//end


// processing sign out request
  const signOut = useCallback(async () => {
    await logoutRequest().catch(() => {});
    await clearStoredToken();
    setUser(null);
  }, []);
  
  //end 

  const hasPermission = useCallback(
    (permission: Permission) => Boolean(user?.permissions.includes(permission)),
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signOut, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
