import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserCog,
  TrendingUp,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  CalendarClock,
  Clock,
  FileText,
  Target as TargetIcon,
  ArrowRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { format, parseISO, subMonths } from 'date-fns';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { LEAD_STAGES, STAGE_COLORS } from '@/lib/constants';
import {
  daysSinceActivity,
  enrichTargetsWithProgress,
  formatCurrency,
  isFollowUpDue,
  isLeadStale,
  safePercent
} from '@/utils/calculations';
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  MeetingStatusBadge,
  ProgressBar,
  StageBadge,
  StatCard
} from '@/components/ui/Feedback';

export function DashboardPage() {
  const { user } = useAuth();
  const { data, loading, error, refresh } = useData();
  const navigate = useNavigate();

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const metrics = useMemo(() => {
    if (!data) return null;
    const activeLeads = data.leads.filter((l) => !l.is_archived);
    const threshold = data.settings.stale_threshold_days || 14;
    const totalLeads = activeLeads.length;
    const newLeads = activeLeads.filter((l) => l.stage === 'New').length;
    const contactedLeads = activeLeads.filter((l) => l.stage === 'Contacted').length;
    const proposals = activeLeads.filter((l) => l.stage === 'Proposal Submitted').length;
    const policiesIssued = activeLeads.filter((l) => l.stage === 'Policy Issued').length;
    const lostLeads = activeLeads.filter((l) => l.stage === 'Lost').length;
    const conversionRate = safePercent(policiesIssued, totalLeads, 1);

    const staleLeads = activeLeads
      .filter((l) => isLeadStale(l, threshold, now))
      .sort((a, b) => daysSinceActivity(b.last_activity_at, now) - daysSinceActivity(a.last_activity_at, now));

    const followUpsDue = activeLeads
      .filter((l) => l.stage !== 'Policy Issued' && l.stage !== 'Lost' && isFollowUpDue(l.next_follow_up_date, now))
      .sort((a, b) => (a.next_follow_up_date ?? '').localeCompare(b.next_follow_up_date ?? ''));

    const stageDistribution = LEAD_STAGES.map((stage) => ({
      name: stage,
      value: activeLeads.filter((l) => l.stage === stage).length,
      color: STAGE_COLORS[stage].hex
    })).filter((s) => s.value > 0);

    // Monthly performance over last 6 months from actual database created_at / policy_issued_at
    const monthlyPerformance = Array.from({ length: 6 }, (_, i) => {
      const d = subMonths(now, 5 - i);
      const m = d.getMonth() + 1;
      const y = d.getFullYear();
      const createdCount = activeLeads.filter((l) => {
        const dt = parseISO(l.created_at);
        return dt.getMonth() + 1 === m && dt.getFullYear() === y;
      }).length;
      const issuedCount = activeLeads.filter((l) => {
        if (l.stage !== 'Policy Issued' || !l.policy_issued_at) return false;
        const dt = parseISO(l.policy_issued_at);
        return dt.getMonth() + 1 === m && dt.getFullYear() === y;
      }).length;
      return {
        month: format(d, 'MMM yy'),
        Leads: createdCount,
        Issued: issuedCount
      };
    });

    const enrichedTargets = enrichTargetsWithProgress(
      data.targets.filter((t) => t.month === currentMonth && t.year === currentYear),
      data.leads,
      data.agents,
      data.dos
    );

    const totalTargetPolicies = enrichedTargets.reduce((sum, t) => sum + t.target_policies, 0);
    const totalActualPolicies = enrichedTargets.reduce((sum, t) => sum + t.policies_issued, 0);
    const totalTargetPremium = enrichedTargets.reduce((sum, t) => sum + t.target_premium, 0);
    const totalActualPremium = enrichedTargets.reduce((sum, t) => sum + t.issued_premium, 0);
    const targetAchievementPct = safePercent(totalActualPolicies, totalTargetPolicies, 1);
    const premiumAchievementPct = safePercent(totalActualPremium, totalTargetPremium, 1);

    const agentPerformance = data.agents.map((ag) => {
      const agLeads = activeLeads.filter((l) => l.agent_id === ag.id);
      const issued = agLeads.filter((l) => l.stage === 'Policy Issued').length;
      const agTarget = enrichedTargets.find((t) => t.agent_id === ag.id);
      return {
        id: ag.id,
        name: ag.full_name,
        totalLeads: agLeads.length,
        issued,
        conversion: safePercent(issued, agLeads.length, 1),
        target: agTarget?.target_policies ?? 0,
        actualPeriod: agTarget?.policies_issued ?? 0,
        achievement: agTarget?.achievement_pct ?? 0,
        staleCount: agLeads.filter((l) => isLeadStale(l, threshold, now)).length
      };
    });

    const teamPerformance = data.dos.map((dOfficer) => {
      const teamLeads = activeLeads.filter((l) => l.do_id === dOfficer.id);
      const issued = teamLeads.filter((l) => l.stage === 'Policy Issued').length;
      return {
        name: dOfficer.full_name,
        Leads: teamLeads.length,
        Issued: issued,
        conversion: safePercent(issued, teamLeads.length, 1),
        agents: data.agents.filter((a) => a.do_id === dOfficer.id).length
      };
    });

    const upcomingMeetings = data.meetings
      .filter((m) => m.status === 'Pending' || m.status === 'Accepted' || m.status === 'Rescheduled')
      .sort((a, b) => a.preferred_at.localeCompare(b.preferred_at));

    const recentActivities = [
      ...data.stageHistory.map((h) => ({
        id: `sh-${h.id}`,
        date: h.changed_at,
        title: `Stage changed to ${h.new_stage}`,
        subtitle: `${data.leads.find((l) => l.id === h.lead_id)?.customer_name ?? 'Lead'} · ${h.changed_by_name ?? 'System'}`,
        leadId: h.lead_id
      })),
      ...data.visits.map((v) => ({
        id: `vs-${v.id}`,
        date: v.visit_date,
        title: `Customer Visit: ${v.outcome}`,
        subtitle: `${data.leads.find((l) => l.id === v.lead_id)?.customer_name ?? 'Lead'} · ${v.created_by_name ?? 'Agent'}`,
        leadId: v.lead_id
      })),
      ...data.leadNotes.map((n) => ({
        id: `ln-${n.id}`,
        date: n.created_at,
        title: `Note added`,
        subtitle: `${data.leads.find((l) => l.id === n.lead_id)?.customer_name ?? 'Lead'} · ${n.content.slice(0, 60)}`,
        leadId: n.lead_id
      }))
    ]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 7);

    const totalIssuedPremium = activeLeads
      .filter((l) => l.stage === 'Policy Issued')
      .reduce((sum, l) => sum + (Number(l.actual_annual_premium) || 0), 0);

    return {
      threshold,
      totalLeads,
      newLeads,
      contactedLeads,
      proposals,
      policiesIssued,
      lostLeads,
      conversionRate,
      staleLeads,
      followUpsDue,
      stageDistribution,
      monthlyPerformance,
      enrichedTargets,
      totalTargetPolicies,
      totalActualPolicies,
      targetAchievementPct,
      totalTargetPremium,
      totalActualPremium,
      premiumAchievementPct,
      agentPerformance,
      teamPerformance,
      upcomingMeetings,
      recentActivities,
      totalIssuedPremium
    };
  }, [data, currentMonth, currentYear]);

  if (loading && !data) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={refresh} />;
  if (!data || !metrics || !user) return null;

  const currency = data.settings.currency_symbol;
  const agentMap = new Map(data.agents.map((a) => [a.id, a.full_name]));

  // ---------------- MASTER ADMIN DASHBOARD ----------------
  if (user.role === 'master_admin') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-navy">Organization Overview</h2>
            <p className="text-sm text-slate-500">
              Live system metrics across {data.dos.length} Development Officers and {data.agents.length} Agents.
            </p>
          </div>
          <button type="button" onClick={() => navigate('/reports')} className="btn-primary">
            View Reports
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Total DOs" value={data.dos.length} icon={<UserCog className="h-5 w-5" />} onClick={() => navigate('/dos')} />
          <StatCard label="Total Agents" value={data.agents.length} icon={<Users className="h-5 w-5" />} onClick={() => navigate('/agents')} />
          <StatCard label="Total Leads" value={metrics.totalLeads} icon={<FileText className="h-5 w-5" />} tone="sky" onClick={() => navigate('/leads')} />
          <StatCard label="Policies Issued" value={metrics.policiesIssued} subtitle={formatCurrency(metrics.totalIssuedPremium, currency)} icon={<CheckCircle2 className="h-5 w-5" />} tone="emerald" />
          <StatCard label="Lost Leads" value={metrics.lostLeads} icon={<XCircle className="h-5 w-5" />} tone="red" />
          <StatCard label="Conversion Rate" value={`${metrics.conversionRate}%`} subtitle={`${metrics.staleLeads.length} stale leads`} icon={<TrendingUp className="h-5 w-5" />} tone="highlight" />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card p-5">
            <h3 className="text-base font-semibold text-navy">Monthly Performance (Last 6 Months)</h3>
            <p className="mb-4 text-xs text-slate-500">New leads created vs policies issued</p>
            {metrics.totalLeads === 0 ? (
              <EmptyState icon={<FileText className="h-6 w-6" />} title="No performance data yet" description="Leads and issued policies will populate this chart automatically." />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.monthlyPerformance}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Leads" fill="#0284C7" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Issued" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="card p-5">
            <h3 className="text-base font-semibold text-navy">Lead Stage Distribution</h3>
            <p className="mb-4 text-xs text-slate-500">Current active leads across pipeline stages</p>
            {metrics.stageDistribution.length === 0 ? (
              <EmptyState icon={<FileText className="h-6 w-6" />} title="No leads yet" description="Create leads to see stage distribution." />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={metrics.stageDistribution} dataKey="value" nameKey="name" innerRadius={55} outerRadius={92} paddingAngle={2}>
                      {metrics.stageDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-navy">Organization Target vs Actual ({format(now, 'MMMM yyyy')})</h3>
              <p className="text-xs text-slate-500">Combined monthly progress across all Development Officer teams</p>
            </div>
            <span className="text-sm font-bold text-primary-800">
              {metrics.totalActualPolicies} / {metrics.totalTargetPolicies} Policies ({metrics.targetAchievementPct}%)
            </span>
          </div>
          <ProgressBar value={metrics.targetAchievementPct} />
          <p className="mt-3 text-xs font-medium text-slate-600">
            Actual premium: {formatCurrency(metrics.totalActualPremium, currency)} / {formatCurrency(metrics.totalTargetPremium, currency)} ({metrics.premiumAchievementPct}%)
          </p>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-base font-semibold text-navy">Team Performance by Development Officer</h3>
            <button type="button" onClick={() => navigate('/dos')} className="text-xs font-semibold text-primary-700 hover:underline">
              Manage DOs
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Development Officer</th>
                  <th className="px-5 py-3">Agents</th>
                  <th className="px-5 py-3">Total Leads</th>
                  <th className="px-5 py-3">Policies Issued</th>
                  <th className="px-5 py-3">Conversion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.teamPerformance.map((team) => (
                  <tr key={team.name} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-navy">{team.name}</td>
                    <td className="px-5 py-3.5 text-slate-600">{team.agents}</td>
                    <td className="px-5 py-3.5 text-slate-600">{team.Leads}</td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-700">{team.Issued}</td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-800">
                        {team.conversion}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- DEVELOPMENT OFFICER DASHBOARD ----------------
  if (user.role === 'do') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-navy">Team Dashboard</h2>
            <p className="text-sm text-slate-500">Scoped strictly to your assigned agents and team leads.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => navigate('/targets')} className="btn-secondary">
              Manage Targets
            </button>
            <button type="button" onClick={() => navigate('/leads')} className="btn-primary">
              View Team Leads
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard label="Team Agents" value={data.agents.length} icon={<Users className="h-5 w-5" />} onClick={() => navigate('/agents')} />
          <StatCard label="Team Leads" value={metrics.totalLeads} icon={<FileText className="h-5 w-5" />} tone="sky" onClick={() => navigate('/leads')} />
          <StatCard label="New Leads" value={metrics.newLeads} subtitle={`${metrics.contactedLeads} contacted`} icon={<Clock className="h-5 w-5" />} />
          <StatCard label="Policies Issued" value={metrics.policiesIssued} icon={<CheckCircle2 className="h-5 w-5" />} tone="emerald" />
          <StatCard label="Stale Leads" value={metrics.staleLeads.length} subtitle={`>${metrics.threshold}d inactive`} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" onClick={() => navigate('/stale-leads')} />
        </div>

        <div className="card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-navy">Team Target vs Actual ({format(now, 'MMMM yyyy')})</h3>
              <p className="text-xs text-slate-500">Counts only unique active team leads in Policy Issued stage</p>
            </div>
            <span className="text-sm font-bold text-primary-800">
              {metrics.totalActualPolicies} / {metrics.totalTargetPolicies} Policies ({metrics.targetAchievementPct}%)
            </span>
          </div>
          <ProgressBar value={metrics.targetAchievementPct} />
          <p className="mt-3 text-xs font-medium text-slate-600">
            Actual premium: {formatCurrency(metrics.totalActualPremium, currency)} / {formatCurrency(metrics.totalTargetPremium, currency)} ({metrics.premiumAchievementPct}%)
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-navy">Agent Performance</h3>
                <p className="text-xs text-slate-500">Current month target progress and conversion rates</p>
              </div>
              <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800">
                Team Target: {metrics.totalActualPolicies}/{metrics.totalTargetPolicies} ({metrics.targetAchievementPct}%)
              </span>
            </div>
            <div className="space-y-4">
              {metrics.agentPerformance.length === 0 ? (
                <p className="text-sm text-slate-500">No agents in your team yet.</p>
              ) : (
                metrics.agentPerformance.map((ag) => (
                  <div key={ag.id} className="rounded-lg border border-slate-100 p-3.5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-navy">{ag.name}</p>
                        <p className="text-xs text-slate-500">
                          {ag.totalLeads} leads · {ag.issued} issued · {ag.staleCount} stale · {ag.conversion}% conv.
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-primary-800">
                        {ag.actualPeriod} / {ag.target} target policies
                      </span>
                    </div>
                    <ProgressBar value={ag.achievement} />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-navy">Upcoming Meetings</h3>
              <button type="button" onClick={() => navigate('/meetings')} className="text-xs font-semibold text-primary-700 hover:underline">
                View All
              </button>
            </div>
            {metrics.upcomingMeetings.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No pending or scheduled meetings.</p>
            ) : (
              <div className="space-y-3">
                {metrics.upcomingMeetings.slice(0, 4).map((m) => (
                  <div key={m.id} className="rounded-lg border border-slate-100 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-navy">{m.purpose}</p>
                      <MeetingStatusBadge status={m.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {agentMap.get(m.agent_id) ?? 'Agent'} · {format(parseISO(m.rescheduled_at ?? m.preferred_at), 'dd MMM, h:mm a')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="text-base font-semibold text-navy">Stale Leads Requiring Attention</h3>
            <button type="button" onClick={() => navigate('/stale-leads')} className="text-xs font-semibold text-primary-700 hover:underline">
              Open Stale Report
            </button>
          </div>
          {metrics.staleLeads.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">All active leads have recent activity.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Agent</th>
                    <th className="px-5 py-3">Stage</th>
                    <th className="px-5 py-3">Inactive Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {metrics.staleLeads.slice(0, 5).map((lead) => (
                    <tr key={lead.id} onClick={() => navigate(`/leads/${lead.id}`)} className="cursor-pointer hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-navy">{lead.customer_name}</td>
                      <td className="px-5 py-3 text-slate-600">{agentMap.get(lead.agent_id) ?? '—'}</td>
                      <td className="px-5 py-3"><StageBadge stage={lead.stage} /></td>
                      <td className="px-5 py-3 font-semibold text-amber-700">{daysSinceActivity(lead.last_activity_at)} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- AGENT DASHBOARD ----------------
  const myTarget = metrics.enrichedTargets[0];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Welcome, {user.full_name}</h2>
          <p className="text-sm text-slate-500">Track your leads, follow-ups, visits, and monthly target.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/meetings')} className="btn-secondary">
            Request Meeting
          </button>
          <button type="button" onClick={() => navigate('/leads')} className="btn-primary">
            My Leads
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="My Total Leads" value={metrics.totalLeads} icon={<Users className="h-5 w-5" />} onClick={() => navigate('/leads')} />
        <StatCard label="New Leads" value={metrics.newLeads} icon={<Clock className="h-5 w-5" />} tone="sky" />
        <StatCard label="Follow-ups Due" value={metrics.followUpsDue.length} icon={<AlertTriangle className="h-5 w-5" />} tone="amber" />
        <StatCard label="Meetings" value={metrics.upcomingMeetings.length} icon={<CalendarClock className="h-5 w-5" />} onClick={() => navigate('/meetings')} />
        <StatCard label="Proposals" value={metrics.proposals} icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Policies Issued" value={metrics.policiesIssued} icon={<CheckCircle2 className="h-5 w-5" />} tone="emerald" />
      </div>

      {metrics.staleLeads.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 border-l-4 border-l-yellow-400 bg-amber-200 px-4 py-3 text-sm text-slate-900">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 text-amber-950" />
            You have {metrics.staleLeads.length} stale lead(s) inactive for {metrics.threshold}+ days.
          </span>
          <button type="button" onClick={() => navigate('/stale-leads')} className="text-xs font-semibold text-slate-900 underline hover:text-amber-950">
            Review Stale Leads
          </button>
        </div>
      )}

      <div className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-800">
              <TargetIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-navy">Monthly Target vs Actual</h3>
              <p className="text-xs text-slate-500">
                {format(now, 'MMMM yyyy')} · Counts only unique leads currently in Policy Issued stage
              </p>
            </div>
          </div>
          {myTarget && (
            <span className="text-sm font-bold text-primary-800">
              {myTarget.policies_issued} / {myTarget.target_policies} Policies
            </span>
          )}
        </div>
        {myTarget ? (
          <>
            <ProgressBar value={myTarget.achievement_pct} label="Policy achievement" />
            <div className="mt-3">
              <ProgressBar
                value={myTarget.premium_achievement_pct}
                label={`Actual premium: ${formatCurrency(myTarget.issued_premium, currency)} / ${formatCurrency(myTarget.target_premium, currency)}`}
              />
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-500">No monthly target assigned yet for {format(now, 'MMMM yyyy')}.</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 text-base font-semibold text-navy">Upcoming / Overdue Follow-ups</h3>
          {metrics.followUpsDue.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">All caught up! No follow-ups due right now.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {metrics.followUpsDue.slice(0, 6).map((lead) => (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => navigate(`/leads/${lead.id}`)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy">{lead.customer_name}</p>
                    <p className="text-xs text-slate-500">{lead.product_interest} · {lead.mobile_number}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <StageBadge stage={lead.stage} />
                    <p className="mt-1 text-xs font-medium text-amber-700">{lead.next_follow_up_date}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h3 className="mb-3 text-base font-semibold text-navy">Recent Activities</h3>
          {metrics.recentActivities.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No recent activities recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {metrics.recentActivities.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => navigate(`/leads/${act.leadId}`)}
                  className="block w-full rounded-lg border border-slate-100 p-3 text-left hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-navy">{act.title}</p>
                    <span className="text-[11px] text-slate-400">{format(parseISO(act.date), 'dd MMM')}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{act.subtitle}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
