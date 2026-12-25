import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2, Target as TargetIcon, Download } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { MONTHS } from '@/lib/constants';
import { deleteTarget, upsertTarget } from '@/services/dataService';
import {
  canUserManageTeam,
  downloadCsv,
  enrichTargetsWithProgress,
  formatCurrency,
  safePercent
} from '@/utils/calculations';
import { targetSchema, type TargetFormValues } from '@/utils/validation';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingSkeleton, ProgressBar, StatCard } from '@/components/ui/Feedback';
import type { TargetWithProgress } from '@/types';

export function TargetsPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();

  const now = new Date();
  const [monthFilter, setMonthFilter] = useState<number>(now.getMonth() + 1);
  const [yearFilter, setYearFilter] = useState<number>(now.getFullYear());
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteItem, setDeleteItem] = useState<TargetWithProgress | null>(null);

  const form = useForm<TargetFormValues>({
    resolver: zodResolver(targetSchema),
    defaultValues: {
      agent_id: '',
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      target_policies: 4,
      target_premium: 200000,
      notes: ''
    }
  });

  const enriched = useMemo(() => {
    if (!data) return [];
    const filtered = data.targets.filter((t) => t.month === monthFilter && t.year === yearFilter);
    return enrichTargetsWithProgress(filtered, data.leads, data.agents, data.dos);
  }, [data, monthFilter, yearFilter]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const canManage = canUserManageTeam(user);
  const currency = data.settings.currency_symbol;
  const totalTargetPolicies = enriched.reduce((sum, t) => sum + t.target_policies, 0);
  const totalIssued = enriched.reduce((sum, t) => sum + t.policies_issued, 0);
  const totalPremiumIssued = enriched.reduce((sum, t) => sum + t.issued_premium, 0);
  const totalTargetPremium = enriched.reduce((sum, t) => sum + t.target_premium, 0);
  const overallPct = safePercent(totalIssued, totalTargetPolicies, 1);
  const overallPremiumPct = safePercent(totalPremiumIssued, totalTargetPremium, 1);

  const openCreate = (existing?: TargetWithProgress) => {
    form.reset({
      agent_id: existing?.agent_id ?? data.agents[0]?.id ?? '',
      month: existing?.month ?? monthFilter,
      year: existing?.year ?? yearFilter,
      target_policies: existing?.target_policies ?? 4,
      target_premium: existing?.target_premium ?? 200000,
      notes: existing?.notes ?? ''
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: TargetFormValues) => {
    try {
      await upsertTarget(user, values);
      setModalOpen(false);
      await refresh();
      showToast('Monthly target saved', 'success');
    } catch (err) {
      showToast('Failed to save target', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleDelete = async () => {
    if (!deleteItem) return;
    try {
      await deleteTarget(user, deleteItem.id);
      setDeleteItem(null);
      await refresh();
      showToast('Target removed', 'info');
    } catch (err) {
      showToast('Delete failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleExport = () => {
    downloadCsv(
      `leadtrack-targets-${yearFilter}-${String(monthFilter).padStart(2, '0')}.csv`,
      ['Agent', 'Development Officer', 'Month', 'Year', 'Target Policies', 'Policies Issued', 'Achievement %', 'Target Premium', 'Issued Premium'],
      enriched.map((t) => [
        t.agent_name,
        t.do_name,
        MONTHS.find((m) => m.value === t.month)?.label ?? t.month,
        t.year,
        t.target_policies,
        t.policies_issued,
        t.achievement_pct,
        t.target_premium,
        t.issued_premium
      ])
    );
    showToast('Targets CSV exported', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Monthly Targets</h2>
          <p className="text-sm text-slate-500">
            Achievement = (Policies Issued ÷ Target Policies) × 100. Only unique leads in <strong>Policy Issued</strong> stage count.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={monthFilter} onChange={(e) => setMonthFilter(Number(e.target.value))} className="input-field w-36">
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <select value={yearFilter} onChange={(e) => setYearFilter(Number(e.target.value))} className="input-field w-24">
            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <button type="button" onClick={handleExport} disabled={enriched.length === 0} className="btn-secondary">
            <Download className="h-4 w-4" />
            Export
          </button>
          {canManage && (
            <button type="button" onClick={() => openCreate()} className="btn-primary">
              <Plus className="h-4 w-4" />
              Set Target
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Target Policies" value={totalTargetPolicies} icon={<TargetIcon className="h-5 w-5" />} />
        <StatCard label="Policies Issued" value={totalIssued} subtitle={formatCurrency(totalPremiumIssued, currency)} icon={<TargetIcon className="h-5 w-5" />} tone="emerald" />
        <StatCard label="Policy Achievement" value={`${overallPct}%`} subtitle="Zero-target safe calculation" icon={<TargetIcon className="h-5 w-5" />} tone="sky" />
        <StatCard label="Premium Achievement" value={`${overallPremiumPct}%`} subtitle={`${formatCurrency(totalPremiumIssued, currency)} actual of ${formatCurrency(totalTargetPremium, currency)}`} icon={<TargetIcon className="h-5 w-5" />} tone="amber" />
      </div>

      {enriched.length === 0 ? (
        <EmptyState
          icon={<TargetIcon className="h-6 w-6" />}
          title="No targets for this month"
          description={canManage ? 'Assign monthly targets to your agents to track policy achievement.' : 'Your Development Officer has not assigned a target for this period yet.'}
          action={
            canManage ? (
              <button type="button" onClick={() => openCreate()} className="btn-primary">
                <Plus className="h-4 w-4" />
                Set Target
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {enriched.map((t) => (
            <div key={t.id} className="card space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-navy">{t.agent_name}</h3>
                  <p className="text-xs text-slate-500">
                    {MONTHS.find((m) => m.value === t.month)?.label} {t.year} · DO: {t.do_name}
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => openCreate(t)} className="rounded-lg px-2.5 py-1 text-xs font-medium text-primary-800 hover:bg-primary-50">
                      Edit
                    </button>
                    <button type="button" onClick={() => setDeleteItem(t)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete target">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-500">Target</p>
                  <p className="text-lg font-bold text-navy">{t.target_policies}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-500">Issued</p>
                  <p className="text-lg font-bold text-emerald-700">{t.policies_issued}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-500">Achievement</p>
                  <p className="text-lg font-bold text-primary-800">{t.achievement_pct}%</p>
                </div>
              </div>

              <ProgressBar value={t.achievement_pct} label={`Policies: ${t.policies_issued} / ${t.target_policies}`} />
              <ProgressBar
                value={t.premium_achievement_pct}
                label={`Actual premium: ${formatCurrency(t.issued_premium, currency)} / ${formatCurrency(t.target_premium, currency)}`}
              />

              {t.notes && <p className="text-xs text-slate-500">{t.notes}</p>}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Assign Monthly Target" size="md">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="label-text">Agent *</label>
            <select className="input-field" {...form.register('agent_id')}>
              {data.agents.map((a) => (
                <option key={a.id} value={a.id}>{a.full_name} ({a.agent_code})</option>
              ))}
            </select>
            {form.formState.errors.agent_id && <p className="mt-1 text-xs text-red-600">{form.formState.errors.agent_id.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Month *</label>
              <select className="input-field" {...form.register('month')}>
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Year *</label>
              <input type="number" className="input-field" {...form.register('year')} />
            </div>
            <div>
              <label className="label-text">Target Policies *</label>
              <input type="number" min="0" className="input-field" {...form.register('target_policies')} />
              {form.formState.errors.target_policies && <p className="mt-1 text-xs text-red-600">{form.formState.errors.target_policies.message}</p>}
            </div>
            <div>
              <label className="label-text">Target Premium ({currency}) *</label>
              <input type="number" min="0" step="5000" className="input-field" {...form.register('target_premium')} />
            </div>
          </div>
          <div>
            <label className="label-text">Notes</label>
            <textarea rows={2} className="input-field" placeholder="Focus area or coaching notes…" {...form.register('notes')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={form.formState.isSubmitting} className="btn-primary">Save Target</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteItem)}
        title="Delete Monthly Target?"
        description={`Remove the target for ${deleteItem?.agent_name}?`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteItem(null)}
      />
    </div>
  );
}
