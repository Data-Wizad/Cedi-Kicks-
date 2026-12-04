import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  GitCompare,
  Home,
  Info,
  LogIn,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Target,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeMode, useTheme } from '../context/ThemeContext';
import { OfflineIndicator, PWAInstallButton } from './PWAControls';

export interface SeasonOption {
  id: number;
  name: string;
  slug: string;
  active: boolean;
}

interface AppShellProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  seasons: SeasonOption[];
  selectedSeasonId: string;
  onSeasonChange: (seasonId: string) => void;
  onOpenSearch: () => void;
  breadcrumb: string[];
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentPath,
  onNavigate,
  seasons,
  selectedSeasonId,
  onSeasonChange,
  onOpenSearch,
  breadcrumb,
  children,
}) => {
  const { dbUser, isAuthenticated, isAdmin, mfaRequired, signOut } = useAuth();
  const { mode, setMode } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Overview', path: '/', icon: Home },
    { label: 'Dashboard', path: '/dashboard', icon: Activity },
    { label: 'Teams', path: '/teams', icon: Shield },
    { label: 'Matches', path: '/matches', icon: CalendarDays },
    { label: 'Standings', path: '/standings', icon: Trophy },
    { label: 'Players', path: '/players', icon: Users },
    { label: 'Comparison', path: '/comparison', icon: GitCompare },
    { label: 'Analytics', path: '/analytics', icon: BarChart3 },
    { label: 'Predictions', path: '/predictions', icon: Target },
    { label: 'About', path: '/about', icon: Info },
  ];

  const isActivePath = (path: string) => {
    if (path === '/') return currentPath === '/';
    return currentPath === path || currentPath.startsWith(path + '/');
  };

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const idx = order.indexOf(mode);
    setMode(order[(idx + 1) % order.length]);
  };

  const ThemeIcon = mode === 'light' ? Sun : mode === 'dark' ? Moon : Monitor;

  const handleNav = (path: string) => {
    onNavigate(path);
    setMobileOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <img src="/icon.svg" alt="" className="w-7 h-7 rounded-md shrink-0" />
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
        >
          Cedi Kicks
        </a>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(item.path);
          return (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <button
            type="button"
            onClick={() => handleNav(isAuthenticated ? '/profile' : '/login')}
            aria-current={isActivePath('/profile') || isActivePath('/login') ? 'page' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isActivePath('/profile') || isActivePath('/login')
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {isAuthenticated ? (
              <UserCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isAuthenticated ? 'Usage Profile' : 'Sign In'}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNav('/admin')}
              aria-current={isActivePath('/admin') ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActivePath('/admin')
                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Admin Dashboard</span>
            </button>
          )}
        </div>
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
        <div className="px-2 text-[11px] text-slate-500 dark:text-slate-400">
          Ghana Premier League · Top 5 Tracker
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/60"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end p-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              {breadcrumb.map((part, idx) => (
                <React.Fragment key={`${part}-${idx}`}>
                  {idx > 0 && <span className="text-slate-400">/</span>}
                  <span
                    className={`truncate ${
                      idx === breadcrumb.length - 1
                        ? 'font-semibold text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hidden sm:inline'
                    }`}
                  >
                    {part}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="season-selector" className="sr-only">
              Select Season
            </label>
            <select
              id="season-selector"
              value={selectedSeasonId}
              onChange={(e) => onSeasonChange(e.target.value)}
              className="h-8 px-2.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {seasons.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  Season {s.name}
                </option>
              ))}
              <option value="all">All Seasons</option>
            </select>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search Cedi Kicks"
              className="h-8 px-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Theme: ${mode}. Click to switch`}
              title={`Theme: ${mode}`}
              className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
            >
              <ThemeIcon className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>

            {isAuthenticated && dbUser ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleNav('/profile')}
                  aria-label="Open usage profile"
                  className="h-8 px-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {dbUser.mfaEnabled && (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  <span className="max-w-[130px] truncate">{dbUser.displayName || dbUser.email}</span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Sign out"
                  className="h-8 px-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('/login')}
                className="h-8 px-3 rounded-lg text-xs font-medium bg-emerald-700 text-white hover:bg-emerald-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{mfaRequired ? 'Verify MFA' : 'Sign In'}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 lg:px-8 py-6">
          {children}
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 px-4 lg:px-8 py-4 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2 max-w-[1280px] w-full mx-auto">
          <div className="flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Cedi Kicks · Ghana Premier League Analytics</span>
          </div>
          <span>
            &copy; 2026{' '}
            <a
              href="https://github.com/Data-Wizad"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:underline underline-offset-2"
            >
              Data-Wizad
            </a>
            . All rights reserved.
          </span>
        </footer>
      </div>

      <OfflineIndicator />
    </div>
  );
};
