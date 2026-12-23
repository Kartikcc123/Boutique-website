import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Database,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Layout,
  Loader2,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Palette,
  Shield,
  ShoppingBag,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, getAdminToken, setAdminToken } from '../../lib/api';
import type {
  AdminBootstrap,
  AdminUserPublic,
  ThemeSettings,
} from '../../types/commerce';
import { AdminAiStudio } from './AdminAiStudio';
import { AdminAuthGate } from './AdminAuthGate';
import { CrmSuite } from './CrmSuite';
import {
  AnalyticsDashboard,
  MarketingManager,
  SeoManager,
} from './MarketingSeoAnalytics';
import { MediaLibraryManager, RolesAndAuditManager } from './MediaRolesAudit';
import { OrderManager } from './OrderManager';
import { PageAndMenuBuilder } from './PageAndMenuBuilder';
import { ProductManager } from './ProductManager';
import { ThemeCustomizer } from './ThemeCustomizer';
import { VisualWebsiteBuilder } from './VisualWebsiteBuilder';

type AdminSectionKey =
  | 'analytics'
  | 'builder'
  | 'theme'
  | 'pages'
  | 'products'
  | 'orders'
  | 'crm'
  | 'marketing'
  | 'seo'
  | 'media'
  | 'ai'
  | 'roles';

