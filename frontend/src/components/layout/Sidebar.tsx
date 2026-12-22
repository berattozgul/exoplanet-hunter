import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { NAV_ITEMS, NAV_SECTIONS } from './navigation';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  apiOnline: boolean;
  apiLoading: boolean;
}

/** Minimal geometric exoplanet-transit emblem (star disc + transiting silhouette) */
function TransitMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 text-[#e6e8ec]"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="12"
        cy="12"
        r="8.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeOpacity="0.85"
      />
      <line
        x1="2"
        y1="14.5"
        x2="22"
        y2="9.5"
        stroke="#6c98eb"
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />
      <circle cx="14.5" cy="11.4" r="2.3" fill="#0c0d10" stroke="#d99b43" strokeWidth="1.5" />
    </svg>
  );
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  apiOnline,
  apiLoading,
}: SidebarProps) {
  const renderNavLinks = (isCollapsed: boolean, onItemClick?: () => void) => (
    <nav
      className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
      aria-label="Main navigation"
    >
      {NAV_SECTIONS.map((section) => {
        const items = NAV_ITEMS.filter((item) => item.section === section);
        return (
          <div key={section} className="space-y-1">
            {!isCollapsed ? (
              <p className="px-2.5 pb-1 text-[11px] font-medium text-[#666e80]">
                {section}
              </p>
            ) : (
              <div className="mx-auto my-2 h-px w-6 bg-[#222630]" />
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.path === '/'}
                      onClick={onItemClick}
                      title={isCollapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors ${
                          isCollapsed ? 'justify-center px-2' : ''
                        } ${
                          isActive
                            ? 'bg-[#1b202b] text-[#f4f6fa]'
                            : 'text-[#8d95a5] hover:bg-[#151820] hover:text-[#d8dde6]'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={`h-4 w-4 shrink-0 transition-colors ${
                              isActive
                                ? 'text-[#6c98eb]'
                                : 'text-[#636b7c] group-hover:text-[#9ca4b4]'
                            }`}
                            aria-hidden="true"
                          />
                          {!isCollapsed ? (
                            <span className="truncate">{item.label}</span>
                          ) : null}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const renderBrand = (isCollapsed: boolean) => (
    <div className="flex h-14 items-center justify-between border-b border-[#1f232c] px-3.5">
      <NavLink
        to="/"
        onClick={onCloseMobile}
        className="flex min-w-0 items-center gap-2.5"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#272c38] bg-[#14171f]">
          <TransitMark />
        </div>
        {!isCollapsed ? (
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold tracking-tight text-[#f2f4f8]">
              Exoplanet Hunter
            </p>
            <p className="truncate font-mono text-[10px] text-[#757d8f]">
              Kepler · TESS · MAST
            </p>
          </div>
        ) : null}
      </NavLink>
    </div>
  );

  const renderFooter = (isCollapsed: boolean) => (
    <div className="border-t border-[#1f232c] p-3">
      {!isCollapsed ? (
        <div className="flex items-center justify-between rounded-md bg-[#12141a] px-2.5 py-2 text-[11px]">
          <span className="text-[#848c9c]">Backend</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                apiLoading
                  ? 'animate-pulse bg-[#d99b43]'
                  : apiOnline
                    ? 'bg-[#52b788]'
                    : 'bg-[#d96c6c]'
              }`}
            />
            <span
              className={
                apiLoading
                  ? 'text-[#e0b467]'
                  : apiOnline
                    ? 'text-[#82cfa5]'
                    : 'text-[#e28b92]'
              }
            >
              {apiLoading ? 'Syncing' : apiOnline ? 'Connected' : 'Offline'}
            </span>
          </span>
        </div>
      ) : (
        <div
          className="flex justify-center py-1"
          title={apiOnline ? 'FastAPI Connected' : 'FastAPI Offline'}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              apiLoading
                ? 'animate-pulse bg-[#d99b43]'
                : apiOnline
                  ? 'bg-[#52b788]'
                  : 'bg-[#d96c6c]'
            }`}
          />
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#1f232c] bg-[#0f1116] transition-all duration-200 lg:flex ${
          collapsed ? 'w-[64px]' : 'w-60'
        }`}
      >
        {renderBrand(collapsed)}
        {renderNavLinks(collapsed)}
        {renderFooter(collapsed)}

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-16 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-[#2a2f3b] bg-[#151820] text-[#9ca4b4] transition hover:border-[#3c4354] hover:text-white"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/65"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 flex w-64 max-w-[85vw] flex-col border-r border-[#222630] bg-[#0f1116] shadow-2xl">
            <div className="relative">
              {renderBrand(false)}
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="absolute right-2.5 top-2.5 rounded-md p-2 text-[#8d95a5] transition hover:bg-[#1a1e28] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false, onCloseMobile)}
            {renderFooter(false)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
