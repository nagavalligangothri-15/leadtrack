import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, UserCog, Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { saveDO } from '@/services/dataService';
import { doSchema, type DOFormValues } from '@/utils/validation';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/ui/Feedback';
import type { DevelopmentOfficer } from '@/types';

export function DOsPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DevelopmentOfficer | null>(null);
  const [search, setSearch] = useState('');

  const form = useForm<DOFormValues>({
    resolver: zodResolver(doSchema)
  });

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const openModal = (dOfficer?: DevelopmentOfficer) => {
    setEditing(dOfficer ?? null);
    form.reset({
      do_code: dOfficer?.do_code ?? `DO-${101 + data.dos.length}`,
      full_name: dOfficer?.full_name ?? '',
      email: dOfficer?.email ?? '',
      phone: dOfficer?.phone ?? '',
      branch: dOfficer?.branch ?? 'Central Branch',
      region: dOfficer?.region ?? 'South Region',
      is_active: dOfficer?.is_active ?? true
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: DOFormValues) => {
    try {
      await saveDO(user, values, editing?.id);
      setModalOpen(false);
      await refresh();
      showToast(editing ? 'Development Officer updated' : 'Development Officer created', 'success');
    } catch (err) {
      showToast('Failed to save DO', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const toggleActive = async (d: DevelopmentOfficer) => {
    try {
      await saveDO(
        user,
        {
          do_code: d.do_code,
          full_name: d.full_name,
          email: d.email,
          phone: d.phone,
          branch: d.branch,
          region: d.region,
          is_active: !d.is_active
        },
        d.id
      );
      await refresh();
      showToast(d.is_active ? 'DO deactivated' : 'DO activated', 'info');
    } catch (err) {
      showToast('Update failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Development Officers</h2>
          <p className="text-sm text-slate-500">Create, edit, activate, or deactivate Development Officers.</p>
        </div>
        <button type="button" onClick={() => openModal()} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Development Officer
        </button>
      </div>

      {data.dos.length === 0 ? (
        <EmptyState
          icon={<UserCog className="h-6 w-6" />}
          title="No Development Officers yet"
          description="Add a Development Officer to organize sales teams."
          action={<button type="button" onClick={() => openModal()} className="btn-primary">Add DO</button>}
        />
      ) : (
        <div className="space-y-3">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search DO name, code, branch…"
              className="input-field pl-9"
            />
          </div>
          <div className="card overflow-hidden">
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Development Officer</th>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Branch / Region</th>
                  <th className="px-5 py-3">Agents</th>
                  <th className="px-5 py-3">Leads</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.dos
                  .filter((d) => {
                    const q = search.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      d.full_name.toLowerCase().includes(q) ||
                      d.do_code.toLowerCase().includes(q) ||
                      d.branch.toLowerCase().includes(q) ||
                      d.email.toLowerCase().includes(q)
                    );
                  })
                  .map((d) => {
                  const agentCount = data.agents.filter((a) => a.do_id === d.id).length;
                  const leadCount = data.leads.filter((l) => l.do_id === d.id && !l.is_archived).length;
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-navy">{d.full_name}</p>
                        <p className="text-xs text-slate-500">{d.email} · {d.phone}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{d.do_code}</td>
                      <td className="px-5 py-3.5 text-slate-600">
                        <p>{d.branch}</p>
                        <p className="text-xs text-slate-400">{d.region}</p>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-navy">{agentCount}</td>
                      <td className="px-5 py-3.5 text-slate-600">{leadCount}</td>
                      <td className="px-5 py-3.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${d.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                          {d.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button type="button" onClick={() => openModal(d)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy" title="Edit DO">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => toggleActive(d)} className="text-xs font-semibold text-primary-700 hover:underline">
                            {d.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Development Officer' : 'Add Development Officer'} size="md">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">DO Code *</label>
              <input type="text" className="input-field" {...form.register('do_code')} />
              {form.formState.errors.do_code && <p className="mt-1 text-xs text-red-600">{form.formState.errors.do_code.message}</p>}
            </div>
            <div>
              <label className="label-text">Full Name *</label>
              <input type="text" className="input-field" {...form.register('full_name')} />
              {form.formState.errors.full_name && <p className="mt-1 text-xs text-red-600">{form.formState.errors.full_name.message}</p>}
            </div>
            <div>
              <label className="label-text">Email *</label>
              <input type="email" className="input-field" {...form.register('email')} />
              {form.formState.errors.email && <p className="mt-1 text-xs text-red-600">{form.formState.errors.email.message}</p>}
            </div>
            <div>
              <label className="label-text">Mobile Number *</label>
              <input type="tel" className="input-field" {...form.register('phone')} />
              {form.formState.errors.phone && <p className="mt-1 text-xs text-red-600">{form.formState.errors.phone.message}</p>}
            </div>
            <div>
              <label className="label-text">Branch *</label>
              <input type="text" className="input-field" {...form.register('branch')} />
            </div>
            <div>
              <label className="label-text">Region *</label>
              <input type="text" className="input-field" {...form.register('region')} />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="rounded border-slate-300 text-primary-700" {...form.register('is_active')} />
            Active account
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={form.formState.isSubmitting} className="btn-primary">Save DO</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
