import type { LeadStageName, MeetingStatus, UserRole } from '@/types';

export const LEAD_STAGES: LeadStageName[] = [
  'New',
  'Contacted',
  'Met',
  'Canvassing',
  'DO Meeting',
  'Proposal Submitted',
  'Policy Issued',
  'Lost'
];

export const STAGE_COLORS: Record<LeadStageName, { badge: string; dot: string; border: string; hex: string }> = {
  New: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-500',
    border: 'border-t-slate-500',
    hex: '#64748B'
  },
  Contacted: {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
    border: 'border-t-sky-500',
    hex: '#0284C7'
  },
  Met: {
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dot: 'bg-indigo-500',
    border: 'border-t-indigo-500',
    hex: '#4F46E5'
  },
  Canvassing: {
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
    dot: 'bg-violet-500',
    border: 'border-t-violet-500',
    hex: '#7C3AED'
  },
  'DO Meeting': {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    border: 'border-t-amber-500',
    hex: '#D97706'
  },
  'Proposal Submitted': {
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-500',
    border: 'border-t-teal-500',
    hex: '#0D9488'
  },
  'Policy Issued': {
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
    border: 'border-t-emerald-600',
    hex: '#059669'
  },
  Lost: {
    badge: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-500',
    border: 'border-t-red-500',
    hex: '#DC2626'
  }
};

export const MEETING_STATUS_STYLES: Record<MeetingStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Rejected: 'bg-red-50 text-red-700 border-red-200',
  Rescheduled: 'bg-sky-50 text-sky-700 border-sky-200',
  Completed: 'bg-slate-100 text-slate-700 border-slate-300'
};

export const ROLE_LABELS: Record<UserRole, string> = {
  master_admin: 'Master Admin',
  do: 'Development Officer',
  agent: 'Agent'
};

export const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  master_admin: 'bg-forest-800 text-white',
  do: 'bg-emerald-100 text-forest-800',
  agent: 'bg-slate-100 text-slate-700'
};

export const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' }
];

export const DEFAULT_STALE_DAYS = 14;
