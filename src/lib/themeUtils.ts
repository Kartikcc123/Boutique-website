import type React from 'react';
import type { Product, StoreSettings, ThemeSettings } from '../types/commerce';

export function buildThemeStyleVars(theme: ThemeSettings): React.CSSProperties {
  return {
    ['--mv-bg' as any]: theme.colors.bg,
    ['--mv-surface' as any]: theme.colors.surface,
    ['--mv-border' as any]: theme.colors.border,
    ['--mv-text' as any]: theme.colors.text,
    ['--mv-muted' as any]: theme.colors.muted,
    ['--mv-primary' as any]: theme.colors.primary,
    ['--mv-primary-fg' as any]: theme.colors.primaryFg,
    ['--mv-accent' as any]: theme.colors.accent,
    ['--mv-radius' as any]: `${theme.layout.borderRadiusPx}px`,
    ['--mv-container' as any]: `${theme.layout.containerMaxWidthPx}px`,
    ['--mv-font-display' as any]: theme.typography.displayFont,
    ['--mv-font-body' as any]: theme.typography.bodyFont,
    fontSize: `${theme.typography.baseSizePx}px`,
    backgroundColor: theme.colors.bg,
    color: theme.colors.text,
  };
}

export function applyDocumentSeo(params: {
  title: string;
  description: string;
  storeSettings: StoreSettings;
  path: string;
  product?: Product | null;
}): void {
  const { title, description, storeSettings, path, product } = params;
  document.title = title;

  const setMeta = (selector: string, attr: string, value: string) => {
    let el = document.querySelector(selector);
    if (!el) {
      el = document.createElement('meta');
      if (selector.includes('property=')) {
        el.setAttribute('property', selector.match(/property="([^"]+)"/)?.[1] || '');
      } else {
        el.setAttribute('name', selector.match(/name="([^"]+)"/)?.[1] || '');
      }
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  };

  setMeta('meta[name="description"]', 'content', description);
  setMeta('meta[property="og:title"]', 'content', title);
  setMeta('meta[property="og:description"]', 'content', description);
  setMeta('meta[property="og:site_name"]', 'content', storeSettings.brandName);
  setMeta('meta[name="twitter:title"]', 'content', title);
  setMeta('meta[name="twitter:description"]', 'content', description);

  // Canonical link
  let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  const origin = window.location.origin;
  canonical.href = `${origin}${path}`;

  // Dynamic JSON-LD structured data (Product & BreadcrumbList)
  const existingLd = document.getElementById('mv-jsonld');
  if (existingLd) existingLd.remove();

  const graph: any[] = [];
  if (storeSettings.globalSeo.enableBreadcrumbSchema) {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: storeSettings.brandName, item: origin },
        ...(path !== '/'
          ? [{ '@type': 'ListItem', position: 2, name: title, item: `${origin}${path}` }]
          : []),
      ],
    });
  }

  if (product && storeSettings.globalSeo.enableProductSchema) {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      sku: product.sku,
      description: product.shortDescription || product.description,
      brand: { '@type': 'Brand', name: storeSettings.brandName },
      offers: {
        '@type': 'Offer',
        priceCurrency: storeSettings.currency || 'USD',
        price: String(product.salePrice ?? product.regularPrice),
        availability: product.variants.some((v) => v.stock > 0)
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      },
    });
  }

  if (graph.length > 0) {
    const script = document.createElement('script');
    script.id = 'mv-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(graph.length === 1 ? graph[0] : graph);
    document.head.appendChild(script);
  }
}

export function formatMoney(amount: number, symbol = '$'): string {
  return `${symbol}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function sanitizeUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:video/')
  ) {
    return trimmed;
  }
  return '';
}
