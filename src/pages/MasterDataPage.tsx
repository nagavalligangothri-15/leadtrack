import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { saveLeadSource, saveLeadStage, saveProduct } from '@/services/dataService';
import { masterItemSchema, type MasterItemFormValues } from '@/utils/validation';
import { Modal } from '@/components/ui/Modal';
import { ErrorState, LoadingSkeleton } from '@/components/ui/Feedback';

type MasterTab = 'products' | 'sources' | 'stages';

export function MasterDataPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();

  const [tab, setTab] = useState<MasterTab>('products');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const form = useForm<MasterItemFormValues>({
    resolver: zodResolver(masterItemSchema)
  });

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const openModal = (item?: { id: string; name: string; category?: string; description?: string | null; color?: string; is_active: boolean }) => {
    setEditingId(item?.id ?? null);
    form.reset({
      name: item?.name ?? '',
      category: item?.category ?? 'Protection',
      description: item?.description ?? '',
      color: item?.color ?? '#0284C7',
      is_active: item?.is_active ?? true
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: MasterItemFormValues) => {
    try {
      if (tab === 'products') {
        await saveProduct(
          user,
          {
            name: values.name,
            category: values.category || 'Protection',
            description: values.description,
            is_active: values.is_active
          },
          editingId ?? undefined
        );
      } else if (tab === 'sources') {
        await saveLeadSource(
          user,
          {
            name: values.name,
            description: values.description,
            is_active: values.is_active
          },
          editingId ?? undefined
        );
      } else if (editingId) {
        await saveLeadStage(
          user,
          {
            color: values.color || '#0284C7',
            is_active: values.is_active
          },
          editingId
        );
      }
      setModalOpen(false);
      await refresh();
      showToast('Master data saved', 'success');
    } catch (err) {
      showToast('Save failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Master Data Configuration</h2>
          <p className="text-sm text-slate-500">Manage insurance products, lead sources, and pipeline stage appearance.</p>
        </div>
        {tab !== 'stages' && (
          <button type="button" onClick={() => openModal()} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add {tab === 'products' ? 'Product' : 'Source'}
          </button>
        )}
      </div>

      <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        {([
          { key: 'products', label: `Products (${data.products.length})` },
          { key: 'sources', label: `Lead Sources (${data.leadSources.length})` },
          { key: 'stages', label: `Lead Stages (${data.leadStages.length})` }
        ] as { key: MasterTab; label: string }[]).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.key ? 'bg-primary-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="thin-scroll overflow-x-auto">
        {tab === 'products' && (
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Product Name</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.products.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3.5 font-semibold text-navy">{p.name}</td>
                  <td className="px-5 py-3.5 text-slate-600">{p.category}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{p.description ?? '—'}</td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                      {p.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button type="button" onClick={() => openModal(p)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy">
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'sources' && (
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Source Name</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.leadSources.map((s) => (
                <tr key={s.id}>
                  <td className="px-5 py-3.5 font-semibold text-navy">{s.name}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{s.description ?? '—'}</td>
                  <td className="px-5 py-3.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                      {s.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button type="button" onClick={() => openModal(s)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy">
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {tab === 'stages' && (
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Stage</th>
                <th className="px-5 py-3">Color</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.leadStages.map((st) => (
                <tr key={st.id}>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{st.sort_order}</td>
                  <td className="px-5 py-3.5 font-semibold text-navy">{st.name}</td>
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-2 text-xs text-slate-600">
                      <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ backgroundColor: st.color }} />
                      {st.color}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-600">
                    {st.is_won ? 'Terminal (Won)' : st.is_terminal ? 'Terminal (Lost)' : 'Active Pipeline'}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button type="button" onClick={() => openModal(st)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy">
                      <Pencil className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Edit ${tab === 'products' ? 'Product' : tab === 'sources' ? 'Lead Source' : 'Stage'}` : `Add ${tab === 'products' ? 'Product' : 'Lead Source'}`}
        size="sm"
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="label-text">Name *</label>
            <input type="text" className="input-field" disabled={tab === 'stages'} {...form.register('name')} />
            {tab === 'stages' && (
              <p className="mt-1 text-[11px] text-slate-500">
                Core pipeline stage names are locked to preserve database constraints, stage history, and target calculations.
              </p>
            )}
            {form.formState.errors.name && <p className="mt-1 text-xs text-red-600">{form.formState.errors.name.message}</p>}
          </div>
          {tab === 'products' && (
            <div>
              <label className="label-text">Category</label>
              <input type="text" className="input-field" placeholder="Protection, Savings, Child Plan…" {...form.register('category')} />
            </div>
          )}
          {tab !== 'stages' && (
            <div>
              <label className="label-text">Description</label>
              <textarea rows={2} className="input-field" {...form.register('description')} />
            </div>
          )}
          {tab === 'stages' && (
            <div>
              <label className="label-text">Accent Color</label>
              <input type="color" className="h-10 w-24 cursor-pointer rounded border border-slate-300" {...form.register('color')} />
            </div>
          )}
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="rounded border-slate-300 text-primary-700" {...form.register('is_active')} />
            Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={form.formState.isSubmitting} className="btn-primary">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
