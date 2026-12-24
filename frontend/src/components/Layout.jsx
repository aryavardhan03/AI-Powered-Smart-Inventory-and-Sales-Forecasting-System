import PendingApprovalsBell from './PendingApprovalsBell';
import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  Receipt,
  History,
  AlertTriangle,
  TrendingUp,
  Sparkles,
  Upload,
  FileText,
  BarChart3,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import CommandPalette from './CommandPalette';
import DatasetSwitcher from './DatasetSwitcher';
import { useDataset } from '../context/DatasetContext';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, accent: 'text-emerald-400' },
      { to: '/analytics', label: 'Analytics', icon: BarChart3, accent: 'text-sky-400' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/products', label: 'Products', icon: Package, accent: 'text-sky-300' },
      { to: '/inventory', label: 'Inventory', icon: Boxes, accent: 'text-emerald-300' },
      { to: '/sales/new', label: 'New Sale', icon: Receipt, accent: 'text-emerald-400' },
      { to: '/sales', label: 'Sales History', icon: History, end: true, accent: 'text-slate-300' },
      { to: '/alerts', label: 'Stock Alerts', icon: AlertTriangle, accent: 'text-amber-400' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/forecasting', label: 'Forecasting', icon: TrendingUp, accent: 'text-violet-400' },
      { to: '/assistant', label: 'AI Assistant', icon: Sparkles, accent: 'text-violet-300' },
      { to: '/upload', label: 'Data Upload', icon: Upload, accent: 'text-sky-400' },
      { to: '/reports', label: 'Reports', icon: FileText, accent: 'text-slate-300' },
    ],
  },
];

const TEAM_CREDITS = [
  { name: 'Aryavardhan', role: 'Frontend & Repository', handle: 'aryavardhan03' },
  { name: 'Devansh', role: 'Backend & Core APIs', handle: 'D3VANSH-K' },
  { name: 'Yuvraj', role: 'Data Engineering & ETL', handle: 'yuvrajpinkman' },
  { name: 'Akshat', role: 'AI/ML & Cloud Deployment', handle: 'Akshat10295' },
];

function formatRoleName(role, email) {
  const raw = String(role || '').trim().toLowerCase();
  if (raw === 'admin' || email === 'admin@si.in') return 'Admin';
  if (raw === 'manager' || email === 'manager@si.in') return 'Manager';
  if (raw === 'staff' || email === 'staff@si.in') return 'Staff';
  return role ? raw.charAt(0).toUpperCase() + raw.slice(1) : 'User';
}

