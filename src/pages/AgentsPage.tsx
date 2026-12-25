import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, UsersRound, Search } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { saveAgent } from '@/services/dataService';
import { agentSchema, type AgentFormValues } from '@/utils/validation';
import { Modal } from '@/components/ui/Modal';
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/ui/Feedback';
import type { Agent } from '@/types';

export function AgentsPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Agent | null>(null);
  const [search, setSearch] = useState('');

  const form = useForm<AgentFormValues>({
    resolver: zodResolver(agentSchema)
  });

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const doMap = new Map(data.dos.map((d) => [d.id, d.full_name]));

  const openModal = (agent?: Agent) => {
    setEditing(agent ?? null);
    form.reset({
      agent_code: agent?.agent_code ?? `AG-${201 + data.agents.length}`,
      do_id: agent?.do_id ?? (user.role === 'do' ? user.do_id ?? '' : data.dos[0]?.id ?? ''),
      full_name: agent?.full_name ?? '',
      email: agent?.email ?? '',
      phone: agent?.phone ?? '',
      city: agent?.city ?? 'Bengaluru',
      is_active: agent?.is_active ?? true
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: AgentFormValues) => {
    try {
      await saveAgent(user, values, editing?.id);
      setModalOpen(false);
      await refresh();
      showToast(editing ? 'Agent updated' : 'Agent added', 'success');
    } catch (err) {
      showToast('Failed to save agent', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const toggleActive = async (agent: Agent) => {
    try {
      await saveAgent(
        user,
        {
          agent_code: agent.agent_code,
          do_id: agent.do_id,
          full_name: agent.full_name,
          email: agent.email,
          phone: agent.phone,
          city: agent.city,
          is_active: !agent.is_active
        },
        agent.id
      );
      await refresh();
      showToast(agent.is_active ? 'Agent deactivated' : 'Agent activated', 'info');
    } catch (err) {
      showToast('Update failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Agents</h2>
          <p className="text-sm text-slate-500">
            {user.role === 'do'
              ? 'Manage agents belonging strictly to your Development Officer team.'
              : 'View and manage all agents across the organization.'}
          </p>
        </div>
        <button type="button" onClick={() => openModal()} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Agent
        </button>
      </div>

      {data.agents.length === 0 ? (
        <EmptyState
          icon={<UsersRound className="h-6 w-6" />}
          title="No agents yet"
          description="Add your first agent to start assigning leads and monthly targets."
          action={
            <button type="button" onClick={() => openModal()} className="btn-primary">
              <Plus className="h-4 w-4" />
              Add Agent
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search agent name, code, city…"
              className="input-field pl-9"
            />
          </div>
          <div className="card overflow-hidden">
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Agent</th>
                  <th className="px-5 py-3">Code</th>
                  <th className="px-5 py-3">Development Officer</th>
                  <th className="px-5 py-3">City</th>
                  <th className="px-5 py-3">Leads</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.agents
                  .filter((ag) => {
                    const q = search.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      ag.full_name.toLowerCase().includes(q) ||
                      ag.agent_code.toLowerCase().includes(q) ||
                      ag.city.toLowerCase().includes(q) ||
                      ag.email.toLowerCase().includes(q)
                    );
                  })
                  .map((ag) => {
                  const leadCount = data.leads.filter((l) => l.agent_id === ag.id && !l.is_archived).length;
                  return (
                    <tr key={ag.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-navy">{ag.full_name}</p>
                        <p className="text-xs text-slate-500">{ag.email} · {ag.phone}</p>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600">{ag.agent_code}</td>
                      <td className="px-5 py-3.5 text-slate-600">{doMap.get(ag.do_id) ?? '—'}</td>
                      <td className="px-5 py-3.5 text-slate-600">{ag.city}</td>
                      <td className="px-5 py-3.5 font-semibold text-navy">{leadCount}</td>
                      <td className="px-5 py-3.5">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ag.is_active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                          {ag.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button type="button" onClick={() => openModal(ag)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy" title="Edit agent">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button type="button" onClick={() => toggleActive(ag)} className="text-xs font-semibold text-primary-700 hover:underline">
                            {ag.is_active ? 'Deactivate' : 'Activate'}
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Agent' : 'Add Agent'} size="md">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Agent Code *</label>
              <input type="text" className="input-field" {...form.register('agent_code')} />
              {form.formState.errors.agent_code && <p className="mt-1 text-xs text-red-600">{form.formState.errors.agent_code.message}</p>}
            </div>
            <div>
              <label className="label-text">Development Officer *</label>
              <select className="input-field" disabled={user.role === 'do'} {...form.register('do_id')}>
                {data.dos.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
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
              <label className="label-text">City *</label>
              <input type="text" className="input-field" {...form.register('city')} />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="rounded border-slate-300 text-primary-700" {...form.register('is_active')} />
                Active account
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={form.formState.isSubmitting} className="btn-primary">Save Agent</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
