import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ShieldCheck, Lock, Mail, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { DEMO_ACCOUNTS } from '@/lib/demoSeed';
import { loginSchema, type LoginFormValues } from '@/utils/validation';

export function LoginPage() {
  const { signInWithPassword, signInAsDemo, isDemoMode, isSupabaseConfigured } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError(null);
    setSubmitting(true);
    try {
      await signInWithPassword(values.email, values.password);
      showToast('Welcome back to LeadTrack!', 'success');
      navigate('/');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (accountId: string, label: string) => {
    setAuthError(null);
    try {
      await signInAsDemo(accountId);
      showToast(`Signed in as ${label}`, 'info', 'Running in Local Demo Mode');
      navigate('/');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Demo login failed.');
    }
  };

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Left Brand Panel */}
      <div className="hidden w-1/2 flex-col justify-between bg-forest-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xl font-bold tracking-tight">LeadTrack</p>
            <p className="text-xs text-emerald-200/80">Insurance Sales CRM</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Structured lead tracking for high-performing insurance sales teams.
          </h2>
          <p className="text-sm leading-relaxed text-emerald-100/80">
            Built with strict three-tier role isolation for Master Admins, Development Officers,
            and Agents — powered by Supabase PostgreSQL Row Level Security.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-emerald-100">
            {[
              '8-Stage Visual Pipeline',
              'Immutable Stage History',
              '14-Day Stale Detection',
              'Live Target Achievement',
              'DO Meeting Workflows',
              'Role-Scoped CSV Export'
            ].map((feature) => (
              <div key={feature} className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-emerald-200/60">
          Fictional demonstration environment only. No real customer or insurer credentials are used.
        </p>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-800 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-navy">LeadTrack</span>
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy">Sign in to LeadTrack</h1>
            <p className="mt-1 text-sm text-slate-500">
              {isSupabaseConfigured
                ? 'Authenticate with your Supabase account credentials.'
                : isDemoMode
                  ? 'Supabase credentials are not configured yet — select a fictional demo role below to explore.'
                  : 'Supabase credentials are not configured. Add the project URL and anon key to enable sign-in.'}
            </p>
          </div>

          {authError && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {/* Email / Password Login Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6" noValidate>
            <div>
              <label htmlFor="email" className="label-text">Email Address</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@leadtrack.demo"
                  className="input-field pl-9"
                  {...register('email')}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="label-text">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="input-field pl-9"
                  {...register('password')}
                />
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>

            {!isSupabaseConfigured && (
              <p className="text-center text-xs text-amber-700">
                Live password login activates automatically once <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_ANON_KEY</code> are added to <code>.env</code>.
              </p>
            )}
          </form>

          {/* Clearly-labeled Local Demo Mode Switcher */}
          {isDemoMode && (
            <div className="card border-amber-200 bg-amber-50/40 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-navy">Local Demo Mode Accounts</h2>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                  No Supabase
                </span>
              </div>
              <p className="mb-3 text-xs text-slate-600">
                Explore real role-based scoping with fictional records stored locally in your browser.
              </p>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.id}
                    type="button"
                    onClick={() => handleDemoLogin(acct.id, acct.label)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-forest-500 hover:bg-forest-50/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy">{acct.label}</p>
                      <p className="truncate text-xs text-slate-500">
                        {acct.email} · {acct.subtitle}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
