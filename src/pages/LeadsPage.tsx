import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  Download,
  Eye,
  Pencil,
  Archive,
  AlertTriangle,
  ArrowUpDown,
  RotateCcw,
  Users
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { LEAD_STAGES } from '@/lib/constants';
import { createLead, updateLead } from '@/services/dataService';
import {
  canUserArchiveLead,
  daysSinceActivity,
  downloadCsv,
  formatCurrency,
  isLeadStale
} from '@/utils/calculations';
import { LeadFormModal } from '@/components/leads/LeadFormModal';
import { EmptyState, ErrorState, LoadingSkeleton, StageBadge } from '@/components/ui/Feedback';
import type { Lead, LeadStageName } from '@/types';
import type { LeadFormValues } from '@/utils/validation';

export function LeadsPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [doFilter, setDoFilter] = useState('');
  const [agentFilter, setAgentFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'created_at' | 'customer_name' | 'expected_annual_premium' | 'next_follow_up_date'>('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);

  const staleThreshold = data?.settings.stale_threshold_days ?? 14;
  const currency = data?.settings.currency_symbol ?? '₹';

  const agentMap = useMemo(() => new Map((data?.agents ?? []).map((a) => [a.id, a.full_name])), [data]);
  const doMap = useMemo(() => new Map((data?.dos ?? []).map((d) => [d.id, d.full_name])), [data]);

  const filteredLeads = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.leads
      .filter((l) => (showArchived ? l.is_archived : !l.is_archived))
      .filter((l) => {
        if (!term) return true;
        return (
          l.customer_name.toLowerCase().includes(term) ||
          l.lead_code.toLowerCase().includes(term) ||
          l.mobile_number.includes(term) ||
          l.city_area.toLowerCase().includes(term) ||
          l.product_interest.toLowerCase().includes(term)
        );
      })
      .filter((l) => !stageFilter || l.stage === stageFilter)
      .filter((l) => !doFilter || l.do_id === doFilter)
      .filter((l) => !agentFilter || l.agent_id === agentFilter)
      .filter((l) => !sourceFilter || l.lead_source === sourceFilter)
      .filter((l) => !dateFrom || l.created_at.slice(0, 10) >= dateFrom)
      .filter((l) => !dateTo || l.created_at.slice(0, 10) <= dateTo)
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'expected_annual_premium') {
          cmp = a.expected_annual_premium - b.expected_annual_premium;
        } else {
          cmp = String(a[sortBy] ?? '').localeCompare(String(b[sortBy] ?? ''));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [data, search, stageFilter, doFilter, agentFilter, sourceFilter, dateFrom, dateTo, showArchived, sortBy, sortDir]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'customer_name' ? 'asc' : 'desc');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setStageFilter('');
    setDoFilter('');
    setAgentFilter('');
    setSourceFilter('');
    setDateFrom('');
    setDateTo('');
    setShowArchived(false);
  };

  const availableAgents = doFilter ? data.agents.filter((a) => a.do_id === doFilter) : data.agents;

  const handleSave = async (values: LeadFormValues) => {
    try {
      if (editingLead) {
        await updateLead(user, editingLead.id, {
          ...values,
          stage: values.stage as LeadStageName
        });
        showToast('Lead updated successfully', 'success');
      } else {
        await createLead(user, {
          ...values,
          stage: values.stage as LeadStageName
        });
        showToast('New lead created', 'success');
      }
      await refresh();
    } catch (err) {
      showToast('Failed to save lead', 'error', err instanceof Error ? err.message : undefined);
      throw err;
    }
  };

  const handleArchiveToggle = async (lead: Lead) => {
    try {
      await updateLead(user, lead.id, { is_archived: !lead.is_archived });
      await refresh();
      showToast(lead.is_archived ? 'Lead restored' : 'Lead archived', 'info');
    } catch (err) {
      showToast('Action failed', 'error', err instanceof Error ? err.message : undefined);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `leadtrack-leads-${format(new Date(), 'yyyy-MM-dd')}.csv`,
      [
        'Lead ID', 'Customer Name', 'Mobile', 'Email', 'City/Area', 'Occupation',
        'Product Interest', 'Source', 'Expected Premium', 'Stage', 'Agent', 'DO',
        'Next Follow-up', 'Created Date', 'Last Activity', 'Stale'
      ],
      filteredLeads.map((l) => [
        l.lead_code,
        l.customer_name,
        l.mobile_number,
        l.email ?? '',
        l.city_area,
        l.occupation ?? '',
        l.product_interest,
        l.lead_source,
        l.expected_annual_premium,
        l.stage,
        agentMap.get(l.agent_id) ?? '',
        doMap.get(l.do_id) ?? '',
        l.next_follow_up_date ?? '',
        l.created_at.slice(0, 10),
        l.last_activity_at.slice(0, 10),
        isLeadStale(l, staleThreshold) ? 'Yes' : 'No'
      ])
    );
    showToast(`Exported ${filteredLeads.length} authorized lead(s) to CSV`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Header Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Leads Directory</h2>
          <p className="text-sm text-slate-500">
            Showing {filteredLeads.length} authorized {showArchived ? 'archived' : 'active'} record(s).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExportCsv} disabled={filteredLeads.length === 0} className="btn-secondary">
            <Download className="h-4 w-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingLead(null);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, mobile, ID, city…"
              className="input-field pl-9"
            />
          </div>

          <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="input-field">
            <option value="">All Stages</option>
            {LEAD_STAGES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="input-field">
            <option value="">All Sources</option>
            {data.leadSources.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>

          {user.role === 'master_admin' && (
            <select
              value={doFilter}
              onChange={(e) => {
                setDoFilter(e.target.value);
                setAgentFilter('');
              }}
              className="input-field"
            >
              <option value="">All DOs</option>
              {data.dos.map((d) => (
                <option key={d.id} value={d.id}>{d.full_name}</option>
              ))}
            </select>
          )}

          {user.role !== 'agent' && (
            <select value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} className="input-field">
              <option value="">All Agents</option>
              {availableAgents.map((a) => (
                <option key={a.id} value={a.id}>{a.full_name}</option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              title="From created date"
              className="input-field"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              title="To created date"
              className="input-field"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-slate-300 text-primary-700 focus:ring-primary-500"
            />
            Show archived leads
          </label>
          <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-primary-800">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Table */}
      {filteredLeads.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No leads match your view"
          description="Try adjusting your filters or create a new lead to get started."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingLead(null);
                setModalOpen(true);
              }}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add Lead
            </button>
          }
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filteredLeads.map((lead) => {
              const stale = isLeadStale(lead, staleThreshold);
              return (
                <div key={lead.id} className="card space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        className="truncate text-left text-sm font-semibold text-navy hover:text-primary-800 hover:underline"
                      >
                        {lead.customer_name}
                      </button>
                      <p className="text-xs text-slate-500">{lead.lead_code} · {lead.mobile_number}</p>
                    </div>
                    <StageBadge stage={lead.stage} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>{lead.product_interest} · {lead.lead_source}</span>
                    <span className="font-semibold text-primary-800">{formatCurrency(lead.expected_annual_premium, currency)}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                    <div className="flex items-center gap-2 text-slate-500">
                      <span>{agentMap.get(lead.agent_id) ?? '—'}</span>
                      {stale && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          <AlertTriangle className="h-3 w-3" />
                          {daysSinceActivity(lead.last_activity_at)}d stale
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => navigate(`/leads/${lead.id}`)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="View lead">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => { setEditingLead(lead); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Edit lead">
                        <Pencil className="h-4 w-4" />
                      </button>
                      {canUserArchiveLead(user, lead) && (
                        <button
                          type="button"
                          onClick={() => handleArchiveToggle(lead)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                          aria-label={lead.is_archived ? 'Restore lead' : 'Archive lead'}
                          title={lead.is_archived ? 'Restore Lead' : 'Archive Lead'}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="card hidden overflow-hidden md:block">
            <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('customer_name')} className="inline-flex items-center gap-1 hover:text-navy">
                      Customer <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Product / Source</th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('expected_annual_premium')} className="inline-flex items-center gap-1 hover:text-navy">
                      Premium <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">
                    <button type="button" onClick={() => toggleSort('next_follow_up_date')} className="inline-flex items-center gap-1 hover:text-navy">
                      Follow-up <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.map((lead) => {
                  const stale = isLeadStale(lead, staleThreshold);
                  return (
                    <tr key={lead.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-2">
                          <div>
                            <button
                              type="button"
                              onClick={() => navigate(`/leads/${lead.id}`)}
                              className="font-semibold text-navy hover:text-primary-800 hover:underline"
                            >
                              {lead.customer_name}
                            </button>
                            <p className="text-xs text-slate-500">
                              {lead.lead_code} · {lead.mobile_number} · {lead.city_area}
                            </p>
                          </div>
                          {stale && (
                            <span
                              title={`No meaningful activity for ${daysSinceActivity(lead.last_activity_at)} days`}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              Stale
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-700">{lead.product_interest}</p>
                        <p className="text-xs text-slate-500">{lead.lead_source}</p>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-navy">
                        {formatCurrency(lead.expected_annual_premium, currency)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StageBadge stage={lead.stage} />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-slate-700">{agentMap.get(lead.agent_id) ?? '—'}</p>
                        <p className="text-[11px] text-slate-400">{doMap.get(lead.do_id) ?? ''}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {lead.next_follow_up_date ? format(parseISO(lead.next_follow_up_date), 'dd MMM yyyy') : '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            title="View Details"
                            onClick={() => navigate(`/leads/${lead.id}`)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-primary-800"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Edit Lead"
                            onClick={() => {
                              setEditingLead(lead);
                              setModalOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {canUserArchiveLead(user, lead) && (
                            <button
                              type="button"
                              title={lead.is_archived ? 'Restore Lead' : 'Archive Lead'}
                              onClick={() => handleArchiveToggle(lead)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      <LeadFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        lead={editingLead}
        onSubmitValues={handleSave}
      />

    </div>
  );
}
