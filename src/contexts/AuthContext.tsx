import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase, isDemoMode, isSupabaseConfigured } from '@/lib/supabase';
import { DEMO_ACCOUNTS } from '@/lib/demoSeed';
import type { Profile } from '@/types';

const DEMO_SESSION_KEY = 'leadtrack_demo_session_user_id';

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  isDemoMode: boolean;
  isSupabaseConfigured: boolean;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signInAsDemo: (accountId: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function buildProfileFromDemo(accountId: string): Profile | null {
  const account = DEMO_ACCOUNTS.find((a) => a.id === accountId);
  if (!account) return null;
  const nowIso = new Date().toISOString();
  return {
    id: account.id,
    email: account.email,
    full_name: account.full_name,
    role: account.role,
    is_active: true,
    do_id: account.do_id ?? null,
    agent_id: account.agent_id ?? null,
    created_at: nowIso,
    updated_at: nowIso
  };
}

async function fetchSupabaseProfile(userId: string): Promise<Profile | null> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    throw new Error(`Unable to verify the Supabase session: ${sessionError.message}`);
  }
  if (!sessionData.session?.access_token || !sessionData.session.user) {
    throw new Error('An authenticated Supabase session is required to load a LeadTrack profile.');
  }
  if (sessionData.session.user.id !== userId) {
    throw new Error('The authenticated Supabase user does not match the requested LeadTrack profile.');
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    const details = error.details ? ` Details: ${error.details}` : '';
    const hint = error.hint ? ` Hint: ${error.hint}` : '';
    throw new Error(`Unable to load your LeadTrack profile [${error.code}]: ${error.message}.${details}${hint}`);
  }
  if (!profile) return null;

  let doId: string | null = null;
  let agentId: string | null = null;

  if (profile.role === 'do') {
    const { data: doRow } = await supabase
      .from('dos')
      .select('id')
      .eq('profile_id', userId)
      .maybeSingle();
    doId = doRow?.id ?? null;
  } else if (profile.role === 'agent') {
    const { data: agentRow } = await supabase
      .from('agents')
      .select('id, do_id')
      .eq('profile_id', userId)
      .maybeSingle();
    agentId = agentRow?.id ?? null;
    doId = agentRow?.do_id ?? null;
  }

  return {
    ...(profile as Profile),
    do_id: doId,
    agent_id: agentId
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        if (isDemoMode) {
          const savedId = sessionStorage.getItem(DEMO_SESSION_KEY);
          if (savedId && active) {
            setUser(buildProfileFromDemo(savedId));
          }
          return;
        }
        if (!supabase) return;

        const { data } = await supabase.auth.getSession();
        if (data.session?.user) {
          const loaded = await fetchSupabaseProfile(data.session.user.id);
          if (active) setUser(loaded);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void init().catch((error: unknown) => {
      if (active) {
        setUser(null);
        console.error('Unable to load the authenticated LeadTrack profile.', error);
      }
    });

    if (!isDemoMode && supabase) {
      const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          const userId = session.user.id;
          setTimeout(() => {
            void fetchSupabaseProfile(userId)
              .then((loaded) => {
                if (active) setUser(loaded);
              })
              .catch((error: unknown) => {
                if (active) setUser(null);
                console.error('Unable to load the authenticated LeadTrack profile.', error);
              });
          }, 0);
        } else if (active) {
          setUser(null);
        }
      });
      return () => {
        active = false;
        subscription.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    if (isDemoMode) {
      throw new Error(
        'Supabase credentials are not configured. Use the Local Demo Mode selector below, or add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
      );
    }
    if (!supabase) {
      throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY before signing in.');
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Unable to sign in. Please try again.');

    let profile: Profile | null;
    try {
      profile = await fetchSupabaseProfile(data.user.id);
    } catch (error) {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        throw new Error(
          `${error instanceof Error ? error.message : 'Unable to load your LeadTrack profile.'} ` +
          `Sign-out also failed: ${signOutError.message}`
        );
      }
      throw error;
    }
    if (!profile) {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw new Error(`No active LeadTrack profile was found. Sign-out failed: ${signOutError.message}`);
      throw new Error('Your account does not have an active LeadTrack profile. Contact your Master Admin.');
    }
    if (!profile.is_active) {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw new Error(`Your account has been deactivated. Sign-out failed: ${signOutError.message}`);
      throw new Error('Your account has been deactivated. Contact your Master Admin.');
    }
    setUser(profile);
  }, []);

  const signInAsDemo = useCallback(async (accountId: string) => {
    if (!isDemoMode) {
      throw new Error('Demo mode is disabled.');
    }
    const profile = buildProfileFromDemo(accountId);
    if (!profile) throw new Error('Demo account not found.');
    sessionStorage.setItem(DEMO_SESSION_KEY, accountId);
    setUser(profile);
  }, []);

  const signOut = useCallback(async () => {
    if (isDemoMode) {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
      setUser(null);
      return;
    }
    if (!supabase) {
      setUser(null);
      return;
    }
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoMode,
        isSupabaseConfigured,
        signInWithPassword,
        signInAsDemo,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
