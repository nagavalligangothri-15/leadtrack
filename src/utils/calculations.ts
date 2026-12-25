import { differenceInCalendarDays, isBefore, isSameDay, parseISO, startOfDay } from 'date-fns';
import type {
  Agent,
  DevelopmentOfficer,
  Lead,
  Profile,
  Target,
  TargetWithProgress
} from '@/types';
import { DEFAULT_STALE_DAYS } from '@/lib/constants';

/**
 * Safely compute percentage without NaN, Infinity, or negative division bugs.
 */
export function safePercent(numerator: number, denominator: number, decimals = 1): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  const factor = 10 ** decimals;
  return Math.round((numerator / denominator) * 100 * factor) / factor;
}

/**
 * Determines whether a lead is stale.
 * Rule: No meaningful activity for >= thresholdDays (default 14 days).
 * Policy Issued and Lost leads are NEVER marked as stale.
 */
export function isLeadStale(
  lead: Pick<Lead, 'stage' | 'is_archived' | 'last_activity_at'>,
  thresholdDays: number = DEFAULT_STALE_DAYS,
  now: Date = new Date()
): boolean {
  if (lead.is_archived) return false;
  if (lead.stage === 'Policy Issued' || lead.stage === 'Lost') return false;
  const lastActivity = parseISO(lead.last_activity_at);
  if (Number.isNaN(lastActivity.getTime())) return false;
  const daysInactive = differenceInCalendarDays(startOfDay(now), startOfDay(lastActivity));
  return daysInactive >= thresholdDays;
}

export function daysSinceActivity(lastActivityAt: string, now: Date = new Date()): number {
  const parsed = parseISO(lastActivityAt);
  if (Number.isNaN(parsed.getTime())) return 0;
  return Math.max(0, differenceInCalendarDays(startOfDay(now), startOfDay(parsed)));
}

export function isFollowUpDue(nextFollowUpDate?: string | null, now: Date = new Date()): boolean {
  if (!nextFollowUpDate) return false;
  const parsed = parseISO(nextFollowUpDate);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = startOfDay(now);
  const due = startOfDay(parsed);
  return isSameDay(due, today) || isBefore(due, today);
}

/**
 * Computes actual policies issued for a given agent & month/year strictly
 * from unique non-archived leads currently in the 'Policy Issued' stage.
 * Moving a lead away from 'Policy Issued' automatically reduces the count.
 */
export function computeIssuedPoliciesForPeriod(
  leads: Lead[],
  agentId: string,
  month: number,
  year: number
): { count: number; premium: number } {
  const uniqueIds = new Set<string>();
  let premium = 0;

  for (const lead of leads) {
    if (lead.is_archived) continue;
    if (lead.agent_id !== agentId) continue;
    if (lead.stage !== 'Policy Issued') continue;
    if (!lead.policy_issued_at) continue;
    const issuedDate = parseISO(lead.policy_issued_at);
    if (Number.isNaN(issuedDate.getTime())) continue;
    if (issuedDate.getMonth() + 1 === month && issuedDate.getFullYear() === year) {
      if (!uniqueIds.has(lead.id)) {
        uniqueIds.add(lead.id);
        premium += Number(lead.actual_annual_premium) || 0;
      }
    }
  }

  return { count: uniqueIds.size, premium };
}

export function enrichTargetsWithProgress(
  targets: Target[],
  leads: Lead[],
  agents: Agent[],
  dos: DevelopmentOfficer[]
): TargetWithProgress[] {
  const agentMap = new Map(agents.map((a) => [a.id, a]));
  const doMap = new Map(dos.map((d) => [d.id, d]));

  return targets.map((t) => {
    const issued = computeIssuedPoliciesForPeriod(leads, t.agent_id, t.month, t.year);
    return {
      ...t,
      policies_issued: issued.count,
      issued_premium: issued.premium,
      achievement_pct: safePercent(issued.count, t.target_policies, 1),
      premium_achievement_pct: safePercent(issued.premium, t.target_premium, 1),
      agent_name: agentMap.get(t.agent_id)?.full_name ?? 'Unknown Agent',
      do_name: doMap.get(t.do_id)?.full_name ?? 'Unknown DO'
    };
  });
}

/**
 * RBAC scope filters used by client-side demo store & defense-in-depth UI checks.
 * Live Supabase mode enforces the exact same rules inside PostgreSQL RLS policies.
 */
export function canUserAccessLead(user: Profile | null, lead: Lead): boolean {
  if (!user || !user.is_active) return false;
  if (user.role === 'master_admin') return true;
  if (user.role === 'do') return Boolean(user.do_id && lead.do_id === user.do_id);
  if (user.role === 'agent') return Boolean(user.agent_id && lead.agent_id === user.agent_id);
  return false;
}

export function canUserArchiveLead(user: Profile | null, lead: Lead): boolean {
  if (!user || !user.is_active) return false;
  if (user.role === 'master_admin') return true;
  if (user.role === 'do') return Boolean(user.do_id && lead.do_id === user.do_id);
  return false;
}

export function canUserManageTeam(user: Profile | null): boolean {
  return Boolean(user && user.is_active && (user.role === 'master_admin' || user.role === 'do'));
}

export function canUserManageAdmin(user: Profile | null): boolean {
  return Boolean(user && user.is_active && user.role === 'master_admin');
}

export function formatCurrency(amount: number, symbol = '₹'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${safeAmount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Prevent CSV formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(','))
  ];
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
