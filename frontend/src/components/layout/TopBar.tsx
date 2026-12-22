import { Menu, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../StatusBadge';
import { Badge } from '../ui/Badge';
import { SearchInput } from '../ui/SearchInput';
import { NAV_ITEMS } from './navigation';

interface TopBarProps {
  onOpenMobileMenu: () => void;
  apiStatus: 'online' | 'offline' | 'loading';
  apiLabel: string;
  onRefreshApi: () => void;
}

export function TopBar({
  onOpenMobileMenu,
  apiStatus,
  apiLabel,
  onRefreshApi,
}: TopBarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const currentNav = useMemo(
    () =>
      NAV_ITEMS.find((item) =>
        item.path === '/'
          ? location.pathname === '/'
          : location.pathname.startsWith(item.path)
      ) ?? NAV_ITEMS[0],
    [location.pathname]
  );

  const searchMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return [];
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q)
    );
  }, [globalQuery]);

  const handleSelectNav = (path: string) => {
    navigate(path);
    setGlobalQuery('');
    setSearchFocused(false);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#050914]/85 px-4 backdrop-blur-xl sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/80 text-slate-300 transition hover:border-slate-700 hover:text-white lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="hidden sm:inline">{currentNav.section}</span>
            <span className="hidden sm:inline">/</span>
            <span className="truncate font-medium text-slate-200">
              {currentNav.label}
            </span>
          </div>
        </div>
      </div>

      {/* Global Quick Navigation Search */}
      <div
        className="relative hidden w-full max-w-sm md:block"
        onFocus={() => setSearchFocused(true)}
        onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
      >
        <SearchInput
          value={globalQuery}
          onChange={setGlobalQuery}
          placeholder="Quick jump to pages & tools..."
          ariaLabel="Quick navigation search"
        />
        {searchFocused && globalQuery.trim().length > 0 ? (
          <div className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-slate-800 bg-[#070c1a] shadow-2xl">
            {searchMatches.length > 0 ? (
              <ul className="divide-y divide-slate-800/70 py-1">
                {searchMatches.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <button
                        type="button"
                        onMouseDown={() => handleSelectNav(item.path)}
                        className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-slate-800/60"
                      >
                        <Icon className="h-4 w-4 shrink-0 text-blue-400" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-slate-100">
                            {item.label}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {item.description}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-3 text-xs text-slate-400">
                No matching workspace views for &ldquo;{globalQuery}&rdquo;.
              </p>
            )}
          </div>
        ) : null}
      </div>

      {/* Right Status Controls */}
      <div className="flex shrink-0 items-center gap-2.5">
        <Badge variant="blue" className="hidden xl:inline-flex">
          NASA Live
        </Badge>
        <StatusBadge status={apiStatus} label={apiLabel} />
        <button
          type="button"
          onClick={onRefreshApi}
          disabled={apiStatus === 'loading'}
          title="Re-check FastAPI /api/health status"
          aria-label="Refresh backend status"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-400 transition hover:border-slate-700 hover:text-slate-100 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${apiStatus === 'loading' ? 'animate-spin' : ''}`}
          />
        </button>
      </div>
    </header>
  );
}
