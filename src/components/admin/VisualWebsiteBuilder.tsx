import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  GitCompare,
  GripVertical,
  History,
  Image as ImageIcon,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type {
  CategoryItem,
  CollectionItem,
  DynamicPage,
  MediaAsset,
  PageSection,
  Product,
  SectionType,
  SiteVersion,
  StoreSettings,
  ThemeSettings,
} from '../../types/commerce';
import { buildThemeStyleVars } from '../../lib/themeUtils';
import { SectionRenderer } from '../storefront/SectionRenderer';

const SECTION_CATALOG: { type: SectionType; label: string; defaultContent: Record<string, any> }[] = [
  { type: 'hero', label: 'Hero Banner', defaultContent: { eyebrow: 'New Season', headline: 'Architectural Luxury', subheadline: 'Crafted in limited runs.', primaryCtaLabel: 'Shop Now', primaryCtaHref: '/shop', image: '' } },
  { type: 'announcement', label: 'Announcement Strip', defaultContent: { text: 'Complimentary Express Delivery on Atelier Orders', href: '/shop' } },
  { type: 'image_slider', label: 'Editorial Image Slider', defaultContent: { slides: [{ title: 'Seasonal Capsule', subtitle: 'Crafted in Como & Paris', image: '', ctaLabel: 'Explore', ctaHref: '/collections' }] } },
  { type: 'featured_collections', label: 'Featured Collections', defaultContent: { heading: 'Curated Seasonal Capsules', subheading: 'Explore limited chapters.' } },
  { type: 'shop_by_category', label: 'Shop by Category', defaultContent: { heading: 'Shop by Category', subheading: 'Tailoring, knitwear, and leather goods.' } },
  { type: 'new_arrivals', label: 'New Arrivals Grid', defaultContent: { heading: 'New Arrivals', subheading: 'Fresh from the atelier.', limit: 4, ctaLabel: 'View All', ctaHref: '/new-arrivals' } },
  { type: 'best_sellers', label: 'Best Sellers Grid', defaultContent: { heading: 'Signature Icons', subheading: 'Most loved silhouettes.', limit: 4, ctaLabel: 'View Best Sellers', ctaHref: '/best-sellers' } },
  { type: 'trending_products', label: 'Trending Products', defaultContent: { heading: 'Trending Now', subheading: 'Client favorites this week.', limit: 4, ctaLabel: 'Shop All', ctaHref: '/shop' } },
  { type: 'promo_banner', label: 'Promotional Banner', defaultContent: { eyebrow: 'Private Offer', heading: 'Complimentary Leather Monogramming', description: 'Personalize any structured calfskin bag.', ctaLabel: 'Explore', ctaHref: '/shop', image: '' } },
  { type: 'brand_story', label: 'Brand Story', defaultContent: { eyebrow: 'Our Craft', heading: 'Tailored Without Rush', body: 'Each piece is cut by hand in small European ateliers.', image: '', ctaLabel: 'Read More', ctaHref: '/our-story', metrics: [] } },
  { type: 'atelier_3d', label: '3D Atelier Showcase', defaultContent: { eyebrow: 'Interactive 3D', heading: 'Sculptural Atelier Viewer', subheading: 'Orbit and inspect materials in real time.' } },
  { type: 'flagship_map', label: 'Flagship Boutiques Map', defaultContent: { eyebrow: 'Salons', heading: 'Visit Our Flagships', subheading: 'Locate salons and nearby landmarks.' } },
  { type: 'lookbook_gallery', label: 'Lookbook Gallery', defaultContent: { heading: 'Editorial Lookbook', subheading: 'Tonal layering inspiration.', items: [] } },
  { type: 'instagram_feed', label: 'Instagram Feed', defaultContent: { heading: '@maisonvalen', subheading: 'Moments from our salons and clients.' } },
  { type: 'testimonials', label: 'Client Testimonials', defaultContent: { heading: 'Client Impressions', items: [{ quote: 'Impeccable drape and quiet refinement.', author: 'Private Client', role: 'Paris' }] } },
  { type: 'newsletter', label: 'Newsletter Subscription', defaultContent: { heading: 'Join the Private List', subheading: 'Receive early access to numbered drops.', buttonLabel: 'Subscribe', placeholder: 'Enter your email' } },
  { type: 'rich_content', label: 'Editorial Rich Content', defaultContent: { eyebrow: 'Editorial', heading: 'Custom Content Block', body: 'Write your story, lookbook notes, or policy details here.', image: '' } },
  { type: 'faq_accordion', label: 'FAQ Accordion', defaultContent: { heading: 'Frequently Asked Questions', items: [{ q: 'How does express delivery work?', a: 'Orders ship within 24 hours via courier.' }] } },
];

