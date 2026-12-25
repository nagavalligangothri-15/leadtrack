import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, RotateCcw, FileText } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { LEAD_STAGES, MONTHS } from '@/lib/constants';
import {
  daysSinceActivity,
  downloadCsv,
  enrichTargetsWithProgress,
  formatCurrency,
  isLeadStale,
  safePercent
} from '@/utils/calculations';
import { EmptyState, ErrorState, LoadingSkeleton, StageBadge } from '@/components/ui/Feedback';

type ReportTab = 'leads' | 'agents' | 'targets' | 'stages' | 'conversion' | 'stale';

export function ReportsPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<ReportTab>('leads');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [doFilter, setDoFilter] = useState('');
  const [agentFilter, setAgentFilter] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');

  const threshold = data?.settings.stale_threshold_days ?? 14;
  const currency = data?.settings.currency_symbol ?? '₹';

  const filteredLeads = useMemo(() => {
    if (!data) return [];
    return data.leads
      .filter((l) => !l.is_archived)
      .filter((l) => !dateFrom || l.created_at.slice(0, 10) >= dateFrom)
      .filter((l) => !dateTo || l.created_at.slice(0, 10) <= dateTo)
      .filter((l) => !doFilter || l.do_id === doFilter)
      .filter((l) => !agentFilter || l.agent_id === agentFilter)
      .filter((l) => !stageFilter || l.stage === stageFilter)
      .filter((l) => !sourceFilter || l.lead_source === sourceFilter);
  }, [data, dateFrom, dateTo, doFilter, agentFilter, stageFilter, sourceFilter]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !user) return null;

  const agentMap = new Map(data.agents.map((a) => [a.id, a.full_name]));
  const doMap = new Map(data.dos.map((d) => [d.id, d.full_name]));

  const agentRows = data.agents
    .filter((a) => (!doFilter || a.do_id === doFilter) && (!agentFilter || a.id === agentFilter))
    .map((a) => {
      const leads = filteredLeads.filter((l) => l.agent_id === a.id);
      const issued = leads.filter((l) => l.stage === 'Policy Issued').length;
      const lost = leads.filter((l) => l.stage === 'Lost').length;
      const stale = leads.filter((l) => isLeadStale(l, threshold)).length;
      const issuedPremium = leads
        .filter((l) => l.stage === 'Policy Issued')
        .reduce((s, l) => s + (Number(l.actual_annual_premium) || 0), 0);
      return {
        agent: a.full_name,
        doName: doMap.get(a.do_id) ?? '—',
        total: leads.length,
        issued,
        lost,
        stale,
        issuedPremium,
        conversion: safePercent(issued, leads.length, 1)
      };
    });

  const stageRows = LEAD_STAGES.map((stage) => {
    const items = filteredLeads.filter((l) => l.stage === stage);
    const premium = items.reduce((s, l) => s + (Number(l.expected_annual_premium) || 0), 0);
    return {
      stage,
      count: items.length,
      share: safePercent(items.length, filteredLeads.length, 1),
      premium
    };
  });

  const availableAgents = doFilter ? data.agents.filter((a) => a.do_id === doFilter) : data.agents;

  const targetRows = enrichTargetsWithProgress(
    data.targets.filter((t) => (!doFilter || t.do_id === doFilter) && (!agentFilter || t.agent_id === agentFilter)),
    data.leads,
    data.agents,
    data.dos
  );

  const sourceConversionRows = data.leadSources.map((src) => {
    const items = filteredLeads.filter((l) => l.lead_source === src.name);
    const issued = items.filter((l) => l.stage === 'Policy Issued').length;
    return {
      source: src.name,
      total: items.length,
      issued,
      conversion: safePercent(issued, items.length, 1)
    };
  });

  const staleRows = filteredLeads.filter((l) => isLeadStale(l, threshold));

  const currentRowCount =
    tab === 'leads' ? filteredLeads.length
      : tab === 'agents' ? agentRows.length
        : tab === 'targets' ? targetRows.length
          : tab === 'stages' ? stageRows.length
            : tab === 'conversion' ? sourceConversionRows.length
              : staleRows.length;

  const handleExport = () => {
    const dateTag = format(new Date(), 'yyyy-MM-dd');
    if (tab === 'leads') {
      downloadCsv(
        `leadtrack-report-leads-${dateTag}.csv`,
        ['Lead ID', 'Customer', 'Mobile', 'Product', 'Source', 'Stage', 'Expected Premium', 'Actual Annual Premium', 'Agent', 'DO', 'Created'],
        filteredLeads.map((l) => [l.lead_code, l.customer_name, l.mobile_number, l.product_interest, l.lead_source, l.stage, l.expected_annual_premium, l.actual_annual_premium ?? '', agentMap.get(l.agent_id) ?? '', doMap.get(l.do_id) ?? '', l.created_at.slice(0, 10)])
      );
    } else if (tab === 'agents') {
      downloadCsv(
        `leadtrack-report-agents-${dateTag}.csv`,
        ['Agent', 'DO', 'Total Leads', 'Issued', 'Lost', 'Stale', 'Conversion %', 'Issued Premium'],
        agentRows.map((r) => [r.agent, r.doName, r.total, r.issued, r.lost, r.stale, r.conversion, r.issuedPremium])
      );
    } else if (tab === 'targets') {
      downloadCsv(
        `leadtrack-report-targets-${dateTag}.csv`,
        ['Agent', 'DO', 'Period', 'Target Policies', 'Issued Policies', 'Policy Achievement %', 'Target Premium', 'Actual Issued Premium', 'Premium Achievement %'],
        targetRows.map((t) => [t.agent_name, t.do_name, `${MONTHS.find((m) => m.value === t.month)?.label} ${t.year}`, t.target_policies, t.policies_issued, t.achievement_pct, t.target_premium, t.issued_premium, t.premium_achievement_pct])
      );
    } else if (tab === 'stages') {
      downloadCsv(
        `leadtrack-report-stages-${dateTag}.csv`,
        ['Stage', 'Count', 'Share %', 'Pipeline Premium'],
        stageRows.map((r) => [r.stage, r.count, r.share, r.premium])
      );
    } else if (tab === 'conversion') {
      downloadCsv(
        `leadtrack-report-conversion-${dateTag}.csv`,
        ['Lead Source', 'Total Leads', 'Policies Issued', 'Conversion %'],
        sourceConversionRows.map((r) => [r.source, r.total, r.issued, r.conversion])
      );
    } else {
      downloadCsv(
        `leadtrack-report-stale-${dateTag}.csv`,
        ['Lead ID', 'Customer', 'Stage', 'Agent', 'Last Activity', 'Days Inactive'],
        staleRows.map((l) => [l.lead_code, l.customer_name, l.stage, agentMap.get(l.agent_id) ?? '', l.last_activity_at.slice(0, 10), daysSinceActivity(l.last_activity_at)])
      );
    }
    showToast(`Exported ${tab} report CSV`, 'success');
  };

  const tabs: { key: ReportTab; label: string }[] = [
    { key: 'leads', label: 'Lead Report' },
    { key: 'agents', label: 'Agent Performance' },
    { key: 'targets', label: 'Monthly Targets' },
    { key: 'stages', label: 'Stage-wise' },
    { key: 'conversion', label: 'Conversion by Source' },
    { key: 'stale', label: 'Stale Leads' }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Reports &amp; Analytics</h2>
          <p className="text-sm text-slate-500">All reports and CSV exports are strictly scoped to your authorized records.</p>
        </div>
        <button type="button" onClick={handleExport} disabled={currentRowCount === 0} className="btn-primary">
          <Download className="h-4 w-4" />
          Export Current CSV
        </button>
      </div>

      {/* Tabs */}
      <div className="thin-scroll flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.key ? 'bg-primary-800 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="input-field" title="From Date" />
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="input-field" title="To Date" />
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
            {data.dos.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
          </select>
        )}
        <select value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} className="input-field">
          <option value="">All Agents</option>
          {availableAgents.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
        </select>
        <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="input-field">
          <option value="">All Stages</option>
          {LEAD_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <div className="flex gap-2">
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="input-field flex-1">
            <option value="">All Sources</option>
            {data.leadSources.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
          <button
            type="button"
            title="Reset filters"
            onClick={() => {
              setDateFrom(''); setDateTo(''); setDoFilter(''); setAgentFilter(''); setStageFilter(''); setSourceFilter('');
            }}
            className="btn-secondary px-2.5"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Report Table */}
      {currentRowCount === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No matching records for this report"
          description="Try clearing or broadening your filters to inspect more records."
        />
      ) : (
      <div className="card overflow-hidden">
        <div className="thin-scroll overflow-x-auto">
          {tab === 'leads' && (
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Lead ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Expected Premium</th>
                  <th className="px-4 py-3">Actual Premium</th>
                  <th className="px-4 py-3">Agent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLeads.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{l.lead_code}</td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => navigate(`/leads/${l.id}`)} className="font-medium text-navy hover:text-primary-800 hover:underline">
                        {l.customer_name}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{l.product_interest}</td>
                    <td className="px-4 py-3 text-slate-600">{l.lead_source}</td>
                    <td className="px-4 py-3"><StageBadge stage={l.stage} /></td>
                    <td className="px-4 py-3 font-semibold text-navy">{formatCurrency(l.expected_annual_premium, currency)}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{l.actual_annual_premium == null ? '—' : formatCurrency(l.actual_annual_premium, currency)}</td>
                    <td className="px-4 py-3 text-slate-600">{agentMap.get(l.agent_id) ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'agents' && (
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">DO</th>
                  <th className="px-4 py-3">Total Leads</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Lost</th>
                  <th className="px-4 py-3">Stale</th>
                  <th className="px-4 py-3">Conversion</th>
                  <th className="px-4 py-3">Issued Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agentRows.map((r) => (
                  <tr key={r.agent}>
                    <td className="px-4 py-3 font-semibold text-navy">{r.agent}</td>
                    <td className="px-4 py-3 text-slate-600">{r.doName}</td>
                    <td className="px-4 py-3">{r.total}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{r.issued}</td>
                    <td className="px-4 py-3 text-red-600">{r.lost}</td>
                    <td className="px-4 py-3 text-amber-700">{r.stale}</td>
                    <td className="px-4 py-3 font-semibold text-primary-800">{r.conversion}%</td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(r.issuedPremium, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'targets' && (
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3">Target Policies</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Achievement</th>
                  <th className="px-4 py-3">Target Premium</th>
                  <th className="px-4 py-3">Actual Issued Premium</th>
                  <th className="px-4 py-3">Premium Achievement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {targetRows.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-semibold text-navy">{t.agent_name}</td>
                    <td className="px-4 py-3 text-slate-600">{MONTHS.find((m) => m.value === t.month)?.label} {t.year}</td>
                    <td className="px-4 py-3">{t.target_policies}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{t.policies_issued}</td>
                    <td className="px-4 py-3 font-bold text-primary-800">{t.achievement_pct}%</td>
                    <td className="px-4 py-3 text-slate-600">{formatCurrency(t.target_premium, currency)}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{formatCurrency(t.issued_premium, currency)}</td>
                    <td className="px-4 py-3 font-semibold text-primary-800">{t.premium_achievement_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'stages' && (
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Lead Count</th>
                  <th className="px-4 py-3">Share</th>
                  <th className="px-4 py-3">Total Expected Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stageRows.map((r) => (
                  <tr key={r.stage}>
                    <td className="px-4 py-3"><StageBadge stage={r.stage} /></td>
                    <td className="px-4 py-3 font-semibold">{r.count}</td>
                    <td className="px-4 py-3 text-slate-600">{r.share}%</td>
                    <td className="px-4 py-3 font-semibold text-navy">{formatCurrency(r.premium, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'conversion' && (
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Lead Source</th>
                  <th className="px-4 py-3">Total Leads</th>
                  <th className="px-4 py-3">Policies Issued</th>
                  <th className="px-4 py-3">Conversion Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sourceConversionRows.map((r) => (
                  <tr key={r.source}>
                    <td className="px-4 py-3 font-semibold text-navy">{r.source}</td>
                    <td className="px-4 py-3">{r.total}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-700">{r.issued}</td>
                    <td className="px-4 py-3 font-bold text-primary-800">{r.conversion}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'stale' && (
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Agent</th>
                  <th className="px-4 py-3">Last Activity</th>
                  <th className="px-4 py-3">Days Inactive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staleRows.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => navigate(`/leads/${l.id}`)} className="font-semibold text-navy hover:text-primary-800 hover:underline">
                        {l.customer_name}
                      </button>
                    </td>
                    <td className="px-4 py-3"><StageBadge stage={l.stage} /></td>
                    <td className="px-4 py-3 text-slate-600">{agentMap.get(l.agent_id) ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600">{l.last_activity_at.slice(0, 10)}</td>
                    <td className="px-4 py-3 font-bold text-amber-700">{daysSinceActivity(l.last_activity_at)} days</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
