/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { StorefrontShell } from './components/storefront/StorefrontShell';
import { apiRequest } from './lib/api';
import type { StorefrontBootstrap } from './types/commerce';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center p-8 bg-[#FBF9F5] text-[#1C1917]">
          <div className="max-w-md border border-[#E5DFD3] bg-white p-8 space-y-4">
            <h1 className="font-display text-3xl">Something Went Wrong</h1>
            <p className="text-sm text-[#6B655E]">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#141210] text-white text-xs uppercase tracking-wider cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [searchQuery, setSearchQuery] = useState<string>(() => window.location.search || '');
  const [storefront, setStorefront] = useState<StorefrontBootstrap | null>(null);
  const [loadError, setLoadError] = useState<string>('');
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

  // Google Maps Platform demo key quota listener (Case A compliance)
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const fetchStorefront = useCallback(async () => {
    try {
      const data = await apiRequest<StorefrontBootstrap>('/api/storefront/bootstrap');
      setStorefront(data);
      setLoadError('');
    } catch (err) {
      setLoadError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    fetchStorefront();
  }, [fetchStorefront]);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
      setSearchQuery(window.location.search || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((href: string) => {
    if (!href) return;
    if (href.startsWith('http://') || href.startsWith('https://')) {
      window.location.href = href;
      return;
    }
    const url = new URL(href, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
    setPathname(url.pathname || '/');
    setSearchQuery(url.search || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  return (
    <AppErrorBoundary>
      {/* Google Maps Platform Free Demo Key Quota Banner */}
      {gmpQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 w-full bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            Google Maps Platform free demo key quota has been reached for this session. To continue
            using interactive maps and address autocomplete, configure a Google Cloud API key in
            Settings → Secrets (<code className="font-data">VITE_GOOGLE_MAPS_API_KEY</code>).
          </span>
          <button
            type="button"
            onClick={() => setGmpQuotaExceeded(false)}
            className="underline font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {isAdminRoute ? (
        <AdminDashboard
          brandName={storefront?.storeSettings.brandName || 'Maison Valen'}
          onExitAdmin={() => navigate('/')}
          onStorefrontUpdated={fetchStorefront}
        />
      ) : storefront ? (
        <StorefrontShell
          data={storefront}
          pathname={pathname}
          searchQuery={searchQuery}
          onNavigate={navigate}
          onRefreshStorefront={fetchStorefront}
        />
      ) : loadError ? (
        <div className="min-h-screen flex items-center justify-center p-8 bg-[#FBF9F5] text-[#1C1917]">
          <div className="max-w-md border border-[#E5DFD3] bg-white p-8 space-y-4">
            <h1 className="font-display text-3xl">Unable to Load Storefront</h1>
            <p className="text-sm text-[#6B655E]">{loadError}</p>
            <button
              type="button"
              onClick={fetchStorefront}
              className="px-5 py-2.5 bg-[#141210] text-white text-xs uppercase tracking-wider cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        </div>
      ) : (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#FBF9F5] text-[#1C1917] gap-3">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-xs uppercase tracking-[0.22em] text-[#6B655E]">
            Loading Atelier Storefront
          </span>
        </div>
      )}
    </AppErrorBoundary>
  );
}