interface VisualWebsiteBuilderProps {
  draftPages: DynamicPage[];
  publishedPages: DynamicPage[];
  storeSettings: StoreSettings;
  themeSettings: ThemeSettings;
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  versions: SiteVersion[];
  mediaLibrary: MediaAsset[];
  initialPageId?: string;
  onUpdateDraftPages: (pages: DynamicPage[]) => void;
  onSaveDraft: (summary?: string) => Promise<void>;
  onPublish: (note: string) => Promise<void>;
  onRollback: (versionId: string) => Promise<void>;
  saving: boolean;
}

export const VisualWebsiteBuilder: React.FC<VisualWebsiteBuilderProps> = ({
  draftPages,
  publishedPages,
  storeSettings,
  themeSettings,
  products,
  categories,
  collections,
  versions,
  mediaLibrary,
  initialPageId,
  onUpdateDraftPages,
  onSaveDraft,
  onPublish,
  onRollback,
  saving,
}) => {
  const [activePageId, setActivePageId] = useState<string>(initialPageId || draftPages[0]?.id || 'page-home');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showDiffModal, setShowDiffModal] = useState(false);
  const [showVersionsModal, setShowVersionsModal] = useState(false);
  const [publishNote, setPublishNote] = useState('');
  const [mediaTargetField, setMediaTargetField] = useState<'content.image' | 'style.backgroundImage' | null>(null);

  const activePage = draftPages.find((p) => p.id === activePageId) || draftPages[0];
  const sections = useMemo(
    () => [...(activePage?.sections || [])].sort((a, b) => a.order - b.order),
    [activePage]
  );
  const selectedSection = sections.find((s) => s.id === selectedSectionId) || sections[0];

  const updateSections = (nextSections: PageSection[]) => {
    const normalized = nextSections.map((s, idx) => ({ ...s, order: idx }));
    const nextPages = draftPages.map((p) =>
      p.id === activePage.id ? { ...p, sections: normalized, updatedAt: new Date().toISOString() } : p
    );
    onUpdateDraftPages(nextPages);
  };

  const handleDropReorder = (targetIdx: number) => {
    if (dragIndex === null || dragIndex === targetIdx) return;
    const next = [...sections];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIdx, 0, moved);
    updateSections(next);
    setDragIndex(null);
  };

  const moveSection = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateSections(next);
  };

  const addSection = (type: SectionType) => {
    const spec = SECTION_CATALOG.find((s) => s.type === type)!;
    const newSec: PageSection = {
      id: `sec-${Date.now()}`,
      type,
      label: spec.label,
      visible: true,
      order: sections.length,
      content: JSON.parse(JSON.stringify(spec.defaultContent)),
      style: { paddingY: 64, maxWidth: type === 'hero' ? 'full' : 'container', columns: 4, alignment: 'left' },
      responsive: { hideOnMobile: false, hideOnTablet: false, mobileColumns: 1, tabletColumns: 2 },
    };
    updateSections([...sections, newSec]);
    setSelectedSectionId(newSec.id);
    setShowAddMenu(false);
  };

  const duplicateSection = (sec: PageSection) => {
    const clone: PageSection = {
      ...JSON.parse(JSON.stringify(sec)),
      id: `sec-${Date.now()}`,
      label: `${sec.label} (Copy)`,
    };
    const idx = sections.findIndex((s) => s.id === sec.id);
    const next = [...sections];
    next.splice(idx + 1, 0, clone);
    updateSections(next);
    setSelectedSectionId(clone.id);
  };

  const deleteSection = (id: string) => {
    updateSections(sections.filter((s) => s.id !== id));
    if (selectedSectionId === id) setSelectedSectionId('');
  };

  const patchSelected = (updater: (sec: PageSection) => PageSection) => {
    if (!selectedSection) return;
    updateSections(sections.map((s) => (s.id === selectedSection.id ? updater(s) : s)));
  };

  // Compute diff summary between draft and published
  const diffLines = useMemo(() => {
    const lines: string[] = [];
    for (const dp of draftPages) {
      const pp = publishedPages.find((p) => p.id === dp.id);
      if (!pp) {
        lines.push(`+ New page "${dp.title}" (${dp.slug})`);
        continue;
      }
      if (dp.sections.length !== pp.sections.length) {
        lines.push(`• "${dp.title}": ${pp.sections.length} → ${dp.sections.length} sections`);
      }
      if (JSON.stringify(dp.sections) !== JSON.stringify(pp.sections)) {
        lines.push(`• "${dp.title}": Section content, ordering, or styling modified`);
      }
    }
    return lines;
  }, [draftPages, publishedPages]);

  const previewWidthClass =
    viewport === 'mobile' ? 'max-w-[390px]' : viewport === 'tablet' ? 'max-w-[820px]' : 'w-full';

  return (
    <div className="space-y-4">
      {/* Top Builder Toolbar */}
      <div className="bg-white border border-[#E5DFD3] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activePage?.id || ''}
            onChange={(e) => {
              setActivePageId(e.target.value);
              setSelectedSectionId('');
            }}
            aria-label="Select page to edit"
            className="px-3 py-2 text-xs font-medium border border-[#E5DFD3] bg-[#FBF9F5] outline-none"
          >
            {draftPages.map((p) => (
              <option key={p.id} value={p.id}>
                Page: {p.title} ({p.slug})
              </option>
            ))}
          </select>

          <div className="flex items-center border border-[#E5DFD3]">
            {(
              [
                ['desktop', Monitor, 'Desktop'],
                ['tablet', Tablet, 'Tablet'],
                ['mobile', Smartphone, 'Mobile'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setViewport(id)}
                title={label}
                className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer ${
                  viewport === id ? 'bg-[#141210] text-white' : 'text-[#6B655E] hover:bg-[#F3EFE7]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDiffModal(true)}
            className="px-3 py-2 text-xs border border-[#E5DFD3] inline-flex items-center gap-1.5 hover:bg-[#F3EFE7] cursor-pointer"
          >
            <GitCompare className="w-3.5 h-3.5" /> Diff ({diffLines.length})
          </button>
          <button
            type="button"
            onClick={() => setShowVersionsModal(true)}
            className="px-3 py-2 text-xs border border-[#E5DFD3] inline-flex items-center gap-1.5 hover:bg-[#F3EFE7] cursor-pointer"
          >
            <History className="w-3.5 h-3.5" /> Versions ({versions.length})
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onSaveDraft(`Updated ${activePage?.title} in Visual Website Builder`)}
            className="px-3.5 py-2 text-xs border border-[#141210] text-[#141210] inline-flex items-center gap-1.5 hover:bg-[#F3EFE7] cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onPublish(publishNote || `Published ${activePage?.title} layout`)}
            className="px-4 py-2 text-xs bg-[#141210] text-[#FBF9F5] inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-3.5 h-3.5" /> Publish Live
          </button>
        </div>
      </div>

      {/* 3-Column Builder Workspace: Sections Rail | Live Preview | Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left: Drag-and-Drop Section Layers */}
        <div className="xl:col-span-3 bg-white border border-[#E5DFD3] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-[0.16em] font-medium">
              Sections ({sections.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAddMenu((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-[#141210] text-white cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Section
            </button>
          </div>

          {showAddMenu && (
            <div className="p-2 border border-[#E5DFD3] bg-[#FBF9F5] max-h-60 overflow-y-auto space-y-1">
              {SECTION_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => addSection(item.type)}
                  className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-white flex items-center justify-between cursor-pointer"
                >
                  <span>{item.label}</span>
                  <Plus className="w-3 h-3 opacity-60" />
                </button>
              ))}
            </div>
          )}

          <div className="space-y-1.5 max-h-[640px] overflow-y-auto pr-0.5">
            {sections.map((sec, idx) => {
              const active = selectedSection?.id === sec.id;
              return (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropReorder(idx)}
                  onClick={() => setSelectedSectionId(sec.id)}
                  className={`p-2.5 border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'border-[#141210] bg-[#F3EFE7]'
                      : 'border-[#E5DFD3] bg-white hover:bg-[#FBF9F5]'
                  } ${!sec.visible ? 'opacity-50' : ''}`}
                >
                  <GripVertical className="w-3.5 h-3.5 text-[#8A8278] shrink-0 cursor-grab" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{sec.label}</div>
                    <div className="text-[10px] text-[#6B655E] font-data">{sec.type}</div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      title="Move up"
                      className="p-1 hover:bg-white cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      title="Move down"
                      className="p-1 hover:bg-white cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSections(
                          sections.map((s) => (s.id === sec.id ? { ...s, visible: !s.visible } : s))
                        )
                      }
                      title={sec.visible ? 'Hide section' : 'Show section'}
                      className="p-1 hover:bg-white cursor-pointer"
                    >
                      {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateSection(sec)}
                      title="Duplicate section"
                      className="p-1 hover:bg-white cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(sec.id)}
                      title="Delete section"
                      className="p-1 hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center: Interactive Live Storefront Preview */}
        <div className="xl:col-span-6 bg-[#EAE6DF] border border-[#E5DFD3] p-4 min-h-[680px] overflow-x-auto">
          <div className="flex items-center justify-between mb-3 text-[11px] text-[#57534E]">
            <span>Live Storefront Preview · Click any section to edit</span>
            <span className="font-data uppercase">{viewport}</span>
          </div>
          <div
            className={`${previewWidthClass} mx-auto border border-[#D4CEC3] shadow-sm overflow-hidden transition-all`}
            style={buildThemeStyleVars(themeSettings)}
          >
            {sections.length === 0 ? (
              <div className="p-16 text-center text-sm text-[#6B655E]">
                This page has no custom sections yet. Click “Add Section” to design it visually.
              </div>
            ) : (
              <SectionRenderer
                sections={sections}
                storeSettings={storeSettings}
                themeSettings={themeSettings}
                products={products}
                categories={categories}
                collections={collections}
                wishlistIds={[]}
                onToggleWishlist={() => {}}
                onNavigate={() => {}}
                previewViewport={viewport}
                selectedSectionId={selectedSection?.id}
                onSelectSection={(id) => setSelectedSectionId(id)}
              />
            )}
          </div>
        </div>

        {/* Right: Deep Section Content, Style & Responsive Inspector */}
        <div className="xl:col-span-3 bg-white border border-[#E5DFD3] p-4 space-y-4 max-h-[760px] overflow-y-auto">
          {!selectedSection ? (
            <p className="text-xs text-[#6B655E]">Select a section to configure its content and layout.</p>
          ) : (
            <>
              <div className="pb-3 border-b border-[#E5DFD3]">
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#A68A5B]">
                  Inspector · {selectedSection.type}
                </div>
                <input
                  type="text"
                  value={selectedSection.label}
                  onChange={(e) => patchSelected((s) => ({ ...s, label: e.target.value }))}
                  className="w-full mt-1.5 px-2.5 py-1.5 text-sm font-medium border border-[#E5DFD3] outline-none"
                />
              </div>

              {/* Content Controls */}
              <div className="space-y-3">
                <div className="text-[11px] uppercase tracking-[0.14em] font-medium">Content</div>
                {['eyebrow', 'headline', 'heading', 'subheadline', 'subheading', 'text', 'primaryCtaLabel', 'primaryCtaHref', 'secondaryCtaLabel', 'secondaryCtaHref', 'ctaLabel', 'ctaHref', 'buttonLabel', 'placeholder'].map((field) => {
                  if (!(field in (selectedSection.content || {}))) return null;
                  return (
                    <div key={field}>
                      <label className="block text-[10px] uppercase tracking-wider text-[#6B655E] mb-1">
                        {field}
                      </label>
                      <input
                        type="text"
                        value={String(selectedSection.content[field] ?? '')}
                        onChange={(e) =>
                          patchSelected((s) => ({
                            ...s,
                            content: { ...s.content, [field]: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] outline-none"
                      />
                    </div>
                  );
                })}

                {['body', 'description'].map((field) => {
                  if (!(field in (selectedSection.content || {}))) return null;
                  return (
                    <div key={field}>
                      <label className="block text-[10px] uppercase tracking-wider text-[#6B655E] mb-1">
                        {field}
                      </label>
                      <textarea
                        rows={4}
                        value={String(selectedSection.content[field] ?? '')}
                        onChange={(e) =>
                          patchSelected((s) => ({
                            ...s,
                            content: { ...s.content, [field]: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] outline-none"
                      />
                    </div>
                  );
                })}

                {'image' in (selectedSection.content || {}) && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[#6B655E] mb-1">
                      Section Image URL
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={String(selectedSection.content.image ?? '')}
                        onChange={(e) =>
                          patchSelected((s) => ({
                            ...s,
                            content: { ...s.content, image: e.target.value },
                          }))
                        }
                        className="flex-1 px-2.5 py-1.5 text-xs border border-[#E5DFD3] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setMediaTargetField('content.image')}
                        className="px-2.5 py-1.5 text-xs border border-[#E5DFD3] hover:bg-[#F3EFE7] cursor-pointer"
                        title="Choose from Media Library"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {'limit' in (selectedSection.content || {}) && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[#6B655E] mb-1">
                      Product Limit
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={Number(selectedSection.content.limit) || 4}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          content: { ...s.content, limit: Number(e.target.value) },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-[#E5DFD3] outline-none font-data"
                    />
                  </div>
                )}
              </div>

              {/* Layout & Style Controls */}
              <div className="pt-4 border-t border-[#E5DFD3] space-y-3">
                <div className="text-[11px] uppercase tracking-[0.14em] font-medium">
                  Layout, Spacing & Colors
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Background</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={selectedSection.style?.backgroundColor || '#FBF9F5'}
                        onChange={(e) =>
                          patchSelected((s) => ({
                            ...s,
                            style: { ...s.style, backgroundColor: e.target.value },
                          }))
                        }
                        className="w-7 h-7 border border-[#E5DFD3] cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          patchSelected((s) => ({
                            ...s,
                            style: { ...s.style, backgroundColor: undefined },
                          }))
                        }
                        className="text-[10px] underline text-[#6B655E] cursor-pointer"
                      >
                        Auto
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Text Color</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={selectedSection.style?.textColor || '#1C1917'}
                        onChange={(e) =>
                          patchSelected((s) => ({
                            ...s,
                            style: { ...s.style, textColor: e.target.value },
                          }))
                        }
                        className="w-7 h-7 border border-[#E5DFD3] cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          patchSelected((s) => ({
                            ...s,
                            style: { ...s.style, textColor: undefined },
                          }))
                        }
                        className="text-[10px] underline text-[#6B655E] cursor-pointer"
                      >
                        Auto
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-[#6B655E] mb-1">Background Image</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={selectedSection.style?.backgroundImage || ''}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          style: { ...s.style, backgroundImage: e.target.value },
                        }))
                      }
                      placeholder="Optional background URL"
                      className="flex-1 px-2 py-1 text-xs border border-[#E5DFD3] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setMediaTargetField('style.backgroundImage')}
                      className="px-2 py-1 border border-[#E5DFD3] hover:bg-[#F3EFE7] cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Padding Y (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={180}
                      value={selectedSection.style?.paddingY ?? 64}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          style: { ...s.style, paddingY: Number(e.target.value) },
                        }))
                      }
                      className="w-full px-2 py-1 text-xs border border-[#E5DFD3] font-data"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Min Height (px)</label>
                    <input
                      type="number"
                      min={0}
                      max={960}
                      value={selectedSection.style?.minHeight ?? 0}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          style: { ...s.style, minHeight: Number(e.target.value) || undefined },
                        }))
                      }
                      className="w-full px-2 py-1 text-xs border border-[#E5DFD3] font-data"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Container Width</label>
                    <select
                      value={selectedSection.style?.maxWidth || 'container'}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          style: { ...s.style, maxWidth: e.target.value as any },
                        }))
                      }
                      className="w-full px-2 py-1 text-xs border border-[#E5DFD3]"
                    >
                      <option value="full">Full Bleed</option>
                      <option value="container">Container</option>
                      <option value="narrow">Narrow Editorial</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Desktop Columns</label>
                    <select
                      value={selectedSection.style?.columns || 4}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          style: { ...s.style, columns: Number(e.target.value) },
                        }))
                      }
                      className="w-full px-2 py-1 text-xs border border-[#E5DFD3] font-data"
                    >
                      {[1, 2, 3, 4].map((n) => (
                        <option key={n} value={n}>
                          {n} Col
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Alignment</label>
                    <select
                      value={selectedSection.style?.alignment || 'left'}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          style: { ...s.style, alignment: e.target.value as any },
                        }))
                      }
                      className="w-full px-2 py-1 text-xs border border-[#E5DFD3]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#6B655E] mb-1">Image Position</label>
                    <select
                      value={selectedSection.style?.imagePosition || 'right'}
                      onChange={(e) =>
                        patchSelected((s) => ({
                          ...s,
                          style: { ...s.style, imagePosition: e.target.value as any },
                        }))
                      }
                      className="w-full px-2 py-1 text-xs border border-[#E5DFD3]"
                    >
                      <option value="left">Left</option>
                      <option value="right">Right</option>
                      <option value="center">Center</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Responsive Controls */}
              <div className="pt-4 border-t border-[#E5DFD3] space-y-2.5">
                <div className="text-[11px] uppercase tracking-[0.14em] font-medium">
                  Responsive Controls
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedSection.responsive?.hideOnMobile)}
                    onChange={(e) =>
                      patchSelected((s) => ({
                        ...s,
                        responsive: { ...s.responsive, hideOnMobile: e.target.checked },
                      }))
                    }
                  />
                  Hide on Mobile
                </label>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedSection.responsive?.hideOnTablet)}
                    onChange={(e) =>
                      patchSelected((s) => ({
                        ...s,
                        responsive: { ...s.responsive, hideOnTablet: e.target.checked },
                      }))
                    }
                  />
                  Hide on Tablet
                </label>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Media Library Picker Modal */}
      {mediaTargetField && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6" onClick={() => setMediaTargetField(null)}>
          <div className="bg-white border border-[#E5DFD3] max-w-2xl w-full p-6 space-y-4 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Select from Media Library</h3>
              <button type="button" onClick={() => setMediaTargetField(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {mediaLibrary
                .filter((m) => m.type === 'image')
                .map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => {
                      if (mediaTargetField === 'content.image') {
                        patchSelected((s) => ({ ...s, content: { ...s.content, image: asset.url } }));
                      } else {
                        patchSelected((s) => ({ ...s, style: { ...s.style, backgroundImage: asset.url } }));
                      }
                      setMediaTargetField(null);
                    }}
                    className="border border-[#E5DFD3] hover:border-[#141210] overflow-hidden text-left cursor-pointer"
                  >
                    <img src={asset.url} alt={asset.altText || asset.name} className="w-full h-28 object-cover" />
                    <div className="p-2 text-[11px] truncate">{asset.name}</div>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Compare Draft vs Published Diff Modal */}
      {showDiffModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6" onClick={() => setShowDiffModal(false)}>
          <div className="bg-white border border-[#E5DFD3] max-w-lg w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Draft vs. Published Changes</h3>
              <button type="button" onClick={() => setShowDiffModal(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {diffLines.length === 0 ? (
              <p className="text-sm text-[#6B655E] flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700" /> Draft matches the currently published storefront.
              </p>
            ) : (
              <ul className="space-y-2 text-xs font-data bg-[#FBF9F5] p-4 border border-[#E5DFD3]">
                {diffLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
            <div className="space-y-2 pt-2">
              <label className="block text-[11px] uppercase tracking-wider text-[#6B655E]">
                Release Note (optional)
              </label>
              <input
                type="text"
                value={publishNote}
                onChange={(e) => setPublishNote(e.target.value)}
                placeholder="e.g. Updated AW26 Hero and Lookbook ordering"
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3] outline-none"
              />
              <button
                type="button"
                onClick={async () => {
                  await onPublish(publishNote || 'Published visual builder draft');
                  setPublishNote('');
                  setShowDiffModal(false);
                }}
                className="w-full py-2.5 bg-[#141210] text-white text-xs uppercase tracking-[0.16em] cursor-pointer"
              >
                Publish Changes to Live Storefront
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History & Rollback Modal */}
      {showVersionsModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6" onClick={() => setShowVersionsModal(false)}>
          <div className="bg-white border border-[#E5DFD3] max-w-xl w-full p-6 space-y-4 max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Published Version History</h3>
              <button type="button" onClick={() => setShowVersionsModal(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="divide-y border-t border-b border-[#E5DFD3]">
              {versions.map((ver) => (
                <div key={ver.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium">{ver.label}</div>
                    <div className="text-xs text-[#6B655E]">
                      {ver.note} · by {ver.author} · <span className="font-data">{new Date(ver.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onRollback(ver.id);
                      setShowVersionsModal(false);
                    }}
                    className="px-3 py-1.5 text-xs border border-[#141210] inline-flex items-center gap-1.5 hover:bg-[#F3EFE7] cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" /> Rollback
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