function BrandSpark() {
  return (
    <img src="/favicon.svg" alt="Strata logo" className="h-7 w-7 shrink-0 rounded-lg" />
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { activeDatasetId } = useDataset();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('strata_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const flatNavItems = useMemo(
    () => NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.label }))),
    []
  );

  const currentPage = useMemo(() => {
    const match = flatNavItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    );
    return match || { label: 'Dashboard', group: 'Overview' };
  }, [flatNavItems, location.pathname]);

  const roleName = formatRoleName(user?.role, user?.email);

  useEffect(() => {
    try {
      localStorage.setItem('strata_sidebar_collapsed', collapsed ? '1' : '0');
    } catch {}
  }, [collapsed]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

    useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const t = window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-2', 'ring-[#34d399]', 'transition-all');
        window.setTimeout(() => el.classList.remove('ring-2', 'ring-[#34d399]'), 2000);
      }
    }, 120);
    return () => window.clearTimeout(t);
  }, [location.pathname, location.hash]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const renderNav = (onSelect, isCollapsed = false) => (
    <div
      className="flex flex-col h-full rounded-[28px] border border-white/10 shadow-[0_14px_38px_rgba(0,0,0,0.48)] overflow-hidden"
      style={{ background: 'linear-gradient(180deg, #1d1f23 0%, #17181b 100%)' }}
    >
      <div
        className={`flex items-center ${
          isCollapsed ? 'flex-col gap-2 py-3 px-2' : 'justify-between h-16 px-5'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141517] border border-emerald-400/25 shadow-[0_2px_10px_rgba(0,0,0,0.3)] shrink-0">
            <BrandSpark />
          </div>
          {!isCollapsed && (
            <span className="text-[17px] font-semibold tracking-tight text-[#f1f3f5]">Strata</span>
          )}
        </div>
        {!onSelect && (
          <button
            type="button"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((prev) => !prev)}
            className="hidden lg:inline-flex p-1.5 rounded-full text-[#8b929a] hover:bg-white/6 hover:text-[#34d399] transition"
          >
            {isCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        )}
      </div>

      <nav className={`flex-1 overflow-y-auto py-2 space-y-4 ${isCollapsed ? 'px-2' : 'px-3.5'}`}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!isCollapsed && (
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6e7681]">
                {group.label}
              </p>
            )}
            <ul className={`space-y-1 ${!isCollapsed ? 'border-l border-white/10 ml-3 pl-2.5' : ''}`}>
              {group.items.map(({ to, label, icon: Icon, end, accent }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    title={isCollapsed ? label : undefined}
                    onClick={onSelect}
                    className={({ isActive }) =>
                      `group flex items-center text-[13px] font-medium transition-all duration-150 ${
                        isCollapsed
                          ? `justify-center h-10 w-10 mx-auto rounded-full ${
                              isActive
                                ? 'bg-[#34d399] text-[#0b0f0d] shadow-[0_6px_16px_rgba(52,211,153,0.28)]'
                                : 'text-[#9ba1a6] hover:bg-white/6 hover:text-[#f1f3f5]'
                            }`
                          : `gap-2.5 rounded-full px-3.5 py-2.5 ${
                              isActive
                                ? 'bg-[#34d399] text-[#0b0f0d] font-semibold shadow-[0_8px_18px_rgba(52,211,153,0.22)]'
                                : 'text-[#b6bcc2] hover:bg-white/6 hover:text-[#f1f3f5]'
                            }`
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-105 ${
                            isActive ? 'text-[#0b0f0d]' : accent
                          }`}
                        />
                        {!isCollapsed && <span className="truncate">{label}</span>}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
            {isCollapsed && <div className="mx-auto my-3 h-5 w-px bg-white/10" />}
          </div>
        ))}
      </nav>

      <div className={`pt-2 pb-4 space-y-1.5 ${isCollapsed ? 'px-2' : 'px-3.5'}`}>
        {!isCollapsed && (
          <div className="flex items-center justify-between rounded-full bg-[#141517]/90 border border-white/10 px-3.5 py-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#f1f3f5] truncate">{roleName}</p>
              <p className="text-[10px] text-[#7c848d] truncate">{user?.email || ''}</p>
            </div>
            <span className="h-2 w-2 rounded-full bg-[#34d399] shrink-0" />
          </div>
        )}

        <button
          type="button"
          title={isCollapsed ? 'Sign out' : undefined}
          aria-label="Sign out"
          onClick={handleLogout}
          className={`w-full flex items-center text-xs font-medium text-[#9ba1a6] hover:bg-rose-500/12 hover:text-rose-300 transition ${
            isCollapsed ? 'justify-center h-10 w-10 mx-auto rounded-full' : 'gap-2.5 rounded-full px-3.5 py-2'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && 'Sign out'}
        </button>

        <div className="text-center">
          <button
            type="button"
            onClick={() => setCreditsOpen(true)}
            className="text-[10px] text-[#6e7681] hover:text-[#34d399] transition tracking-wide"
          >
            {isCollapsed ? 'v1.0' : 'Strata v1.0'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#141517] text-[#f1f3f5] flex">
      <aside
        className={`hidden lg:flex lg:flex-col lg:fixed lg:top-4 lg:bottom-4 lg:left-4 z-30 transition-all duration-200 no-print ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-[252px]'
        }`}
      >
        {renderNav(null, collapsed)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed top-3 bottom-3 left-3 w-64 z-50 flex flex-col">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
              className="absolute right-4 top-4 z-10 p-1.5 rounded-full bg-[#141517] text-[#9ba1a6] border border-white/15 hover:text-[#f1f3f5]"
            >
              <X className="h-4 w-4" />
            </button>
            {renderNav(() => setMobileOpen(false), false)}
          </aside>
        </div>
      )}

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
          collapsed ? 'lg:pl-[100px]' : 'lg:pl-[284px]'
        }`}
      >
        <header className="sticky top-0 z-20 px-4 sm:px-6 lg:pr-8 pt-4 pb-2 no-print">
          <div className="flex items-center gap-3">
            <PendingApprovalsBell />
            <div className="flex-1 min-w-0 flex items-center justify-between gap-4 rounded-full bg-[#1b1d20]/92 backdrop-blur-md border border-white/10 shadow-[0_6px_24px_rgba(0,0,0,0.36)] px-4 sm:px-5 h-14">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 -ml-1 rounded-full text-[#9ba1a6] hover:bg-white/6 hover:text-[#f1f3f5] transition"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="hidden sm:inline text-[#7c848d]">{currentPage.group}</span>
                <span className="hidden sm:inline text-[#3f444c]">/</span>
                <span className="font-semibold text-[#f1f3f5] truncate">{currentPage.label}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <DatasetSwitcher />
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="flex items-center gap-2 rounded-full border border-white/12 bg-[#141517] px-3.5 py-1.5 text-xs text-[#9ba1a6] hover:border-emerald-400/40 hover:text-[#f1f3f5] transition"
              >
                <Search className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">Search...</span>
                <kbd className="hidden md:inline-flex items-center rounded-full border border-white/12 bg-[#1b1d20] px-1.5 py-0.5 text-[10px] font-medium text-[#7c848d]">
                  Ctrl K
                </kbd>
              </button>

              <span className="inline-flex items-center rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-[11px] font-semibold text-sky-300">
                {roleName}
              </span>
            </div>
          </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-4 sm:px-6 lg:pr-8 max-w-[1440px] w-full mx-auto">
          <div key={`${location.pathname}-${activeDatasetId ?? 1}`} className="animate-strata-in">
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navItems={flatNavItems}
        onOpenCredits={() => setCreditsOpen(true)}
        onLogout={handleLogout}
      />

      {creditsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4 no-print"
          onClick={() => setCreditsOpen(false)}
        >
          <div
            className="bento-card w-full max-w-sm p-6 animate-strata-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#f1f3f5]">Built by Team Strata</h2>
                <p className="text-xs text-[#8b929a] mt-0.5">Smart Inventory &amp; Sales Forecasting</p>
              </div>
              <button
                type="button"
                aria-label="Close credits"
                onClick={() => setCreditsOpen(false)}
                className="p-1.5 rounded-full text-[#8b929a] hover:bg-white/6 hover:text-[#f1f3f5] transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {TEAM_CREDITS.map((member) => (
                <div
                  key={member.handle}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#141517]/90 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#f1f3f5]">{member.name}</p>
                    <p className="text-[11px] text-[#8b929a]">{member.role}</p>
                  </div>
                  <span className="rounded-full bg-[#34d399]/15 border border-[#34d399]/25 px-2 py-0.5 text-[10px] font-mono text-[#6ee7b7]">
                    @{member.handle}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}