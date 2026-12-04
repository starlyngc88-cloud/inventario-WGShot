import type { Session } from '@supabase/supabase-js';
import * as React from 'react';

import { isPlatformAdminEmail } from './access';
import { setActiveCompanyId } from './active-company';
import { supabase } from './supabase';
import { bootstrapSession, clearMyTempPassword, getMyTempPassword, setActiveCompany } from '@/services/api';
import type { CompanyRole, CompanySession } from '@/types';

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  company: CompanySession | null;
  companyId: string | null;
  role: CompanyRole | null;
  isPlatformAdmin: boolean;
  mustChangePassword: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  refreshCompany: () => Promise<CompanySession | null>;
  switchCompany: (companyId: string) => Promise<void>;
  clearMustChangePassword: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [company, setCompany] = React.useState<CompanySession | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [mustChangePassword, setMustChangePassword] = React.useState(false);

  const applyCompany = React.useCallback((info: CompanySession | null) => {
    setActiveCompanyId(info?.company_id ?? null);
    setCompany(info);
  }, []);

  const refreshCompany = React.useCallback(async () => {
    const info = await bootstrapSession();
    applyCompany(info);
    if (info) {
      const temp = await getMyTempPassword().catch(() => null);
      setMustChangePassword(!!temp);
    } else {
      setMustChangePassword(false);
    }
    return info;
  }, [applyCompany]);

  React.useEffect(() => {
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        setSession(data.session);
        if (data.session) {
          const info = await refreshCompany().catch(() => null);
          if (!info) await supabase.auth.signOut();
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) {
        refreshCompany()
          .then((info) => {
            if (!info) return supabase.auth.signOut();
          })
          .catch(() => undefined)
          .finally(() => setLoading(false));
      } else {
        applyCompany(null);
        setLoading(false);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [applyCompany, refreshCompany]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;

    const info = await refreshCompany().catch(() => null);
    if (!info) {
      await supabase.auth.signOut();
      throw new Error('Tu cuenta no está autorizada. Solicita acceso al administrador.');
    }
  };

  const signOut = async () => {
    applyCompany(null);
    setMustChangePassword(false);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'wgshot://auth-confirm',
    });
    if (error) throw error;
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
  };

  const switchCompany = async (companyId: string) => {
    await setActiveCompany(companyId);
    const info = await refreshCompany();
    if (!info) throw new Error('No se pudo cambiar de empresa');
  };

  const clearMustChangePassword = async () => {
    await clearMyTempPassword();
    setMustChangePassword(false);
  };

  const isPlatformAdmin =
    company?.is_platform_admin ?? isPlatformAdminEmail(session?.user?.email);

  const value = React.useMemo(
    () => ({
      session,
      loading,
      company,
      companyId: company?.company_id ?? null,
      role: company?.role ?? null,
      isPlatformAdmin,
      mustChangePassword,
      signIn,
      signOut,
      resetPassword,
      updatePassword,
      refreshCompany,
      switchCompany,
      clearMustChangePassword,
    }),
    [session, loading, company, isPlatformAdmin, mustChangePassword, refreshCompany],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
