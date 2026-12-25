import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Download, Eye, CheckCircle2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { daysSinceActivity, downloadCsv, formatCurrency, isLeadStale } from '@/utils/calculations';
import { EmptyState, ErrorState, LoadingSkeleton, StageBadge } from '@/components/ui/Feedback';

export function StaleLeadsPage() {
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const threshold = data?.settings.stale_threshold_days ?? 14;
  const currency = data?.settings.currency_symbol ?? '₹';

  const staleLeads = useMemo(() => {
    if (!data) return [];
    return data.leads
      .filter((l) => isLeadStale(l, threshold))
      .sort((a, b) => daysSinceActivity(b.last_activity_at) - daysSinceActivity(a.last_activity_at));
  }, [data, threshold]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data) return null;

  const agentMap = new Map(data.agents.map((a) => [a.id, a.full_name]));
  const doMap = new Map(data.dos.map((d) => [d.id, d.full_name]));

  const handleExport = () => {
    downloadCsv(
      `leadtrack-stale-leads-${format(new Date(), 'yyyy-MM-dd')}.csv`,
      ['Lead ID', 'Customer', 'Mobile', 'Stage', 'Agent', 'DO', 'Expected Premium', 'Last Activity Date', 'Days Inactive'],
      staleLeads.map((l) => [
        l.lead_code,
        l.customer_name,
        l.mobile_number,
        l.stage,
        agentMap.get(l.agent_id) ?? '',
        doMap.get(l.do_id) ?? '',
        l.expected_annual_premium,
        l.last_activity_at.slice(0, 10),
        daysSinceActivity(l.last_activity_at)
      ])
    );
    showToast(`Exported ${staleLeads.length} stale lead(s)`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Stale Leads Monitor</h2>
          <p className="text-sm text-slate-500">
            Active leads with no meaningful activity (stage change, note, visit, or follow-up update) for{' '}
            <strong>{threshold}+ days</strong>. Excludes Policy Issued &amp; Lost.
          </p>
        </div>
        <button type="button" onClick={handleExport} disabled={staleLeads.length === 0} className="btn-secondary">
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {staleLeads.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6 text-emerald-600" />}
          title="Zero stale leads!"
          description="Every active lead has recorded meaningful activity within the threshold window."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-amber-100 bg-amber-50/70 px-5 py-3 text-xs font-medium text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            <span>{staleLeads.length} lead(s) need immediate follow-up or stage review.</span>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Stage</th>
                  <th className="px-5 py-3">Agent</th>
                  <th className="px-5 py-3">Premium</th>
                  <th className="px-5 py-3">Last Activity</th>
                  <th className="px-5 py-3">Days Inactive</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staleLeads.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-navy">{l.customer_name}</p>
                      <p className="text-xs text-slate-500">{l.lead_code} · {l.mobile_number}</p>
                    </td>
                    <td className="px-5 py-3.5"><StageBadge stage={l.stage} /></td>
                    <td className="px-5 py-3.5 text-slate-600">{agentMap.get(l.agent_id) ?? '—'}</td>
                    <td className="px-5 py-3.5 font-medium text-navy">{formatCurrency(l.expected_annual_premium, currency)}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">{format(parseISO(l.last_activity_at), 'dd MMM yyyy')}</td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        {daysSinceActivity(l.last_activity_at)} days
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button type="button" onClick={() => navigate(`/leads/${l.id}`)} className="btn-secondary py-1.5 px-3 text-xs">
                        <Eye className="h-3.5 w-3.5" />
                        Open Lead
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
