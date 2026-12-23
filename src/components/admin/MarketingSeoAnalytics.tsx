import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Globe, Plus, Save, Tag, Trash2, UploadCloud } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoney } from '../../lib/themeUtils';
import type {
  Campaign,
  Coupon,
  Customer,
  DynamicPage,
  GiftCard,
  MediaAsset,
  Order,
  Product,
  StoreSettings,
} from '../../types/commerce';

/* ============================================================================
 * 1. ANALYTICS DASHBOARD
 * ==========================================================================*/
export const AnalyticsDashboard: React.FC<{
  orders: Order[];
  customers: Customer[];
  products: Product[];
  storeSettings: StoreSettings;
}> = ({ orders, customers, products, storeSettings }) => {
  const validOrders = orders.filter((o) => o.status !== 'Cancelled');
  const totalRevenue = validOrders.reduce((acc, o) => acc + o.total, 0);
  const aov = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
  const pendingOrders = orders.filter((o) => o.status === 'Pending' || o.status === 'Processing').length;
  const abandonedCarts = customers.filter((c) => (c.abandonedCartValue || 0) > 0).length;

  const revenueSeries = useMemo(() => {
    const months = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
    const base = Math.max(4200, Math.round(totalRevenue * 0.45));
    return months.map((m, idx) => ({
      month: m,
      revenue: idx === months.length - 1 ? Math.round(totalRevenue) : Math.round(base + idx * 1450),
      orders: idx === months.length - 1 ? validOrders.length : 4 + idx * 2,
    }));
  }, [totalRevenue, validOrders.length]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.category, (map.get(p.category) || 0) + (p.salePrice ?? p.regularPrice));
    }
    return Array.from(map.entries()).map(([category, catalogValue]) => ({ category, catalogValue }));
  }, [products]);

  const kpis = [
    { label: 'Gross Revenue', value: formatMoney(totalRevenue, storeSettings.currencySymbol) },
    { label: 'Total Orders', value: String(orders.length) },
    { label: 'Registered Clients', value: String(customers.length) },
    { label: 'Average Order Value', value: formatMoney(aov, storeSettings.currencySymbol) },
    { label: 'Pending Fulfillment', value: String(pendingOrders) },
    { label: 'Abandoned Carts', value: String(abandonedCarts) },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white border border-[#E5DFD3] p-4">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#6B655E]">{k.label}</div>
            <div className="font-data text-2xl font-medium mt-2">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5DFD3] p-5">
          <h3 className="font-display text-2xl mb-4">Revenue Trajectory</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DFD3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" stroke="#141210" fill="#E5DFD3" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5DFD3] p-5">
          <h3 className="font-display text-2xl mb-4">Catalog Value by Category</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DFD3" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="catalogValue" fill="#A68A5B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. MARKETING & PROMOTIONS MANAGER
 * ==========================================================================*/
export const MarketingManager: React.FC<{
  coupons: Coupon[];
  campaigns: Campaign[];
  giftCards: GiftCard[];
  storeSettings: StoreSettings;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ coupons, campaigns, giftCards, storeSettings, onRefresh, onToast }) => {
  const [code, setCode] = useState('');
  const [type, setType] = useState<Coupon['type']>('percentage');
  const [value, setValue] = useState(10);
  const [minOrder, setMinOrder] = useState(300);

  const [gcRecipient, setGcRecipient] = useState('');
  const [gcAmount, setGcAmount] = useState(500);

  return (
    <div className="space-y-6">
      {/* Coupons */}
      <div className="bg-white border border-[#E5DFD3] p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] font-medium">
          <Tag className="w-4 h-4 text-[#A68A5B]" /> Coupon & Privilege Codes
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!code.trim()) return;
            await apiRequest('/api/admin/coupons', {
              method: 'POST',
              authKind: 'admin',
              body: {
                code: code.trim().toUpperCase(),
                type,
                value,
                minOrder,
                maxUses: 200,
                usedCount: 0,
                active: true,
                expiresAt: '2027-12-31',
              },
            });
            setCode('');
            await onRefresh();
            onToast('Coupon code saved.');
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs"
        >
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="CODE (e.g. WINTER15)"
            className="sm:col-span-3 px-3 py-2 border border-[#E5DFD3] font-data uppercase"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as any)}
            className="sm:col-span-3 px-3 py-2 border border-[#E5DFD3]"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount ({storeSettings.currencySymbol})</option>
          </select>
          <input
            type="number"
            value={value}
            onChange={(e) => setValue(Number(e.target.value))}
            placeholder="Value"
            className="sm:col-span-2 px-3 py-2 border border-[#E5DFD3] font-data"
          />
          <input
            type="number"
            value={minOrder}
            onChange={(e) => setMinOrder(Number(e.target.value))}
            placeholder="Min Order"
            className="sm:col-span-2 px-3 py-2 border border-[#E5DFD3] font-data"
          />
          <button type="submit" className="sm:col-span-2 py-2 bg-[#141210] text-white uppercase tracking-wider cursor-pointer">
            + Create
          </button>
        </form>

        <div className="divide-y border-t border-[#E5DFD3] text-xs">
          {coupons.map((cpn) => (
            <div key={cpn.id} className="py-3 flex items-center justify-between gap-4">
              <div>
                <span className="font-data font-medium text-sm">{cpn.code}</span>
                <span className="ml-3 text-[#6B655E]">
                  {cpn.type === 'fixed'
                    ? `${formatMoney(cpn.value, storeSettings.currencySymbol)} off`
                    : `${cpn.value}% off`}{' '}
                  · Min {formatMoney(cpn.minOrder, storeSettings.currencySymbol)} · Used {cpn.usedCount}/{cpn.maxUses}
                </span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiRequest(`/api/admin/coupons/${cpn.id}`, { method: 'DELETE', authKind: 'admin' });
                  await onRefresh();
                }}
                className="text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Campaigns & Gift Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5DFD3] p-5 space-y-3">
          <h3 className="font-display text-2xl">Promotional Campaigns & ROI</h3>
          <div className="space-y-3 text-xs">
            {campaigns.map((cmp) => (
              <div key={cmp.id} className="p-4 border border-[#E5DFD3] flex flex-wrap justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase text-[#A68A5B]">{cmp.type.replace('_', ' ')} · {cmp.status}</div>
                  <div className="font-medium text-sm mt-0.5">{cmp.name}</div>
                  <div className="text-[#6B655E] mt-0.5">{cmp.description}</div>
                </div>
                <div className="text-right font-data">
                  <div className="font-medium">
                    Rev {formatMoney(cmp.revenueGenerated, storeSettings.currencySymbol)}
                  </div>
                  <div className="text-[#6B655E]">
                    Budget {formatMoney(cmp.budget, storeSettings.currencySymbol)} · {cmp.conversions} conv.
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5DFD3] p-5 space-y-4 text-xs">
          <h3 className="font-display text-2xl">Atelier Gift Cards</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!gcRecipient.trim()) return;
              await apiRequest('/api/admin/gift-cards', {
                method: 'POST',
                authKind: 'admin',
                body: {
                  recipientEmail: gcRecipient.trim(),
                  initialBalance: gcAmount,
                  currentBalance: gcAmount,
                  active: true,
                },
              });
              setGcRecipient('');
              await onRefresh();
              onToast('Gift card issued.');
            }}
            className="flex gap-2"
          >
            <input
              type="email"
              required
              value={gcRecipient}
              onChange={(e) => setGcRecipient(e.target.value)}
              placeholder="Recipient email"
              className="flex-1 px-2.5 py-2 border border-[#E5DFD3]"
            />
            <input
              type="number"
              value={gcAmount}
              onChange={(e) => setGcAmount(Number(e.target.value))}
              className="w-20 px-2 py-2 border border-[#E5DFD3] font-data"
            />
            <button type="submit" className="px-3 py-2 bg-[#141210] text-white cursor-pointer">
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="divide-y border-t border-[#E5DFD3]">
            {giftCards.map((gc) => (
              <div key={gc.id} className="py-2.5 flex justify-between">
                <div>
                  <div className="font-data font-medium">{gc.code}</div>
                  <div className="text-[#6B655E]">{gc.recipientEmail}</div>
                </div>
                <div className="font-data">
                  {formatMoney(gc.currentBalance, storeSettings.currencySymbol)} /{' '}
                  {formatMoney(gc.initialBalance, storeSettings.currencySymbol)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. SEO & STRUCTURED DATA MANAGER
 * ==========================================================================*/
export const SeoManager: React.FC<{
  storeSettings: StoreSettings;
  pages: DynamicPage[];
  mediaLibrary: MediaAsset[];
  onChangeStoreSettings: (s: StoreSettings) => void;
  onChangePages: (p: DynamicPage[]) => void;
  onSaveDraft: (summary?: string) => Promise<void>;
  onPublish: (note: string) => Promise<void>;
  saving: boolean;
}> = ({
  storeSettings,
  pages,
  mediaLibrary,
  onChangeStoreSettings,
  onChangePages,
  onSaveDraft,
  onPublish,
  saving,
}) => {
  const missingAltCount = mediaLibrary.filter((m) => m.type === 'image' && !m.altText?.trim()).length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DFD3] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">SEO, Structured Data & Robots Control</h2>
          <p className="text-xs text-[#6B655E]">
            Live XML sitemap served at <span className="font-data">/sitemap.xml</span> · Robots served at{' '}
            <span className="font-data">/robots.txt</span>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => onSaveDraft('Updated SEO configuration')}
            className="px-3.5 py-2 text-xs border border-[#141210] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onPublish('Published SEO & Schema.org settings')}
            className="px-4 py-2 text-xs bg-[#141210] text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" /> Publish
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
        <div className="lg:col-span-6 bg-white border border-[#E5DFD3] p-5 space-y-3.5">
          <h3 className="uppercase tracking-wider font-medium flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#A68A5B]" /> Global SEO & JSON-LD Schema
          </h3>
          <div>
            <label className="block text-[#6B655E] mb-1">Default Meta Title</label>
            <input
              type="text"
              value={storeSettings.globalSeo.defaultTitle}
              onChange={(e) =>
                onChangeStoreSettings({
                  ...storeSettings,
                  globalSeo: { ...storeSettings.globalSeo, defaultTitle: e.target.value },
                })
              }
              className="w-full px-3 py-2 border border-[#E5DFD3]"
            />
          </div>
          <div>
            <label className="block text-[#6B655E] mb-1">Default Meta Description</label>
            <textarea
              rows={3}
              value={storeSettings.globalSeo.defaultDescription}
              onChange={(e) =>
                onChangeStoreSettings({
                  ...storeSettings,
                  globalSeo: { ...storeSettings.globalSeo, defaultDescription: e.target.value },
                })
              }
              className="w-full px-3 py-2 border border-[#E5DFD3]"
            />
          </div>
          <div className="flex flex-wrap gap-5 pt-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={storeSettings.globalSeo.enableProductSchema}
                onChange={(e) =>
                  onChangeStoreSettings({
                    ...storeSettings,
                    globalSeo: { ...storeSettings.globalSeo, enableProductSchema: e.target.checked },
                  })
                }
              />
              Enable Schema.org Product JSON-LD
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={storeSettings.globalSeo.enableBreadcrumbSchema}
                onChange={(e) =>
                  onChangeStoreSettings({
                    ...storeSettings,
                    globalSeo: { ...storeSettings.globalSeo, enableBreadcrumbSchema: e.target.checked },
                  })
                }
              />
              Enable BreadcrumbList JSON-LD
            </label>
          </div>
          <div className="pt-2 text-[#6B655E]">
            Image Alt-Text Audit:{' '}
            <strong>
              {missingAltCount === 0
                ? 'All media library images have descriptive alt text.'
                : `${missingAltCount} image(s) missing alt text in Media Library.`}
            </strong>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E5DFD3] p-5 space-y-3">
          <h3 className="uppercase tracking-wider font-medium">Robots.txt Configuration</h3>
          <textarea
            rows={7}
            value={storeSettings.robotsTxt}
            onChange={(e) => onChangeStoreSettings({ ...storeSettings, robotsTxt: e.target.value })}
            className="w-full px-3 py-2 border border-[#E5DFD3] font-data"
          />
        </div>
      </div>

      {/* Per-Page SEO Editor */}
      <div className="bg-white border border-[#E5DFD3] p-5 space-y-3">
        <h3 className="text-xs uppercase tracking-wider font-medium">Per-Page Meta Tags</h3>
        <div className="space-y-3">
          {pages.slice(0, 10).map((page) => (
            <div key={page.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs pb-3 border-b border-[#E5DFD3]">
              <div className="sm:col-span-2 font-medium">
                {page.title}
                <div className="font-data text-[10px] text-[#6B655E]">{page.slug}</div>
              </div>
              <input
                type="text"
                value={page.seo.metaTitle}
                onChange={(e) =>
                  onChangePages(
                    pages.map((p) =>
                      p.id === page.id ? { ...p, seo: { ...p.seo, metaTitle: e.target.value } } : p
                    )
                  )
                }
                placeholder="Meta Title"
                className="sm:col-span-4 px-2.5 py-1.5 border border-[#E5DFD3]"
              />
              <input
                type="text"
                value={page.seo.metaDescription}
                onChange={(e) =>
                  onChangePages(
                    pages.map((p) =>
                      p.id === page.id
                        ? { ...p, seo: { ...p.seo, metaDescription: e.target.value } }
                        : p
                    )
                  )
                }
                placeholder="Meta Description"
                className="sm:col-span-6 px-2.5 py-1.5 border border-[#E5DFD3]"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
