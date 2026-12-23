import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Instagram,
  Loader2,
} from 'lucide-react';
import type {
  CategoryItem,
  CollectionItem,
  PageSection,
  Product,
  StoreSettings,
  ThemeSettings,
} from '../../types/commerce';
import { apiRequest } from '../../lib/api';
import { sanitizeUrl } from '../../lib/themeUtils';
import { Atelier3DScene } from '../three/Atelier3DScene';
import { FlagshipLocatorMap } from '../maps/FlagshipLocatorMap';
import { ProductCard } from './ProductCard';
import { StorefrontImage } from './StorefrontImage';

interface SectionRendererProps {
  sections: PageSection[];
  storeSettings: StoreSettings;
  themeSettings: ThemeSettings;
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onNavigate: (href: string) => void;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
  selectedSectionId?: string;
  onSelectSection?: (sectionId: string) => void;
}

function getButtonClasses(buttonStyle: ThemeSettings['layout']['buttonStyle'], variant: 'primary' | 'secondary' = 'primary') {
  if (variant === 'secondary') {
    return 'inline-flex items-center gap-2 px-6 py-3 text-xs uppercase tracking-[0.18em] border transition-colors cursor-pointer';
  }
  if (buttonStyle === 'outline') {
    return 'inline-flex items-center gap-2 px-6 py-3 text-xs uppercase tracking-[0.18em] border transition-colors cursor-pointer';
  }
  if (buttonStyle === 'underline') {
    return 'inline-flex items-center gap-2 pb-1.5 text-xs uppercase tracking-[0.18em] border-b transition-opacity hover:opacity-75 cursor-pointer';
  }
  return 'inline-flex items-center gap-2 px-6 py-3 text-xs uppercase tracking-[0.18em] transition-opacity hover:opacity-90 cursor-pointer';
}

