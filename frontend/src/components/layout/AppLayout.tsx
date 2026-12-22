import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useHealthCheck } from '../../hooks/useHealthCheck';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { data, loading, refresh } = useHealthCheck();

  const apiStatus = loading ? 'loading' : data ? 'online' : 'offline';
  const apiLabel = loading
    ? 'Checking API'
    : data
      ? `API v${data.version}`
      : 'API Offline';

  return (
    <div className="observatory-canvas flex min-h-screen w-full text-[#e6e8ec]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        apiOnline={Boolean(data)}
        apiLoading={loading}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          apiStatus={apiStatus}
          apiLabel={apiLabel}
          onRefreshApi={() => void refresh()}
        />

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
