import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save, Database } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { MONTHS } from '@/lib/constants';
import { saveSystemSettings } from '@/services/dataService';
import { settingsSchema, type SettingsFormValues } from '@/utils/validation';
import { ErrorState, LoadingSkeleton } from '@/components/ui/Feedback';

export function SettingsPage() {
  const { user, isDemoMode, isSupabaseConfigured } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema)
  });

  useEffect(() => {
    if (data?.settings) {
      form.reset({
        organization_name: data.settings.organization_name,
        stale_threshold_days: data.settings.stale_threshold_days,
        currency_symbol: data.settings.currency_symbol,
        fiscal_year_start_month: data.settings.fiscal_year_start_month
      });
    }
  }, [data, form]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const onSubmit = async (values: SettingsFormValues) => {
    try {
      await saveSystemSettings(user, values);
      await refresh();
      showToast('System settings updated', 'success');
    } catch (err) {
      showToast('Failed to update settings', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-navy">System Settings</h2>
        <p className="text-sm text-slate-500">Configure organization defaults and stale lead detection thresholds.</p>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="card space-y-5 p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label-text">Organization Name *</label>
            <input type="text" className="input-field" {...form.register('organization_name')} />
            {form.formState.errors.organization_name && (
              <p className="mt-1 text-xs text-red-600">{form.formState.errors.organization_name.message}</p>
            )}
          </div>

          <div>
            <label className="label-text">Stale Lead Threshold (Days) *</label>
            <input type="number" min="1" max="365" className="input-field" {...form.register('stale_threshold_days')} />
            <p className="mt-1 text-xs text-slate-400">Default: 14 days without meaningful activity.</p>
          </div>

          <div>
            <label className="label-text">Currency Symbol *</label>
            <input type="text" maxLength={5} className="input-field" {...form.register('currency_symbol')} />
          </div>

          <div>
            <label className="label-text">Fiscal Year Start Month</label>
            <select className="input-field" {...form.register('fiscal_year_start_month')}>
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button type="submit" disabled={form.formState.isSubmitting} className="btn-primary">
            <Save className="h-4 w-4" />
            Save Settings
          </button>
        </div>
      </form>

      <div className="card space-y-3 p-6">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-primary-800" />
          <h3 className="text-base font-semibold text-navy">Backend Connection Status</h3>
        </div>
        <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
          {isSupabaseConfigured ? (
            <p>
              <strong className="text-emerald-700">Connected to Supabase.</strong> Authentication,
              PostgreSQL storage, triggers, and Row Level Security are active.
            </p>
          ) : (
            <div className="space-y-2">
              <p>
                <strong className="text-amber-700">
                  {isDemoMode ? 'Running in Local Demo Mode.' : 'Supabase credentials missing.'}
                </strong>{' '}
                No <code>VITE_SUPABASE_URL</code> or <code>VITE_SUPABASE_ANON_KEY</code> detected.
              </p>
              <p className="text-xs text-slate-500">
                To connect your live Supabase database: run{' '}
                <code>supabase/migrations/001_initial_schema.sql</code>,{' '}
                <code>supabase/migrations/002_rls_policies.sql</code>, and optionally{' '}
                <code>supabase/seed.sql</code>, then populate <code>.env</code> from{' '}
                <code>.env.example</code>. Never add <code>SUPABASE_SERVICE_ROLE_KEY</code> to frontend env vars.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
