import type { Session } from '@supabase/supabase-js';
import * as React from 'react';

import { isAdminEmail } from './access';
import { supabase } from './supabase';

interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;

    const userEmail = data.user?.email;
    if (!isAdminEmail(userEmail)) {
      const { data: invite, error: inviteError } = await supabase
        .from('invited_users')
        .select('id, status')
        .eq('email', userEmail)
        .maybeSingle();
      if (inviteError) throw inviteError;
      if (!invite) {
        await supabase.auth.signOut();
        throw new Error('Tu cuenta no está autorizada. Solicita una invitación al administrador.');
      }
      if (invite.status === 'pending') {
        await supabase
          .from('invited_users')
          .update({ status: 'accepted', accepted_at: new Date().toISOString() })
          .eq('id', invite.id);
      }
    }
  };

  const signOut = async () => {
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

  const value = React.useMemo(
    () => ({ session, loading, signIn, signOut, resetPassword, updatePassword }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
