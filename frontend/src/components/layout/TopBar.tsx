import { Menu, RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../StatusBadge';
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
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#1f232c] bg-[#0c0d10]/92 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#262b36] bg-[#14171f] text-[#a5adb9] transition hover:border-[#373e4e] hover:text-white lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-2 text-xs text-[#757d8f]">
          <span className="hidden sm:inline">{currentNav.section}</span>
          <span className="hidden sm:inline">/</span>
          <span className="truncate font-medium text-[#e6e8ec]">
            {currentNav.label}
          </span>
        </div>
      </div>

      <div
        className="relative hidden w-full max-w-xs md:block"
        onFocus={() => setSearchFocused(true)}
        onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
      >
        <SearchInput
          value={globalQuery}
          onChange={setGlobalQuery}
          placeholder="Jump to workspace..."
          ariaLabel="Quick navigation search"
        />
        {searchFocused && globalQuery.trim().length > 0 ? (
          <div className="absolute left-0 right-0 top-10 z-50 overflow-hidden rounded-md border border-[#2a2f3b] bg-[#12141a] shadow-2xl">
            {searchMatches.length > 0 ? (
              <ul className="divide-y divide-[#1f232c] py-1">
                {searchMatches.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <button
                        type="button"
                        onMouseDown={() => handleSelectNav(item.path)}
                        className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-[#1a1e28]"
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 text-[#6c98eb]" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-[#eceef2]">
                            {item.label}
                          </p>
                          <p className="truncate text-[11px] text-[#7c8496]">
                            {item.description}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-3.5 py-2.5 text-xs text-[#7c8496]">
                No matches for &ldquo;{globalQuery}&rdquo;.
              </p>
            )}
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <StatusBadge status={apiStatus} label={apiLabel} />
        <button
          type="button"
          onClick={onRefreshApi}
          disabled={apiStatus === 'loading'}
          title="Re-check FastAPI /api/health"
          aria-label="Refresh backend status"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#262b36] bg-[#14171f] text-[#8d95a5] transition hover:border-[#373e4e] hover:text-white disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${apiStatus === 'loading' ? 'animate-spin' : ''}`}
          />
        </button>
      </div>
    </header>
  );
}