export const SectionRenderer: React.FC<SectionRendererProps> = ({
  sections,
  storeSettings,
  themeSettings,
  products,
  categories,
  collections,
  wishlistIds,
  onToggleWishlist,
  onNavigate,
  previewViewport = 'desktop',
  selectedSectionId,
  onSelectSection,
}) => {
  const [sliderIdx, setSliderIdx] = useState<Record<string, number>>({});
  const [openFaq, setOpenFaq] = useState<Record<string, number | null>>({});
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [newsletterMessage, setNewsletterMessage] = useState('');

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus('loading');
    setNewsletterMessage('');
    try {
      await apiRequest('/api/storefront/leads', {
        method: 'POST',
        body: {
          email: newsletterEmail.trim(),
          name: newsletterEmail.split('@')[0],
          source: 'newsletter',
          message: 'Subscribed via storefront newsletter section.',
        },
      });
      setNewsletterStatus('done');
      setNewsletterEmail('');
      setNewsletterMessage('Welcome to the private list. You will receive our next atelier dispatch.');
    } catch (err) {
      setNewsletterStatus('error');
      setNewsletterMessage((err as Error).message);
    }
  };

  const orderedSections = [...sections]
    .filter((s) => s.visible)
    .filter((s) => {
      if (previewViewport === 'mobile' && s.responsive?.hideOnMobile) return false;
      if (previewViewport === 'tablet' && s.responsive?.hideOnTablet) return false;
      return true;
    })
    .sort((a, b) => a.order - b.order);

  const primaryBtnStyle: React.CSSProperties =
    themeSettings.layout.buttonStyle === 'outline'
      ? {
          borderColor: 'var(--mv-primary)',
          color: 'var(--mv-primary)',
          borderRadius: 'var(--mv-radius)',
        }
      : themeSettings.layout.buttonStyle === 'underline'
        ? {
            borderColor: 'var(--mv-primary)',
            color: 'var(--mv-text)',
          }
        : {
            backgroundColor: 'var(--mv-primary)',
            color: 'var(--mv-primary-fg)',
            borderRadius: 'var(--mv-radius)',
          };

  const getGridColsClass = (section: PageSection, fallbackCols = 4) => {
    const cols = section.style?.columns || fallbackCols;
    if (previewViewport === 'mobile') {
      const m = section.responsive?.mobileColumns || 1;
      return m >= 2 ? 'grid-cols-2' : 'grid-cols-1';
    }
    if (previewViewport === 'tablet') {
      const t = section.responsive?.tabletColumns || 2;
      return t >= 3 ? 'grid-cols-3' : t === 1 ? 'grid-cols-1' : 'grid-cols-2';
    }
    if (cols <= 1) return 'grid-cols-1';
    if (cols === 2) return 'grid-cols-1 md:grid-cols-2';
    if (cols === 3) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
    return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';
  };

  return (
    <div>
      {orderedSections.map((section) => {
        const isSelected = selectedSectionId === section.id;
        const maxW =
          section.style?.maxWidth === 'full'
            ? 'w-full'
            : section.style?.maxWidth === 'narrow'
              ? 'max-w-3xl mx-auto px-5 sm:px-8'
              : 'mx-auto px-5 sm:px-8';
        const containerInline: React.CSSProperties =
          section.style?.maxWidth === 'container' || !section.style?.maxWidth
            ? { maxWidth: 'var(--mv-container)' }
            : {};

        const paddingY = section.style?.paddingY ?? themeSettings.layout.sectionSpacingPx ?? 72;
        const bgImage = sanitizeUrl(section.style?.backgroundImage);
        const sectionWrapperStyle: React.CSSProperties = {
          backgroundColor: section.style?.backgroundColor || undefined,
          color: section.style?.textColor || undefined,
          paddingTop: section.type === 'hero' || section.type === 'announcement' ? 0 : `${paddingY}px`,
          paddingBottom: section.type === 'hero' || section.type === 'announcement' ? 0 : `${paddingY}px`,
          backgroundImage: bgImage ? `url(${bgImage})` : undefined,
          backgroundSize: bgImage ? 'cover' : undefined,
          backgroundPosition: bgImage ? 'center' : undefined,
          minHeight: section.style?.minHeight ? `${section.style.minHeight}px` : undefined,
        };

        const alignClass =
          section.style?.alignment === 'center'
            ? 'text-center items-center'
            : section.style?.alignment === 'right'
              ? 'text-right items-end'
              : 'text-left items-start';

        const c = section.content || {};

        let inner: React.ReactNode = null;

        switch (section.type) {
          case 'announcement': {
            inner = (
              <div
                className="w-full py-2.5 px-4 text-center text-xs tracking-[0.14em] uppercase"
                style={{
                  backgroundColor: section.style?.backgroundColor || 'var(--mv-primary)',
                  color: section.style?.textColor || 'var(--mv-primary-fg)',
                }}
              >
                <button
                  type="button"
                  onClick={() => c.href && onNavigate(c.href)}
                  className="hover:underline"
                >
                  {c.text || storeSettings.announcementText}
                </button>
              </div>
            );
            break;
          }

          case 'hero': {
            const heroH = section.style?.minHeight ? `${section.style.minHeight}px` : 'min(82vh, 740px)';
            inner = (
              <div className="relative w-full overflow-hidden flex items-end" style={{ minHeight: heroH }}>
                <div className="absolute inset-0">
                  <StorefrontImage
                    src={c.image}
                    alt={c.headline || storeSettings.brandName}
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(16,14,12,0.72) 0%, rgba(16,14,12,0.34) 55%, rgba(16,14,12,0.12) 100%)',
                    }}
                  />
                </div>
                <div
                  className="relative z-10 w-full mx-auto px-6 sm:px-10 py-14 sm:py-20"
                  style={{ maxWidth: 'var(--mv-container)' }}
                >
                  <div className={`max-w-xl flex flex-col ${alignClass}`}>
                    {c.eyebrow && (
                      <p className="text-[11px] uppercase tracking-[0.26em] text-[#E5D5B7] mb-3">
                        {c.eyebrow}
                      </p>
                    )}
                    <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-normal leading-[1.08] text-[#FBF9F5] tracking-tight">
                      {c.headline || storeSettings.brandName}
                    </h1>
                    {c.subheadline && (
                      <p className="mt-4 text-sm sm:text-base text-[#E6DFD3] leading-relaxed max-w-lg">
                        {c.subheadline}
                      </p>
                    )}
                    <div className="mt-8 flex flex-wrap gap-3">
                      {c.primaryCtaLabel && (
                        <button
                          type="button"
                          onClick={() => onNavigate(c.primaryCtaHref || '/shop')}
                          className="inline-flex items-center gap-2.5 px-6 py-3.5 text-xs uppercase tracking-[0.18em] bg-[#FBF9F5] text-[#141210] hover:bg-[#E5D5B7] transition-colors cursor-pointer"
                          style={{ borderRadius: 'var(--mv-radius)' }}
                        >
                          {c.primaryCtaLabel}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {c.secondaryCtaLabel && (
                        <button
                          type="button"
                          onClick={() => {
                            if (String(c.secondaryCtaHref || '').startsWith('#')) {
                              const el = document.getElementById(String(c.secondaryCtaHref).slice(1));
                              el?.scrollIntoView({ behavior: 'smooth' });
                            } else {
                              onNavigate(c.secondaryCtaHref || '/collections');
                            }
                          }}
                          className="inline-flex items-center gap-2 px-6 py-3.5 text-xs uppercase tracking-[0.18em] border border-[#FBF9F5]/60 text-[#FBF9F5] hover:bg-[#FBF9F5]/10 transition-colors cursor-pointer"
                          style={{ borderRadius: 'var(--mv-radius)' }}
                        >
                          {c.secondaryCtaLabel}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
            break;
          }

          case 'image_slider': {
            const slides: { title: string; subtitle?: string; image: string; ctaLabel?: string; ctaHref?: string }[] =
              Array.isArray(c.slides) && c.slides.length > 0
                ? c.slides
                : [
                    {
                      title: 'Atelier Editorial Study',
                      subtitle: 'Refined natural fibers cut for movement.',
                      image: products[0]?.images[0] || '',
                      ctaLabel: 'Explore Collection',
                      ctaHref: '/shop',
                    },
                  ];
            const active = (sliderIdx[section.id] || 0) % slides.length;
            const slide = slides[active];
            inner = (
              <div className={maxW} style={containerInline}>
                <div className="relative overflow-hidden aspect-[16/9] max-h-[560px]" style={{ borderRadius: 'var(--mv-radius)' }}>
                  <StorefrontImage src={slide.image} alt={slide.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <div className="absolute bottom-8 left-8 right-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-[#FBF9F5]">
                    <div>
                      <h2 className="font-display text-3xl sm:text-4xl">{slide.title}</h2>
                      {slide.subtitle && <p className="text-sm text-white/80 mt-1.5">{slide.subtitle}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {slide.ctaLabel && (
                        <button
                          type="button"
                          onClick={() => onNavigate(slide.ctaHref || '/shop')}
                          className="px-5 py-2.5 text-xs uppercase tracking-[0.16em] bg-[#FBF9F5] text-[#141210]"
                        >
                          {slide.ctaLabel}
                        </button>
                      )}
                      {slides.length > 1 && (
                        <>
                          <button
                            type="button"
                            aria-label="Previous slide"
                            onClick={() =>
                              setSliderIdx((prev) => ({
                                ...prev,
                                [section.id]: (active - 1 + slides.length) % slides.length,
                              }))
                            }
                            className="w-9 h-9 border border-white/40 flex items-center justify-center hover:bg-white/15"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next slide"
                            onClick={() =>
                              setSliderIdx((prev) => ({
                                ...prev,
                                [section.id]: (active + 1) % slides.length,
                              }))
                            }
                            className="w-9 h-9 border border-white/40 flex items-center justify-center hover:bg-white/15"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
            break;
          }

          case 'featured_collections': {
            inner = (
              <div className={maxW} style={containerInline}>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <h2 className="font-display text-3xl sm:text-4xl font-normal">{c.heading || 'Curated Collections'}</h2>
                    {c.subheading && (
                      <p className="mt-2 text-sm max-w-xl" style={{ color: 'var(--mv-muted)' }}>
                        {c.subheading}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/collections')}
                    className="text-xs uppercase tracking-[0.18em] inline-flex items-center gap-2 border-b pb-1 self-start sm:self-auto"
                    style={{ borderColor: 'var(--mv-text)' }}
                  >
                    All Collections <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className={`grid gap-6 ${getGridColsClass(section, 3)}`}>
                  {collections.map((col) => (
                    <div
                      key={col.id}
                      onClick={() => onNavigate(`/collections?capsule=${encodeURIComponent(col.name)}`)}
                      className="group cursor-pointer flex flex-col"
                    >
                      <div
                        className="relative aspect-[4/5] overflow-hidden"
                        style={{ borderRadius: 'var(--mv-radius)', backgroundColor: 'var(--mv-surface)' }}
                      >
                        <StorefrontImage
                          src={col.image}
                          alt={col.name}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                        <div className="absolute bottom-5 left-5 right-5 text-[#FBF9F5]">
                          <p className="text-[10px] uppercase tracking-[0.22em] text-[#E5D5B7]">{col.season}</p>
                          <h3 className="font-display text-2xl mt-1">{col.name}</h3>
                          <p className="text-xs text-white/80 mt-1 line-clamp-2">{col.description}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
            break;
          }

          case 'shop_by_category': {
            inner = (
              <div className={maxW} style={containerInline}>
                <div className="mb-10">
                  <h2 className="font-display text-3xl sm:text-4xl font-normal">{c.heading || 'Shop by Category'}</h2>
                  {c.subheading && (
                    <p className="mt-2 text-sm max-w-xl" style={{ color: 'var(--mv-muted)' }}>
                      {c.subheading}
                    </p>
                  )}
                </div>
                <div className={`grid gap-5 ${getGridColsClass(section, 4)}`}>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onNavigate(`/category/${cat.slug}`)}
                      className="group text-left flex flex-col cursor-pointer"
                    >
                      <div
                        className="aspect-[3/4] w-full overflow-hidden mb-3"
                        style={{ borderRadius: 'var(--mv-radius)', backgroundColor: 'var(--mv-surface)' }}
                      >
                        <StorefrontImage
                          src={cat.image}
                          alt={cat.name}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        />
                      </div>
                      <span className="font-display text-xl group-hover:opacity-75 transition-opacity">
                        {cat.name}
                      </span>
                      <span className="text-xs mt-0.5" style={{ color: 'var(--mv-muted)' }}>
                        {cat.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
            break;
          }

          case 'new_arrivals':
          case 'best_sellers':
          case 'trending_products': {
            const limit = Number(c.limit) || 4;
            const filtered = products
              .filter((p) => {
                if (section.type === 'new_arrivals') return p.newArrival;
                if (section.type === 'best_sellers') return p.bestSeller;
                return p.trending;
              })
              .slice(0, limit);
            const displayList = filtered.length > 0 ? filtered : products.slice(0, limit);

            inner = (
              <div className={maxW} style={containerInline}>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                  <div>
                    <h2 className="font-display text-3xl sm:text-4xl font-normal">
                      {c.heading ||
                        (section.type === 'new_arrivals'
                          ? 'New Arrivals'
                          : section.type === 'best_sellers'
                            ? 'Best Sellers'
                            : 'Trending Now')}
                    </h2>
                    {c.subheading && (
                      <p className="mt-2 text-sm max-w-xl" style={{ color: 'var(--mv-muted)' }}>
                        {c.subheading}
                      </p>
                    )}
                  </div>
                  {c.ctaLabel && (
                    <button
                      type="button"
                      onClick={() => onNavigate(c.ctaHref || '/shop')}
                      className="text-xs uppercase tracking-[0.18em] inline-flex items-center gap-2 border-b pb-1 self-start sm:self-auto cursor-pointer"
                      style={{ borderColor: 'var(--mv-text)' }}
                    >
                      {c.ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className={`grid gap-6 ${getGridColsClass(section, 4)}`}>
                  {displayList.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      storeSettings={storeSettings}
                      themeSettings={themeSettings}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={onToggleWishlist}
                      onNavigate={onNavigate}
                    />
                  ))}
                </div>
              </div>
            );
            break;
          }

          case 'promo_banner': {
            inner = (
              <div className={maxW} style={containerInline}>
                <div
                  className="grid grid-cols-1 lg:grid-cols-12 border overflow-hidden"
                  style={{
                    borderColor: 'var(--mv-border)',
                    backgroundColor: 'var(--mv-surface)',
                    borderRadius: 'var(--mv-radius)',
                  }}
                >
                  <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center">
                    {c.eyebrow && (
                      <p className="text-[11px] uppercase tracking-[0.22em] mb-3" style={{ color: 'var(--mv-accent)' }}>
                        {c.eyebrow}
                      </p>
                    )}
                    <h2 className="font-display text-3xl sm:text-4xl leading-tight">{c.heading}</h2>
                    {c.description && (
                      <p className="mt-4 text-sm leading-relaxed" style={{ color: 'var(--mv-muted)' }}>
                        {c.description}
                      </p>
                    )}
                    {c.ctaLabel && (
                      <div className="mt-7">
                        <button
                          type="button"
                          onClick={() => onNavigate(c.ctaHref || '/shop')}
                          className={getButtonClasses(themeSettings.layout.buttonStyle)}
                          style={primaryBtnStyle}
                        >
                          {c.ctaLabel}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="lg:col-span-6 min-h-[300px]">
                    <StorefrontImage src={c.image} alt={c.heading || 'Campaign'} className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>
            );
            break;
          }

          case 'brand_story': {
            const imgLeft = section.style?.imagePosition === 'left';
            const metrics: { value: string; label: string }[] = Array.isArray(c.metrics) ? c.metrics : [];
            inner = (
              <div className={maxW} style={containerInline}>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className={`lg:col-span-6 ${imgLeft ? 'lg:order-2' : 'lg:order-1'}`}>
                    {c.eyebrow && (
                      <p className="text-[11px] uppercase tracking-[0.22em] mb-3" style={{ color: 'var(--mv-accent)' }}>
                        {c.eyebrow}
                      </p>
                    )}
                    <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl leading-[1.12] font-normal">
                      {c.heading}
                    </h2>
                    <p className="mt-5 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--mv-muted)' }}>
                      {c.body}
                    </p>
                    {metrics.length > 0 && (
                      <div
                        className="mt-8 pt-6 border-t grid grid-cols-3 gap-4"
                        style={{ borderColor: 'var(--mv-border)' }}
                      >
                        {metrics.map((m, i) => (
                          <div key={i}>
                            <div className="font-display text-2xl sm:text-3xl">{m.value}</div>
                            <div className="text-[11px] mt-1 leading-snug" style={{ color: 'var(--mv-muted)' }}>
                              {m.label}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {c.ctaLabel && (
                      <div className="mt-8">
                        <button
                          type="button"
                          onClick={() => onNavigate(c.ctaHref || '/our-story')}
                          className={getButtonClasses(themeSettings.layout.buttonStyle)}
                          style={primaryBtnStyle}
                        >
                          {c.ctaLabel}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className={`lg:col-span-6 ${imgLeft ? 'lg:order-1' : 'lg:order-2'}`}>
                    <div
                      className="aspect-[16/11] overflow-hidden"
                      style={{ borderRadius: 'var(--mv-radius)', backgroundColor: 'var(--mv-surface)' }}
                    >
                      <StorefrontImage src={c.image} alt={c.heading || 'Atelier'} className="w-full h-full object-cover" />
                    </div>
                  </div>
                </div>
              </div>
            );
            break;
          }

          case 'atelier_3d': {
            inner = (
              <div id="atelier-3d" className={maxW} style={containerInline}>
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                  <div>
                    {c.eyebrow && (
                      <p className="text-[11px] uppercase tracking-[0.22em] mb-2" style={{ color: 'var(--mv-accent)' }}>
                        {c.eyebrow}
                      </p>
                    )}
                    <h2 className="font-display text-3xl sm:text-4xl font-normal">
                      {c.heading || 'The 3D Sculptural Atelier'}
                    </h2>
                    {c.subheading && (
                      <p className="mt-2 text-sm max-w-2xl" style={{ color: 'var(--mv-muted)' }}>
                        {c.subheading}
                      </p>
                    )}
                  </div>
                  <span className="text-xs tracking-wide" style={{ color: 'var(--mv-muted)' }}>
                    Drag to orbit · Scroll to zoom · Switch leather finishes
                  </span>
                </div>
                <Atelier3DScene
                  heightClass={previewViewport === 'mobile' ? 'h-[420px]' : 'h-[560px]'}
                  backgroundHex={themeSettings.mode === 'dark' ? '#191715' : '#EFECE4'}
                />
              </div>
            );
            break;
          }

          case 'flagship_map': {
            inner = (
              <div className={maxW} style={containerInline}>
                <div className="mb-8">
                  {c.eyebrow && (
                    <p className="text-[11px] uppercase tracking-[0.22em] mb-2" style={{ color: 'var(--mv-accent)' }}>
                      {c.eyebrow}
                    </p>
                  )}
                  <h2 className="font-display text-3xl sm:text-4xl font-normal">
                    {c.heading || 'Visit a Flagship Salon'}
                  </h2>
                  {c.subheading && (
                    <p className="mt-2 text-sm max-w-2xl" style={{ color: 'var(--mv-muted)' }}>
                      {c.subheading}
                    </p>
                  )}
                </div>
                <FlagshipLocatorMap
                  locations={storeSettings.flagshipLocations}
                  brandName={storeSettings.brandName}
                />
              </div>
            );
            break;
          }

          case 'lookbook_gallery': {
            const items: { title: string; image: string; href?: string }[] = Array.isArray(c.items) ? c.items : [];
            inner = (
              <div className={maxW} style={containerInline}>
                <div className="mb-10">
                  <h2 className="font-display text-3xl sm:text-4xl font-normal">{c.heading || 'Lookbook Gallery'}</h2>
                  {c.subheading && (
                    <p className="mt-2 text-sm max-w-xl" style={{ color: 'var(--mv-muted)' }}>
                      {c.subheading}
                    </p>
                  )}
                </div>
                <div className={`grid gap-5 ${getGridColsClass(section, 4)}`}>
                  {items.map((item, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => item.href && onNavigate(item.href)}
                      className="group text-left cursor-pointer"
                    >
                      <div
                        className="aspect-[3/4] overflow-hidden"
                        style={{ borderRadius: 'var(--mv-radius)', backgroundColor: 'var(--mv-surface)' }}
                      >
                        <StorefrontImage
                          src={item.image}
                          alt={item.title}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        />
                      </div>
                      <p className="mt-3 text-xs uppercase tracking-[0.14em]" style={{ color: 'var(--mv-text)' }}>
                        {item.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            );
            break;
          }

          case 'instagram_feed': {
            const posts: { image: string; caption?: string }[] =
              Array.isArray(c.items) && c.items.length > 0
                ? c.items
                : products.slice(0, 4).map((p) => ({ image: p.images[0], caption: p.title }));
            inner = (
              <div className={maxW} style={containerInline}>
                <div className="flex items-center justify-between mb-8">
                  <div>
                    <h2 className="font-display text-3xl">{c.heading || `@${storeSettings.brandName.toLowerCase().replace(/\s+/g, '')}`}</h2>
                    {c.subheading && (
                      <p className="text-sm mt-1" style={{ color: 'var(--mv-muted)' }}>
                        {c.subheading}
                      </p>
                    )}
                  </div>
                  <Instagram className="w-5 h-5" style={{ color: 'var(--mv-muted)' }} />
                </div>
                <div className={`grid gap-4 ${getGridColsClass(section, 4)}`}>
                  {posts.map((p, i) => (
                    <div key={i} className="aspect-square overflow-hidden" style={{ borderRadius: 'var(--mv-radius)' }}>
                      <StorefrontImage src={p.image} alt={p.caption || 'Social editorial'} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            );
            break;
          }

          case 'testimonials': {
            const items: { quote: string; author: string; role?: string }[] = Array.isArray(c.items) ? c.items : [];
            inner = (
              <div className={maxW} style={containerInline}>
                <h2 className="font-display text-3xl sm:text-4xl font-normal mb-10">
                  {c.heading || 'Client Testimonials'}
                </h2>
                <div className={`grid gap-6 ${getGridColsClass(section, 3)}`}>
                  {items.map((item, i) => (
                    <blockquote
                      key={i}
                      className="p-7 border flex flex-col justify-between"
                      style={{
                        borderColor: 'var(--mv-border)',
                        backgroundColor: 'var(--mv-surface)',
                        borderRadius: 'var(--mv-radius)',
                      }}
                    >
                      <p className="font-display text-xl leading-relaxed italic">“{item.quote}”</p>
                      <footer className="mt-6 pt-4 border-t" style={{ borderColor: 'var(--mv-border)' }}>
                        <div className="text-sm font-medium">{item.author}</div>
                        {item.role && (
                          <div className="text-xs mt-0.5" style={{ color: 'var(--mv-muted)' }}>
                            {item.role}
                          </div>
                        )}
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </div>
            );
            break;
          }

          case 'newsletter': {
            inner = (
              <div className={maxW} style={containerInline}>
                <div
                  className="p-8 sm:p-12 border text-center"
                  style={{
                    borderColor: 'var(--mv-border)',
                    backgroundColor: 'var(--mv-surface)',
                    borderRadius: 'var(--mv-radius)',
                  }}
                >
                  <p className="text-[11px] uppercase tracking-[0.22em] mb-2" style={{ color: 'var(--mv-accent)' }}>
                    Atelier Dispatch
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-normal">
                    {c.heading || 'Join the Private List'}
                  </h2>
                  {c.subheading && (
                    <p className="mt-3 text-sm max-w-lg mx-auto" style={{ color: 'var(--mv-muted)' }}>
                      {c.subheading}
                    </p>
                  )}
                  <form
                    onSubmit={handleNewsletterSubmit}
                    className="mt-7 flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
                  >
                    <input
                      type="email"
                      required
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder={c.placeholder || 'Enter your email address'}
                      className="flex-1 px-4 py-3 text-sm bg-transparent border outline-none"
                      style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
                    />
                    <button
                      type="submit"
                      disabled={newsletterStatus === 'loading'}
                      className={getButtonClasses(themeSettings.layout.buttonStyle)}
                      style={primaryBtnStyle}
                    >
                      {newsletterStatus === 'loading' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : newsletterStatus === 'done' ? (
                        <>
                          <Check className="w-4 h-4" /> Joined
                        </>
                      ) : (
                        c.buttonLabel || 'Subscribe'
                      )}
                    </button>
                  </form>
                  {newsletterMessage && (
                    <p
                      className="mt-3 text-xs"
                      style={{ color: newsletterStatus === 'error' ? '#B91C1C' : 'var(--mv-muted)' }}
                    >
                      {newsletterMessage}
                    </p>
                  )}
                </div>
              </div>
            );
            break;
          }

          case 'rich_content': {
            inner = (
              <div className={maxW} style={containerInline}>
                {c.eyebrow && (
                  <p className="text-[11px] uppercase tracking-[0.22em] mb-3" style={{ color: 'var(--mv-accent)' }}>
                    {c.eyebrow}
                  </p>
                )}
                <h1 className="font-display text-3xl sm:text-5xl font-normal leading-tight">{c.heading}</h1>
                {c.image && (
                  <div
                    className="mt-8 aspect-[16/9] overflow-hidden"
                    style={{ borderRadius: 'var(--mv-radius)', backgroundColor: 'var(--mv-surface)' }}
                  >
                    <StorefrontImage src={c.image} alt={c.heading || 'Editorial'} className="w-full h-full object-cover" />
                  </div>
                )}
                {c.body && (
                  <div className="mt-8 space-y-4 text-sm sm:text-base leading-relaxed whitespace-pre-line" style={{ color: 'var(--mv-muted)' }}>
                    {c.body}
                  </div>
                )}
              </div>
            );
            break;
          }

          case 'faq_accordion': {
            const items: { q: string; a: string }[] = Array.isArray(c.items) ? c.items : [];
            const activeIndex = openFaq[section.id] ?? 0;
            inner = (
              <div className={maxW} style={containerInline}>
                <h1 className="font-display text-3xl sm:text-4xl font-normal mb-8">
                  {c.heading || 'Frequently Asked Questions'}
                </h1>
                <div className="divide-y border-t border-b" style={{ borderColor: 'var(--mv-border)' }}>
                  {items.map((item, idx) => {
                    const isOpen = activeIndex === idx;
                    return (
                      <div key={idx} className="py-5" style={{ borderColor: 'var(--mv-border)' }}>
                        <button
                          type="button"
                          onClick={() =>
                            setOpenFaq((prev) => ({
                              ...prev,
                              [section.id]: isOpen ? null : idx,
                            }))
                          }
                          className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                        >
                          <span className="font-display text-xl">{item.q}</span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                            style={{ color: 'var(--mv-muted)' }}
                          />
                        </button>
                        {isOpen && (
                          <p className="mt-3 text-sm leading-relaxed pr-8" style={{ color: 'var(--mv-muted)' }}>
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
            break;
          }

          default:
            inner = null;
        }

        return (
          <section
            key={section.id}
            style={sectionWrapperStyle}
            onClick={
              onSelectSection
                ? (e) => {
                    e.stopPropagation();
                    onSelectSection(section.id);
                  }
                : undefined
            }
            className={
              onSelectSection
                ? `relative transition-all ${
                    isSelected ? 'ring-2 ring-amber-600 ring-inset' : 'hover:ring-1 hover:ring-amber-500/40'
                  }`
                : ''
            }
          >
            {onSelectSection && (
              <div className="absolute top-2 right-2 z-20 px-2 py-0.5 text-[10px] uppercase tracking-wider bg-[#141210] text-[#FBF9F5] pointer-events-none">
                {section.label}
              </div>
            )}
            {inner}
          </section>
        );
      })}
    </div>
  );
};
