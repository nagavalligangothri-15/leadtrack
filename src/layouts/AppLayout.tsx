import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Kanban,
  Target,
  CalendarClock,
  AlertTriangle,
  BarChart3,
  UserCog,
  UsersRound,
  Layers,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  ChevronDown,
  Download,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/contexts/DataContext';
import { useToast } from '@/contexts/ToastContext';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { ROLE_BADGE_STYLES, ROLE_LABELS } from '@/lib/constants';
import { isFollowUpDue, isLeadStale } from '@/utils/calculations';
import type { UserRole } from '@/types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  badge?: number;
}

export function AppLayout() {
  const { user, isDemoMode, signOut } = useAuth();
  const { data, refresh, resetDemoData } = useData();
  const { showToast } = useToast();
  const { canInstall, promptInstall } = usePWAInstall();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const staleThreshold = data?.settings.stale_threshold_days ?? 14;

  const counts = useMemo(() => {
    if (!data) return { stale: 0, followUps: 0, pendingMeetings: 0 };
    const stale = data.leads.filter((l) => isLeadStale(l, staleThreshold)).length;
    const followUps = data.leads.filter(
      (l) => !l.is_archived && l.stage !== 'Policy Issued' && l.stage !== 'Lost' && isFollowUpDue(l.next_follow_up_date)
    ).length;
    const pendingMeetings = data.meetings.filter((m) => m.status === 'Pending').length;
    return { stale, followUps, pendingMeetings };
  }, [data, staleThreshold]);

  const navItems: NavItem[] = [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard, roles: ['master_admin', 'do', 'agent'] },
    { label: 'Leads', to: '/leads', icon: Users, roles: ['master_admin', 'do', 'agent'] },
    { label: 'Pipeline', to: '/pipeline', icon: Kanban, roles: ['master_admin', 'do', 'agent'] },
    { label: 'Targets', to: '/targets', icon: Target, roles: ['master_admin', 'do', 'agent'] },
    {
      label: 'Meetings',
      to: '/meetings',
      icon: CalendarClock,
      roles: ['master_admin', 'do', 'agent'],
      badge: counts.pendingMeetings || undefined
    },
    {
      label: 'Stale Leads',
      to: '/stale-leads',
      icon: AlertTriangle,
      roles: ['master_admin', 'do', 'agent'],
      badge: counts.stale || undefined
    },
    { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['master_admin', 'do'] },
    { label: 'Agents', to: '/agents', icon: UsersRound, roles: ['master_admin', 'do'] },
    { label: 'Dev Officers', to: '/dos', icon: UserCog, roles: ['master_admin'] },
    { label: 'Master Data', to: '/master-data', icon: Layers, roles: ['master_admin'] },
    { label: 'Settings', to: '/settings', icon: Settings, roles: ['master_admin'] }
  ];

  const visibleNav = navItems.filter((item) => user && item.roles.includes(user.role));

  const pageTitle = useMemo(() => {
    const path = location.pathname;
    if (path === '/') return 'Dashboard';
    if (path.startsWith('/leads/')) return 'Lead Details';
    const match = navItems.find((n) => n.to !== '/' && path.startsWith(n.to));
    return match?.label ?? 'LeadTrack';
  }, [location.pathname]);

  const totalNotifs = counts.stale + counts.followUps + counts.pendingMeetings;

  const handleLogout = async () => {
    await signOut();
    showToast('Signed out successfully', 'info');
    navigate('/login');
  };

  const handleResetDemo = async () => {
    await resetDemoData();
    setProfileOpen(false);
    showToast('Demo data reset to defaults', 'success');
  };

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-forest-700 text-white shadow-sm'
                  : 'text-emerald-50/85 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.badge !== undefined && (
              <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-100">
                {item.badge}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-forest-900 text-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-bold tracking-tight">LeadTrack</p>
            <p className="truncate text-[11px] text-emerald-200/75">Insurance Sales CRM</p>
          </div>
        </div>
        {renderNavLinks()}
        <div className="border-t border-white/10 p-4">
          {canInstall && (
            <button
              type="button"
              onClick={promptInstall}
              className="mb-3 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-600"
            >
              <Download className="h-4 w-4" />
              Install App
            </button>
          )}
          <div className="rounded-lg bg-white/5 px-3 py-2.5 text-xs text-emerald-100/80">
            <p className="font-semibold text-white">{user ? ROLE_LABELS[user.role] : ''}</p>
            <p className="mt-0.5 truncate text-[11px] text-emerald-200/70">{user?.email}</p>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-forest-900 text-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <span className="text-base font-bold">LeadTrack</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-emerald-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(() => setMobileMenuOpen(false))}
            {canInstall && (
              <div className="p-4 pt-0">
                <button
                  type="button"
                  onClick={promptInstall}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-white"
                >
                  <Download className="h-4 w-4" />
                  Install App
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-navy">{pageTitle}</h1>
            </div>
            {isDemoMode ? (
              <span
                title="Supabase env vars not set. Running with local fictional data persisted in browser storage."
                className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 sm:px-2.5 sm:text-[11px]"
              >
                <span className="sm:hidden">Demo</span>
                <span className="hidden sm:inline">Local Demo Mode</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 sm:px-2.5 sm:text-[11px]">
                <span className="sm:hidden">Live</span>
                <span className="hidden sm:inline">Supabase Connected</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refresh().then(() => showToast('Data refreshed', 'info'))}
              title="Refresh data"
              aria-label="Refresh data"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-navy"
            >
              <RefreshCw className="h-[18px] w-[18px]" />
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-navy"
              >
                <Bell className="h-5 w-5" />
                {totalNotifs > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-600 px-1 text-[10px] font-bold text-white">
                    {totalNotifs > 9 ? '9+' : totalNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setNotifOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-dropdown">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <p className="text-sm font-semibold text-navy">Action Alerts</p>
                    </div>
                    <div className="divide-y divide-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/stale-leads');
                        }}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-slate-50"
                      >
                        <span className="text-slate-700">Stale Leads ({staleThreshold}+ days)</span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                          {counts.stale}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/leads');
                        }}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-slate-50"
                      >
                        <span className="text-slate-700">Follow-ups Due / Overdue</span>
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-800">
                          {counts.followUps}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          navigate('/meetings');
                        }}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-slate-50"
                      >
                        <span className="text-slate-700">Pending Meetings</span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          {counts.pendingMeetings}
                        </span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-slate-50"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-800 text-xs font-bold text-white">
                  {user?.full_name.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden min-w-0 sm:block">
                  <p className="max-w-[130px] truncate text-xs font-semibold text-navy">{user?.full_name}</p>
                  <p className="text-[10px] text-slate-500">{user ? ROLE_LABELS[user.role] : ''}</p>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {profileOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                  <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-dropdown">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <p className="truncate text-sm font-semibold text-navy">{user?.full_name}</p>
                      <p className="truncate text-xs text-slate-500">{user?.email}</p>
                      {user && (
                        <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${ROLE_BADGE_STYLES[user.role]}`}>
                          {ROLE_LABELS[user.role]}
                        </span>
                      )}
                    </div>
                    <div className="p-1.5">
                      {isDemoMode && (
                        <button
                          type="button"
                          onClick={handleResetDemo}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                        >
                          <RefreshCw className="h-4 w-4" />
                          Reset Demo Data
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
