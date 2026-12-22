import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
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

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  apiOnline,
  apiLoading,
}: SidebarProps) {
  const renderNavLinks = (isCollapsed: boolean, onItemClick?: () => void) => (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main navigation">
      {NAV_SECTIONS.map((section) => {
        const items = NAV_ITEMS.filter((item) => item.section === section);
        return (
          <div key={section} className="space-y-1.5">
            {!isCollapsed ? (
              <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                {section}
              </p>
            ) : (
              <div className="mx-auto my-2 h-px w-6 bg-slate-800" />
            )}
            <ul className="space-y-1">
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
                        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                          isCollapsed ? 'justify-center px-2' : ''
                        } ${
                          isActive
                            ? 'border border-blue-500/30 bg-gradient-to-r from-blue-500/18 via-indigo-500/12 to-violet-500/10 text-white shadow-sm shadow-blue-950/40'
                            : 'border border-transparent text-slate-400 hover:bg-slate-800/45 hover:text-slate-100'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={`h-4 w-4 shrink-0 transition ${
                              isActive
                                ? 'text-blue-400'
                                : 'text-slate-500 group-hover:text-slate-300'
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
    <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
      <NavLink
        to="/"
        onClick={onCloseMobile}
        className="flex min-w-0 items-center gap-3"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-500/35 bg-gradient-to-br from-blue-500/25 via-indigo-500/20 to-violet-600/25 shadow-inner shadow-blue-400/10">
          <Sparkles className="h-4 w-4 text-blue-300" aria-hidden="true" />
        </div>
        {!isCollapsed ? (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-white">
              Exoplanet Hunter
            </p>
            <p className="truncate font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Photometry Lab
            </p>
          </div>
        ) : null}
      </NavLink>
    </div>
  );

  const renderFooter = (isCollapsed: boolean) => (
    <div className="border-t border-slate-800/80 p-3">
      {!isCollapsed ? (
        <div className="rounded-xl border border-slate-800/80 bg-[#050914] px-3 py-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-400">
              FastAPI Core
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiLoading
                    ? 'animate-pulse bg-amber-400'
                    : apiOnline
                      ? 'bg-emerald-400'
                      : 'bg-rose-400'
                }`}
              />
              <span
                className={
                  apiLoading
                    ? 'text-amber-300'
                    : apiOnline
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                }
              >
                {apiLoading ? 'SYNC' : apiOnline ? 'LIVE' : 'OFFLINE'}
              </span>
            </span>
          </div>
          <p className="mt-1 font-mono text-[10px] text-slate-500">
            NASA Live · File Storage
          </p>
        </div>
      ) : (
        <div className="flex justify-center py-1" title={apiOnline ? 'FastAPI Online' : 'FastAPI Offline'}>
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              apiLoading
                ? 'animate-pulse bg-amber-400'
                : apiOnline
                  ? 'bg-emerald-400'
                  : 'bg-rose-400'
            }`}
          />
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`relative hidden shrink-0 flex-col border-r border-slate-800/80 bg-[#060a16]/95 backdrop-blur-xl transition-all duration-200 lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderBrand(collapsed)}
        {renderNavLinks(collapsed)}
        {renderFooter(collapsed)}

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3 top-20 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 bg-[#0b1224] text-slate-300 shadow-md transition hover:border-blue-500/50 hover:text-white"
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col border-r border-slate-800 bg-[#060a16] shadow-2xl">
            <div className="relative">
              {renderBrand(false)}
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="absolute right-3 top-3.5 rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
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