interface AdminDashboardProps {
  brandName: string;
  onExitAdmin: () => void;
  onStorefrontUpdated: () => Promise<void>;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  brandName,
  onExitAdmin,
  onStorefrontUpdated,
}) => {
  const [adminUser, setAdminUser] = useState<AdminUserPublic | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [data, setData] = useState<(AdminBootstrap & { themePresets: ThemeSettings[] }) | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminSectionKey>('builder');
  const [builderPageId, setBuilderPageId] = useState<string>('page-home');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const loadBootstrap = async () => {
    if (!getAdminToken()) return;
    setLoading(true);
    try {
      const res = await apiRequest<AdminBootstrap & { themePresets: ThemeSettings[] }>(
        '/api/admin/bootstrap',
        { authKind: 'admin' }
      );
      setData(res);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (adminUser) {
      loadBootstrap();
    }
  }, [adminUser]);

  if (!adminUser) {
    return (
      <AdminAuthGate
        brandName={brandName}
        onAuthenticated={(user, perms) => {
          setAdminUser(user);
          setPermissions(perms);
        }}
        onBackToStore={onExitAdmin}
      />
    );
  }

  const hasPerm = (perm: string) => permissions.includes('*') || permissions.includes(perm);

  const allNavItems: {
    key: AdminSectionKey;
    label: string;
    icon: React.ComponentType<any>;
    perm: string;
  }[] = [
    { key: 'builder', label: 'Visual Website Builder', icon: Layout, perm: 'builder' },
    { key: 'theme', label: 'Theme & Brand Identity', icon: Palette, perm: 'theme' },
    { key: 'pages', label: 'Pages, Menus & Journal', icon: FileText, perm: 'pages' },
    { key: 'products', label: 'Products & Inventory', icon: Package, perm: 'products' },
    { key: 'orders', label: 'Orders & Invoices', icon: ShoppingBag, perm: 'orders' },
    { key: 'crm', label: 'CRM, Segments & Leads', icon: Users, perm: 'crm' },
    { key: 'marketing', label: 'Marketing & Coupons', icon: Megaphone, perm: 'marketing' },
    { key: 'seo', label: 'SEO & Sitemap', icon: Globe, perm: 'seo' },
    { key: 'analytics', label: 'Analytics Dashboard', icon: BarChart3, perm: 'analytics' },
    { key: 'media', label: 'Media Library', icon: FolderOpen, perm: 'media' },
    { key: 'ai', label: 'Gemini AI Studio', icon: Sparkles, perm: 'ai' },
    { key: 'roles', label: 'Staff Roles & Audit', icon: Shield, perm: 'roles' },
  ];
  const navItems = allNavItems.filter((item) => hasPerm(item.perm));

  const handleSaveDraft = async (summary?: string) => {
    if (!data) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ draft: AdminBootstrap['draft'] }>('/api/admin/draft', {
        method: 'PUT',
        authKind: 'admin',
        body: {
          storeSettings: data.draft.storeSettings,
          themeSettings: data.draft.themeSettings,
          pages: data.draft.pages,
          menus: data.draft.menus,
          summary,
        },
      });
      setData((prev) => (prev ? { ...prev, draft: res.draft } : prev));
      showToast('Draft saved to database.');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (note: string) => {
    if (!data) return;
    setSaving(true);
    try {
      // Ensure latest draft edits are persisted before publishing snapshot
      await apiRequest('/api/admin/draft', {
        method: 'PUT',
        authKind: 'admin',
        body: {
          storeSettings: data.draft.storeSettings,
          themeSettings: data.draft.themeSettings,
          pages: data.draft.pages,
          menus: data.draft.menus,
          summary: `Pre-publish sync: ${note}`,
        },
      });
      const res = await apiRequest<{
        version: any;
        published: AdminBootstrap['published'];
        versions: AdminBootstrap['versions'];
      }>('/api/admin/publish', {
        method: 'POST',
        authKind: 'admin',
        body: { note },
      });
      setData((prev) =>
        prev ? { ...prev, published: res.published, versions: res.versions } : prev
      );
      await onStorefrontUpdated();
      showToast(`Published ${res.version.label} live to storefront.`);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (versionId: string) => {
    setSaving(true);
    try {
      const res = await apiRequest<{
        published: AdminBootstrap['published'];
        draft: AdminBootstrap['draft'];
        versions: AdminBootstrap['versions'];
      }>(`/api/admin/rollback/${versionId}`, {
        method: 'POST',
        authKind: 'admin',
      });
      setData((prev) =>
        prev
          ? { ...prev, published: res.published, draft: res.draft, versions: res.versions }
          : prev
      );
      await onStorefrontUpdated();
      showToast('Storefront rolled back to selected version.');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const currentNav = navItems.find((n) => n.key === activeTab) || navItems[0];

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#1C1917] flex font-body">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[#141210] text-[#E6DFD3] flex-col justify-between sticky top-0 h-screen">
        <div className="p-5 overflow-y-auto space-y-6">
          <div>
            <div className="font-display text-2xl tracking-[0.12em] uppercase text-[#FBF9F5]">
              {data?.draft.storeSettings.brandName || brandName}
            </div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#C4A775] mt-1">
              Super Admin Studio
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FBF9F5] text-[#141210] font-medium'
                      : 'text-[#CFC7BC] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2.5 text-xs">
          <div className="flex items-center gap-1.5 text-[11px] text-[#A39A8E]">
            <Database className="w-3.5 h-3.5" />
            {data?.databaseMode === 'mongodb' ? 'MongoDB Connected' : 'Local Preview Store'}
          </div>
          <div className="truncate text-[#FBF9F5]">{adminUser.name}</div>
          <div className="text-[10px] uppercase tracking-wider text-[#C4A775]">{adminUser.role}</div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onExitAdmin}
              className="flex-1 py-2 border border-white/20 text-[11px] hover:bg-white/10 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" /> Storefront
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminToken(null);
                setAdminUser(null);
              }}
              title="Sign out"
              className="px-3 py-2 border border-white/20 hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden bg-black/50" onClick={() => setSidebarOpen(false)}>
          <div
            className="w-64 bg-[#141210] text-[#E6DFD3] h-full p-5 flex flex-col justify-between overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-xl uppercase tracking-widest text-white">
                  {data?.draft.storeSettings.brandName || brandName}
                </span>
                <button type="button" onClick={() => setSidebarOpen(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.key);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs text-left ${
                        activeTab === item.key ? 'bg-white text-[#141210] font-medium' : 'text-[#CFC7BC]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="w-full py-2.5 border border-white/20 text-xs"
            >
              View Live Storefront
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-[#E5DFD3] px-5 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs uppercase tracking-[0.16em] text-[#6B655E]">
              Admin / <span className="text-[#1C1917] font-medium">{currentNav?.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {toast && (
              <span className="text-xs px-3 py-1 bg-[#141210] text-[#FBF9F5]">{toast}</span>
            )}
            <button
              type="button"
              onClick={onExitAdmin}
              className="px-3 py-1.5 text-xs border border-[#E5DFD3] hover:bg-[#F3EFE7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" /> View Live Store
            </button>
          </div>
        </header>

        <main className="p-5 sm:p-6 flex-1 max-w-[1600px] w-full mx-auto">
          {loading || !data ? (
            <div className="py-24 flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1C1917]" />
            </div>
          ) : (
            <>
              {activeTab === 'builder' && (
                <VisualWebsiteBuilder
                  draftPages={data.draft.pages}
                  publishedPages={data.published.pages}
                  storeSettings={data.draft.storeSettings}
                  themeSettings={data.draft.themeSettings}
                  products={data.products}
                  categories={data.categories}
                  collections={data.collections}
                  versions={data.versions}
                  mediaLibrary={data.mediaLibrary}
                  initialPageId={builderPageId}
                  onUpdateDraftPages={(pages) =>
                    setData((prev) => (prev ? { ...prev, draft: { ...prev.draft, pages } } : prev))
                  }
                  onSaveDraft={handleSaveDraft}
                  onPublish={handlePublish}
                  onRollback={handleRollback}
                  saving={saving}
                />
              )}

              {activeTab === 'theme' && (
                <ThemeCustomizer
                  storeSettings={data.draft.storeSettings}
                  themeSettings={data.draft.themeSettings}
                  themePresets={data.themePresets}
                  onChangeStoreSettings={(storeSettings) =>
                    setData((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, storeSettings } } : prev
                    )
                  }
                  onChangeThemeSettings={(themeSettings) =>
                    setData((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, themeSettings } } : prev
                    )
                  }
                  onSaveDraft={handleSaveDraft}
                  onPublish={handlePublish}
                  saving={saving}
                />
              )}

              {activeTab === 'pages' && (
                <PageAndMenuBuilder
                  pages={data.draft.pages}
                  menus={data.draft.menus}
                  blogPosts={data.blogPosts}
                  onChangePages={(pages) =>
                    setData((prev) => (prev ? { ...prev, draft: { ...prev.draft, pages } } : prev))
                  }
                  onChangeMenus={(menus) =>
                    setData((prev) => (prev ? { ...prev, draft: { ...prev.draft, menus } } : prev))
                  }
                  onRefresh={async () => {
                    await loadBootstrap();
                    await onStorefrontUpdated();
                  }}
                  onSaveDraft={handleSaveDraft}
                  onPublish={handlePublish}
                  onOpenInVisualBuilder={(pageId) => {
                    setBuilderPageId(pageId);
                    setActiveTab('builder');
                  }}
                  saving={saving}
                />
              )}

              {activeTab === 'products' && (
                <ProductManager
                  products={data.products}
                  categories={data.categories}
                  collections={data.collections}
                  mediaLibrary={data.mediaLibrary}
                  storeSettings={data.draft.storeSettings}
                  onRefresh={async () => {
                    await loadBootstrap();
                    await onStorefrontUpdated();
                  }}
                  onToast={showToast}
                />
              )}

              {activeTab === 'orders' && (
                <OrderManager
                  orders={data.orders}
                  storeSettings={data.draft.storeSettings}
                  onRefresh={loadBootstrap}
                  onToast={showToast}
                />
              )}

              {activeTab === 'crm' && (
                <CrmSuite
                  customers={data.customers}
                  segments={data.segments}
                  leads={data.leads}
                  automationTemplates={data.automationTemplates}
                  storeSettings={data.draft.storeSettings}
                  onRefresh={loadBootstrap}
                  onToast={showToast}
                />
              )}

              {activeTab === 'marketing' && (
                <MarketingManager
                  coupons={data.coupons}
                  campaigns={data.campaigns}
                  giftCards={data.giftCards}
                  storeSettings={data.draft.storeSettings}
                  onRefresh={async () => {
                    await loadBootstrap();
                    await onStorefrontUpdated();
                  }}
                  onToast={showToast}
                />
              )}

              {activeTab === 'seo' && (
                <SeoManager
                  storeSettings={data.draft.storeSettings}
                  pages={data.draft.pages}
                  mediaLibrary={data.mediaLibrary}
                  onChangeStoreSettings={(storeSettings) =>
                    setData((prev) =>
                      prev ? { ...prev, draft: { ...prev.draft, storeSettings } } : prev
                    )
                  }
                  onChangePages={(pages) =>
                    setData((prev) => (prev ? { ...prev, draft: { ...prev.draft, pages } } : prev))
                  }
                  onSaveDraft={handleSaveDraft}
                  onPublish={handlePublish}
                  saving={saving}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsDashboard
                  orders={data.orders}
                  customers={data.customers}
                  products={data.products}
                  storeSettings={data.draft.storeSettings}
                />
              )}

              {activeTab === 'media' && (
                <MediaLibraryManager
                  mediaLibrary={data.mediaLibrary}
                  onRefresh={loadBootstrap}
                  onToast={showToast}
                />
              )}

              {activeTab === 'ai' && (
                <AdminAiStudio
                  brandName={data.draft.storeSettings.brandName}
                  onMediaSaved={loadBootstrap}
                  onToast={showToast}
                />
              )}

              {activeTab === 'roles' && (
                <RolesAndAuditManager
                  adminUsers={data.adminUsers}
                  auditLogs={data.auditLogs}
                  onRefresh={loadBootstrap}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
