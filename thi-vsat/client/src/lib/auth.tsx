import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@shared/types.ts';
import { get, post } from './api.ts';

interface AuthCtx {
    user: User | null;
    loading: boolean;
    registrationOpen: boolean;
    login: (username: string, password: string) => Promise<User>;
    register: (username: string, password: string, displayName: string) => Promise<User>;
    logout: () => Promise<void>;
    refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [registrationOpen, setRegistrationOpen] = useState(true);

    const refresh = useCallback(async () => {
        try {
            const [me, cfg] = await Promise.all([get<{ user: User | null }>('/api/auth/me'), get<{ registrationOpen: boolean }>('/api/config')]);
            setUser(me.user);
            setRegistrationOpen(cfg.registrationOpen);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    const login = useCallback(async (username: string, password: string) => {
        const r = await post<{ user: User }>('/api/auth/login', { username, password });
        setUser(r.user);
        return r.user;
    }, []);
    const register = useCallback(async (username: string, password: string, displayName: string) => {
        const r = await post<{ user: User }>('/api/auth/register', { username, password, displayName });
        setUser(r.user);
        return r.user;
    }, []);
    const logout = useCallback(async () => {
        try {
            await post('/api/auth/logout');
        } finally {
            setUser(null);
        }
    }, []);

    return <Ctx.Provider value={{ user, loading, registrationOpen, login, register, logout, refresh }}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
    const c = useContext(Ctx);
    if (!c) throw new Error('useAuth ngoài AuthProvider');
    return c;
}
