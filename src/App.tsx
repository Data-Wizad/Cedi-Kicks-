import { useCallback, useEffect, useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AppShell, SeasonOption } from './components/AppShell';
import { SearchModal } from './components/SearchModal';
import { apiGet } from './lib/api';
import { LandingView } from './views/LandingView';
import { HomeView } from './views/HomeView';
import { TeamsView } from './views/TeamsView';
import { TeamProfileView } from './views/TeamProfileView';
import { StandingsView } from './views/StandingsView';
import { MatchesView } from './views/MatchesView';
import { MatchDetailView } from './views/MatchDetailView';
import { PlayersView } from './views/PlayersView';
import { PlayerProfileView } from './views/PlayerProfileView';
import { ComparisonView } from './views/ComparisonView';
import { AnalyticsView } from './views/AnalyticsView';
import { AboutView } from './views/AboutView';
import { AdminView } from './views/AdminView';

function getPathname(): string {
  return window.location.pathname || '/';
}

export default function App() {
  const [path, setPath] = useState<string>(getPathname);
  const [seasons, setSeasons] = useState<SeasonOption[]>([]);
  const [seasonsLoaded, setSeasonsLoaded] = useState(false);
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const loadSeasons = useCallback(async () => {
    try {
      const res = await apiGet<{ seasons: SeasonOption[] }>('/api/seasons');
      setSeasons(res.seasons);
      setSelectedSeasonId((prev) => {
        if (prev) return prev;
        const active = res.seasons.find((s) => s.active) ?? res.seasons[0];
        return active ? String(active.id) : 'all';
      });
    } catch {
      setSelectedSeasonId((prev) => prev || 'all');
    } finally {
      setSeasonsLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadSeasons();
  }, [loadSeasons, refreshTick]);

  useEffect(() => {
    const onPopState = () => setPath(getPathname());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
    }
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Compute dynamic document title & breadcrumb for SEO & navigation
  let breadcrumb: string[] = ['Cedi Kicks', 'Dashboard'];
  let viewTitle = 'Cedi Kicks – Ghana Premier League Performance Tracker';

  if (path === '/dashboard') {
    breadcrumb = ['Cedi Kicks', 'Dashboard'];
    viewTitle = 'Dashboard – Cedi Kicks';
  } else if (path === '/teams') {
    breadcrumb = ['Cedi Kicks', 'Teams'];
    viewTitle = 'Teams – Cedi Kicks';
  } else if (path.startsWith('/teams/')) {
    const slug = path.replace('/teams/', '');
    breadcrumb = ['Cedi Kicks', 'Teams', slug.replace(/-/g, ' ')];
    viewTitle = `${slug.replace(/-/g, ' ')} – Cedi Kicks`;
  } else if (path === '/matches') {
    breadcrumb = ['Cedi Kicks', 'Matches'];
    viewTitle = 'Matches & Fixtures – Cedi Kicks';
  } else if (path.startsWith('/matches/')) {
    breadcrumb = ['Cedi Kicks', 'Matches', `Match #${path.replace('/matches/', '')}`];
    viewTitle = 'Match Details – Cedi Kicks';
  } else if (path === '/standings') {
    breadcrumb = ['Cedi Kicks', 'Standings'];
    viewTitle = 'Official Standings – Cedi Kicks';
  } else if (path === '/players') {
    breadcrumb = ['Cedi Kicks', 'Players'];
    viewTitle = 'Players & Top Scorers – Cedi Kicks';
  } else if (path.startsWith('/players/')) {
    breadcrumb = ['Cedi Kicks', 'Players', 'Profile'];
    viewTitle = 'Player Profile – Cedi Kicks';
  } else if (path === '/comparison') {
    breadcrumb = ['Cedi Kicks', 'Comparison'];
    viewTitle = 'Club Comparison & H2H – Cedi Kicks';
  } else if (path === '/analytics') {
    breadcrumb = ['Cedi Kicks', 'Analytics'];
    viewTitle = 'Performance Analytics – Cedi Kicks';
  } else if (path === '/about') {
    breadcrumb = ['Cedi Kicks', 'About'];
    viewTitle = 'About & Methodology – Cedi Kicks';
  } else if (path === '/admin') {
    breadcrumb = ['Cedi Kicks', 'Admin Dashboard'];
    viewTitle = 'Admin Dashboard – Cedi Kicks';
  }

  useEffect(() => {
    document.title = viewTitle;
  }, [viewTitle]);

  const effectiveSeason = selectedSeasonId || 'all';

  const renderRoute = () => {
    if (path === '/dashboard') {
      return (
        <HomeView
          key={`home-${effectiveSeason}-${refreshTick}`}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/teams') {
      return (
        <TeamsView
          key={`teams-${effectiveSeason}-${refreshTick}`}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path.startsWith('/teams/')) {
      return (
        <TeamProfileView
          key={`team-${path}-${effectiveSeason}-${refreshTick}`}
          slugOrId={path.replace('/teams/', '')}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/standings') {
      const seasonLabel =
        effectiveSeason === 'all'
          ? 'All Seasons'
          : (seasons.find((s) => String(s.id) === effectiveSeason)?.name ?? '');
      return (
        <StandingsView
          key={`standings-${effectiveSeason}-${refreshTick}`}
          seasonId={effectiveSeason}
          seasonName={seasonLabel}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/matches') {
      return (
        <MatchesView
          key={`matches-${effectiveSeason}-${refreshTick}`}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path.startsWith('/matches/')) {
      return (
        <MatchDetailView
          key={`match-${path}-${refreshTick}`}
          matchId={path.replace('/matches/', '')}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/players') {
      return (
        <PlayersView
          key={`players-${effectiveSeason}-${refreshTick}`}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path.startsWith('/players/')) {
      return (
        <PlayerProfileView
          key={`player-${path}-${effectiveSeason}-${refreshTick}`}
          playerId={path.replace('/players/', '')}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/comparison') {
      return (
        <ComparisonView
          key={`comp-${effectiveSeason}-${refreshTick}`}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/analytics') {
      return (
        <AnalyticsView
          key={`analytics-${effectiveSeason}-${refreshTick}`}
          seasonId={effectiveSeason}
          onNavigate={navigate}
        />
      );
    }
    if (path === '/about') {
      return <AboutView onNavigate={navigate} />;
    }
    if (path === '/admin') {
      return (
        <AdminView
          seasonId={effectiveSeason}
          seasons={seasons}
          onDataChanged={() => setRefreshTick((t) => t + 1)}
        />
      );
    }
    return (
      <HomeView
        key={`home-${effectiveSeason}-${refreshTick}`}
        seasonId={effectiveSeason}
        onNavigate={navigate}
      />
    );
  };

  const activeSeasonName =
    seasons.find((s) => String(s.id) === effectiveSeason)?.name ?? '';

  const isLandingRoute = path === '/' || path === '';

  return (
    <ThemeProvider>
      <AuthProvider>
        {isLandingRoute ? (
          seasonsLoaded ? (
            <LandingView
              seasonId={effectiveSeason}
              seasonName={activeSeasonName}
              seasons={seasons}
              onSeasonChange={setSelectedSeasonId}
              onNavigate={navigate}
            />
          ) : (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-500">
              Loading Cedi Kicks...
            </div>
          )
        ) : (
          <AppShell
            currentPath={path}
            onNavigate={navigate}
            seasons={seasons}
            selectedSeasonId={effectiveSeason}
            onSeasonChange={setSelectedSeasonId}
            onOpenSearch={() => setSearchOpen(true)}
            breadcrumb={breadcrumb}
          >
            {seasonsLoaded ? renderRoute() : <div className="py-12 text-sm text-slate-500">Loading Cedi Kicks...</div>}
          </AppShell>
        )}
        <SearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onNavigate={navigate}
        />
      </AuthProvider>
    </ThemeProvider>
  );
}
