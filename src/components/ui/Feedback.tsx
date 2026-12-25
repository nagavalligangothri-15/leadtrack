import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { STAGE_COLORS, MEETING_STATUS_STYLES } from '@/lib/constants';
import type { LeadStageName, MeetingStatus } from '@/types';

export function StageBadge({ stage }: { stage: string }) {
  const style = STAGE_COLORS[stage as LeadStageName] ?? STAGE_COLORS.New;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {stage}
    </span>
  );
}

export function MeetingStatusBadge({ status }: { status: MeetingStatus }) {
  const style = MEETING_STATUS_STYLES[status] ?? MEETING_STATUS_STYLES.Pending;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style}`}>
      {status}
    </span>
  );
}

export function StatCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'default',
  onClick
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  tone?: 'default' | 'emerald' | 'amber' | 'red' | 'sky' | 'highlight';
  onClick?: () => void;
}) {
  const toneStyles: Record<typeof tone, string> = {
    default: 'bg-primary-50 text-primary-800',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    sky: 'bg-sky-50 text-sky-700',
    highlight: 'bg-amber-200 text-amber-950'
  };

  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`card flex items-start justify-between gap-3 p-5 text-left transition-all ${
        onClick ? 'cursor-pointer hover:border-primary-300 hover:shadow-md' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-2 text-2xl font-bold tracking-tight text-navy">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneStyles[tone]}`}>
        {icon}
      </div>
    </Wrapper>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const safeVal = Number.isFinite(value) ? Math.max(0, value) : 0;
  const clamped = Math.min(100, safeVal);
  const color =
    safeVal >= 100
      ? 'bg-emerald-600'
      : safeVal >= 60
        ? 'bg-primary-600'
        : safeVal >= 30
          ? 'bg-amber-500'
          : 'bg-red-500';

  return (
    <div className="w-full">
      {label !== undefined && (
        <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600">
          <span>{label}</span>
          <span>{safeVal.toFixed(1)}%</span>
        </div>
      )}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-navy">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center justify-center p-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertCircle className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-navy">Something went wrong</h3>
      <p className="mt-1 max-w-md text-sm text-slate-600">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-5">
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="card h-28 p-5">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-16 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card h-72 bg-slate-100/70" />
        <div className="card h-72 bg-slate-100/70" />
      </div>
    </div>
  );
}
