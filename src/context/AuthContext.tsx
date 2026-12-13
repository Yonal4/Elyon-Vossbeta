import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { services } from '@/services';
import type { Customer, LoginRequest, RegisterRequest } from '@/types/models';

interface AuthCtx {
  user: Customer | null;
  ready: boolean;
  isAdmin: boolean;
  login: (r: LoginRequest) => Promise<Customer>;
  register: (r: RegisterRequest) => Promise<Customer>;
  logout: () => Promise<void>;
  setUser: (u: Customer) => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Customer | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    services.auth.getSession().then((s) => { setUser(s?.user ?? null); setReady(true); }).catch(() => setReady(true));
  }, []);

  const login = useCallback(async (r: LoginRequest) => { const s = await services.auth.login(r); setUser(s.user); return s.user; }, []);
  const register = useCallback(async (r: RegisterRequest) => { const s = await services.auth.register(r); setUser(s.user); return s.user; }, []);
  const logout = useCallback(async () => { await services.auth.logout(); setUser(null); }, []);

  const value = useMemo(() => ({ user, ready, isAdmin: user?.role === 'admin', login, register, logout, setUser }), [user, ready, login, register, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}
