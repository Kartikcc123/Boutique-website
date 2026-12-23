import React from 'react';
import { Palette, Plus, Save, Trash2, UploadCloud } from 'lucide-react';
import type { StoreSettings, ThemeSettings } from '../../types/commerce';

interface ThemeCustomizerProps {
  storeSettings: StoreSettings;
  themeSettings: ThemeSettings;
  themePresets: ThemeSettings[];
  onChangeStoreSettings: (next: StoreSettings) => void;
  onChangeThemeSettings: (next: ThemeSettings) => void;
  onSaveDraft: (summary?: string) => Promise<void>;
  onPublish: (note: string) => Promise<void>;
  saving: boolean;
}

const DISPLAY_FONTS = [
  "'Cormorant Garamond', Georgia, serif",
  "'Playfair Display', Georgia, serif",
  "Georgia, serif",
];

const BODY_FONTS = [
  "'Plus Jakarta Sans', system-ui, sans-serif",
  "'DM Sans', system-ui, sans-serif",
  "system-ui, sans-serif",
];

export const ThemeCustomizer: React.FC<ThemeCustomizerProps> = ({
  storeSettings,
  themeSettings,
  themePresets,
  onChangeStoreSettings,
  onChangeThemeSettings,
  onSaveDraft,
  onPublish,
  saving,
}) => {
  const updateColor = (key: keyof ThemeSettings['colors'], value: string) => {
    onChangeThemeSettings({
      ...themeSettings,
      colors: { ...themeSettings.colors, [key]: value },
    });
  };

  const updateLayout = <K extends keyof ThemeSettings['layout']>(
    key: K,
    value: ThemeSettings['layout'][K]
  ) => {
    onChangeThemeSettings({
      ...themeSettings,
      layout: { ...themeSettings.layout, [key]: value },
    });
  };

  const addFlagship = () => {
    onChangeStoreSettings({
      ...storeSettings,
      flagshipLocations: [
        ...storeSettings.flagshipLocations,
        {
          id: `salon-${Date.now()}`,
          name: `${storeSettings.brandName} — New Salon`,
          city: 'London',
          address: '24 Mount Street, Mayfair, London W1K 2TH, UK',
          phone: '+44 20 7946 0123',
          hours: 'Mon–Sat 10:00 – 19:00',
          lat: 51.5091,
          lng: -0.1516,
          services: ['Private Styling'],
        },
      ],
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DFD3] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Brand Identity & Complete Theme Studio</h2>
          <p className="text-xs text-[#6B655E]">
            Rebrand store name, typography, colors, header/footer/card styles, and flagship salons without writing code.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => onSaveDraft('Saved Theme & Brand Identity draft')}
            className="px-3.5 py-2 text-xs border border-[#141210] inline-flex items-center gap-1.5 hover:bg-[#F3EFE7] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onPublish('Published Theme & Brand Identity update')}
            className="px-4 py-2 text-xs bg-[#141210] text-white inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" /> Publish Theme
          </button>
        </div>
      </div>

      {/* Ready-Made Boutique Theme Presets */}
      <div className="bg-white border border-[#E5DFD3] p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] font-medium">
          <Palette className="w-4 h-4 text-[#A68A5B]" /> Ready-Made Boutique Themes
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {themePresets.map((preset) => {
            const active = themeSettings.presetId === preset.presetId;
            return (
              <button
                key={preset.presetId}
                type="button"
                onClick={() => onChangeThemeSettings(JSON.parse(JSON.stringify(preset)))}
                className={`p-4 border text-left transition-all cursor-pointer ${
                  active ? 'border-[#141210] ring-1 ring-[#141210]' : 'border-[#E5DFD3] hover:border-[#A68A5B]'
                }`}
              >
                <div className="flex gap-1.5 mb-3">
                  {[preset.colors.bg, preset.colors.surface, preset.colors.primary, preset.colors.accent].map(
                    (swatch, i) => (
                      <span
                        key={i}
                        className="w-6 h-6 border border-black/10"
                        style={{ backgroundColor: swatch }}
                      />
                    )
                  )}
                </div>
                <div className="text-sm font-medium">{preset.presetName}</div>
                <div className="text-[11px] text-[#6B655E] mt-0.5 capitalize">
                  {preset.mode} mode · {preset.layout.headerStyle} header
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Brand Identity & Store Config */}
        <div className="lg:col-span-6 bg-white border border-[#E5DFD3] p-6 space-y-4">
          <h3 className="text-xs uppercase tracking-[0.16em] font-medium pb-2 border-b border-[#E5DFD3]">
            Brand Identity & Storefront Settings
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Store / Brand Name</label>
              <input
                type="text"
                value={storeSettings.brandName}
                onChange={(e) => onChangeStoreSettings({ ...storeSettings, brandName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E5DFD3]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Currency & Symbol</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={storeSettings.currency}
                  onChange={(e) => onChangeStoreSettings({ ...storeSettings, currency: e.target.value })}
                  className="w-24 px-3 py-2 text-sm border border-[#E5DFD3] font-data"
                />
                <input
                  type="text"
                  value={storeSettings.currencySymbol}
                  onChange={(e) => onChangeStoreSettings({ ...storeSettings, currencySymbol: e.target.value })}
                  className="w-16 px-3 py-2 text-sm border border-[#E5DFD3] font-data"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[#6B655E] mb-1">Brand Tagline</label>
            <input
              type="text"
              value={storeSettings.tagline}
              onChange={(e) => onChangeStoreSettings({ ...storeSettings, tagline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#E5DFD3]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[#6B655E] mb-1">Brand Description</label>
            <textarea
              rows={3}
              value={storeSettings.description}
              onChange={(e) => onChangeStoreSettings({ ...storeSettings, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-[#E5DFD3]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Logo Image URL (optional)</label>
              <input
                type="text"
                value={storeSettings.logoUrl}
                onChange={(e) => onChangeStoreSettings({ ...storeSettings, logoUrl: e.target.value })}
                placeholder="Leaves wordmark if blank"
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Favicon URL</label>
              <input
                type="text"
                value={storeSettings.faviconUrl}
                onChange={(e) => onChangeStoreSettings({ ...storeSettings, faviconUrl: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#E5DFD3] space-y-3">
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={storeSettings.announcementEnabled}
                onChange={(e) =>
                  onChangeStoreSettings({ ...storeSettings, announcementEnabled: e.target.checked })
                }
              />
              Enable Top Announcement Bar
            </label>
            <input
              type="text"
              value={storeSettings.announcementText}
              onChange={(e) => onChangeStoreSettings({ ...storeSettings, announcementText: e.target.value })}
              placeholder="Announcement bar message"
              className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
            />
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#E5DFD3]">
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Contact Email</label>
              <input
                type="email"
                value={storeSettings.contactEmail}
                onChange={(e) => onChangeStoreSettings({ ...storeSettings, contactEmail: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Free Shipping Over</label>
              <input
                type="number"
                value={storeSettings.freeShippingThreshold}
                onChange={(e) =>
                  onChangeStoreSettings({ ...storeSettings, freeShippingThreshold: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] font-data"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Standard Shipping</label>
              <input
                type="number"
                value={storeSettings.shippingFee}
                onChange={(e) =>
                  onChangeStoreSettings({ ...storeSettings, shippingFee: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] font-data"
              />
            </div>
          </div>
        </div>

        {/* Design System Colors, Typography & Component Styles */}
        <div className="lg:col-span-6 bg-white border border-[#E5DFD3] p-6 space-y-5">
          <h3 className="text-xs uppercase tracking-[0.16em] font-medium pb-2 border-b border-[#E5DFD3]">
            Design System & Component Styles
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(
              [
                ['bg', 'Background'],
                ['surface', 'Surface'],
                ['border', 'Border'],
                ['text', 'Body Text'],
                ['muted', 'Muted Text'],
                ['primary', 'Primary'],
                ['primaryFg', 'Primary Text'],
                ['accent', 'Accent'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[10px] uppercase text-[#6B655E] mb-1">{label}</label>
                <div className="flex items-center gap-1.5 border border-[#E5DFD3] p-1">
                  <input
                    type="color"
                    value={themeSettings.colors[key]}
                    onChange={(e) => updateColor(key, e.target.value)}
                    className="w-6 h-6 cursor-pointer"
                  />
                  <span className="text-[11px] font-data">{themeSettings.colors[key]}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Heading Font</label>
              <select
                value={themeSettings.typography.displayFont}
                onChange={(e) =>
                  onChangeThemeSettings({
                    ...themeSettings,
                    typography: { ...themeSettings.typography, displayFont: e.target.value },
                  })
                }
                className="w-full px-2.5 py-2 text-xs border border-[#E5DFD3]"
              >
                {DISPLAY_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f.split(',')[0].replace(/'/g, '')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Body Font</label>
              <select
                value={themeSettings.typography.bodyFont}
                onChange={(e) =>
                  onChangeThemeSettings({
                    ...themeSettings,
                    typography: { ...themeSettings.typography, bodyFont: e.target.value },
                  })
                }
                className="w-full px-2.5 py-2 text-xs border border-[#E5DFD3]"
              >
                {BODY_FONTS.map((f) => (
                  <option key={f} value={f}>
                    {f.split(',')[0].replace(/'/g, '')}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Border Radius (px)</label>
              <input
                type="number"
                min={0}
                max={24}
                value={themeSettings.layout.borderRadiusPx}
                onChange={(e) => updateLayout('borderRadiusPx', Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] font-data"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Container Max (px)</label>
              <input
                type="number"
                min={960}
                max={1600}
                value={themeSettings.layout.containerMaxWidthPx}
                onChange={(e) => updateLayout('containerMaxWidthPx', Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] font-data"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Section Spacing (px)</label>
              <input
                type="number"
                min={24}
                max={140}
                value={themeSettings.layout.sectionSpacingPx}
                onChange={(e) => updateLayout('sectionSpacingPx', Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] font-data"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Header Style</label>
              <select
                value={themeSettings.layout.headerStyle}
                onChange={(e) => updateLayout('headerStyle', e.target.value as any)}
                className="w-full px-2 py-1.5 text-xs border border-[#E5DFD3]"
              >
                <option value="minimal">Minimal</option>
                <option value="centered">Centered</option>
                <option value="editorial">Editorial</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Footer Style</label>
              <select
                value={themeSettings.layout.footerStyle}
                onChange={(e) => updateLayout('footerStyle', e.target.value as any)}
                className="w-full px-2 py-1.5 text-xs border border-[#E5DFD3]"
              >
                <option value="columns">Columns</option>
                <option value="minimal">Minimal</option>
                <option value="atelier">Atelier</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Product Card</label>
              <select
                value={themeSettings.layout.productCardStyle}
                onChange={(e) => updateLayout('productCardStyle', e.target.value as any)}
                className="w-full px-2 py-1.5 text-xs border border-[#E5DFD3]"
              >
                <option value="editorial">Editorial</option>
                <option value="bordered">Bordered</option>
                <option value="minimal">Minimal</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Button Design</label>
              <select
                value={themeSettings.layout.buttonStyle}
                onChange={(e) => updateLayout('buttonStyle', e.target.value as any)}
                className="w-full px-2 py-1.5 text-xs border border-[#E5DFD3]"
              >
                <option value="solid">Solid</option>
                <option value="outline">Outline</option>
                <option value="underline">Editorial Underline</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Navigation Style</label>
              <select
                value={themeSettings.layout.navStyle}
                onChange={(e) => updateLayout('navStyle', e.target.value as any)}
                className="w-full px-2 py-1.5 text-xs border border-[#E5DFD3]"
              >
                <option value="mega">Mega Menu</option>
                <option value="clean">Clean Bar</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#6B655E] mb-1">Color Mode</label>
              <select
                value={themeSettings.mode}
                onChange={(e) =>
                  onChangeThemeSettings({ ...themeSettings, mode: e.target.value as 'light' | 'dark' })
                }
                className="w-full px-2 py-1.5 text-xs border border-[#E5DFD3]"
              >
                <option value="light">Light Editorial</option>
                <option value="dark">Dark Couture</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Flagship Boutiques Manager (Feeds Google Maps Store Locator) */}
      <div className="bg-white border border-[#E5DFD3] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs uppercase tracking-[0.16em] font-medium">
              Flagship Boutiques (Google Maps Locator Data)
            </h3>
            <p className="text-xs text-[#6B655E] mt-0.5">
              Update or add flagship boutique pins displayed on your storefront map.
            </p>
          </div>
          <button
            type="button"
            onClick={addFlagship}
            className="px-3 py-1.5 text-xs bg-[#141210] text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Salon
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {storeSettings.flagshipLocations.map((loc, idx) => (
            <div key={loc.id} className="p-4 border border-[#E5DFD3] space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <input
                  type="text"
                  value={loc.name}
                  onChange={(e) => {
                    const next = [...storeSettings.flagshipLocations];
                    next[idx] = { ...loc, name: e.target.value };
                    onChangeStoreSettings({ ...storeSettings, flagshipLocations: next });
                  }}
                  className="font-medium border-b border-transparent focus:border-[#141210] outline-none flex-1 mr-2"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChangeStoreSettings({
                      ...storeSettings,
                      flagshipLocations: storeSettings.flagshipLocations.filter((l) => l.id !== loc.id),
                    })
                  }
                  className="text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={loc.address}
                onChange={(e) => {
                  const next = [...storeSettings.flagshipLocations];
                  next[idx] = { ...loc, address: e.target.value };
                  onChangeStoreSettings({ ...storeSettings, flagshipLocations: next });
                }}
                className="w-full px-2 py-1 border border-[#E5DFD3]"
                placeholder="Street address"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.0001"
                  value={loc.lat}
                  onChange={(e) => {
                    const next = [...storeSettings.flagshipLocations];
                    next[idx] = { ...loc, lat: Number(e.target.value) };
                    onChangeStoreSettings({ ...storeSettings, flagshipLocations: next });
                  }}
                  className="px-2 py-1 border border-[#E5DFD3] font-data"
                  placeholder="Lat"
                />
                <input
                  type="number"
                  step="0.0001"
                  value={loc.lng}
                  onChange={(e) => {
                    const next = [...storeSettings.flagshipLocations];
                    next[idx] = { ...loc, lng: Number(e.target.value) };
                    onChangeStoreSettings({ ...storeSettings, flagshipLocations: next });
                  }}
                  className="px-2 py-1 border border-[#E5DFD3] font-data"
                  placeholder="Lng"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
