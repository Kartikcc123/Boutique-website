import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  Loader2,
  Menu,
  Minus,
  Package,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { apiRequest, getCustomerToken, setCustomerToken } from '../../lib/api';
import { applyDocumentSeo, buildThemeStyleVars, formatMoney } from '../../lib/themeUtils';
import type {
  MenuItem,
  Order,
  Review,
  StorefrontBootstrap,
} from '../../types/commerce';
import { FlagshipLocatorMap } from '../maps/FlagshipLocatorMap';
import { ProductCard } from './ProductCard';
import {
  CheckoutView,
  ProductDetailView,
  type CartItem,
} from './ProductDetailAndCheckout';
import { SectionRenderer } from './SectionRenderer';
import { SmartSearchModal } from './SmartSearchModal';
import { StorefrontImage } from './StorefrontImage';

interface StorefrontShellProps {
  data: StorefrontBootstrap;
  pathname: string;
  searchQuery: string;
  onNavigate: (href: string) => void;
  onRefreshStorefront: () => Promise<void>;
}

export const StorefrontShell: React.FC<StorefrontShellProps> = ({
  data,
  pathname,
  searchQuery,
  onNavigate,
  onRefreshStorefront,
}) => {
  const { storeSettings, themeSettings, pages, menus, products, categories, collections, blogPosts, reviews, activeCoupons } = data;

  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeMegaId, setActiveMegaId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [localReviews, setLocalReviews] = useState<Review[]>(reviews);

  // Persistent client shopping bag & wishlist in localStorage (non-secret UX state)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('mv_cart_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mv_wishlist_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Catalog filters
  const [catalogCategory, setCatalogCategory] = useState<string>('All');
  const [catalogSort, setCatalogSort] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>('featured');

  // Customer account (in-memory JWT session)
  const [customerUser, setCustomerUser] = useState<{ id: string; name: string; email: string; phone?: string } | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [myOrders, setMyOrders] = useState<Order[]>([]);

  // Order tracking state
  const [trackNumber, setTrackNumber] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactStatus, setContactStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [contactFeedback, setContactFeedback] = useState('');

  useEffect(() => {
    setLocalReviews(reviews);
  }, [reviews]);

  useEffect(() => {
    try {
      localStorage.setItem('mv_cart_v1', JSON.stringify(cart));
    } catch {
      // ignore storage quota
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('mv_wishlist_v1', JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  // Pre-fill order tracking from query param ?order=...
  useEffect(() => {
    const params = new URLSearchParams(searchQuery);
    const ord = params.get('order');
    if (ord) {
      setTrackNumber(ord);
    }
  }, [searchQuery]);

  // Dynamic SEO & JSON-LD injection per route
  const matchedProduct = useMemo(() => {
    if (!pathname.startsWith('/product/')) return null;
    const slug = pathname.replace('/product/', '');
    return products.find((p) => p.slug === slug) || null;
  }, [pathname, products]);

  const matchedPage = useMemo(() => {
    return pages.find((p) => p.slug === pathname) || null;
  }, [pathname, pages]);

  useEffect(() => {
    const title = matchedProduct
      ? matchedProduct.seo.metaTitle || `${matchedProduct.title} — ${storeSettings.brandName}`
      : matchedPage
        ? matchedPage.seo.metaTitle || `${matchedPage.title} — ${storeSettings.brandName}`
        : storeSettings.globalSeo.defaultTitle;
    const description = matchedProduct
      ? matchedProduct.seo.metaDescription || matchedProduct.shortDescription
      : matchedPage
        ? matchedPage.seo.metaDescription || storeSettings.globalSeo.defaultDescription
        : storeSettings.globalSeo.defaultDescription;

    applyDocumentSeo({
      title,
      description,
      storeSettings,
      path: pathname,
      product: matchedProduct,
    });
  }, [pathname, matchedProduct, matchedPage, storeSettings]);

  const headerMenu = menus.find((m) => m.key === 'header')?.items || [];
  const footerMenu = menus.find((m) => m.key === 'footer')?.items || [];
  const mobileMenu = menus.find((m) => m.key === 'mobile')?.items || headerMenu;

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const addToCart = (item: CartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.productId === item.productId && c.size === item.size && c.color === item.color
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
        return next;
      }
      return [...prev, item];
    });
    setCartDrawerOpen(true);
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const newQty = next[idx].quantity + delta;
      if (newQty <= 0) {
        next.splice(idx, 1);
      } else {
        next[idx] = { ...next[idx], quantity: newQty };
      }
      return next;
    });
  };

  const loadCustomerOrders = async () => {
    if (!getCustomerToken()) return;
    try {
      const res = await apiRequest<{ orders: Order[] }>('/api/storefront/my-orders', {
        authKind: 'customer',
      });
      setMyOrders(res.orders);
    } catch {
      // ignore
    }
  };

  const handleCustomerAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const endpoint =
        authMode === 'register' ? '/api/auth/customer/register' : '/api/auth/customer/login';
      const res = await apiRequest<{ token: string; user: { id: string; name: string; email: string; phone?: string } }>(
        endpoint,
        {
          method: 'POST',
          body:
            authMode === 'register'
              ? { name: authName, email: authEmail, phone: authPhone, password: authPassword }
              : { email: authEmail, password: authPassword },
        }
      );
      setCustomerToken(res.token);
      setCustomerUser(res.user);
      setAuthPassword('');
      await loadCustomerOrders();
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackNumber.trim()) return;
    setTrackLoading(true);
    setTrackError('');
    setTrackedOrder(null);
    try {
      const qs = new URLSearchParams({
        orderNumber: trackNumber.trim(),
        ...(trackEmail.trim() ? { email: trackEmail.trim() } : {}),
      });
      const res = await apiRequest<{ order: Order }>(`/api/storefront/orders/track?${qs.toString()}`);
      setTrackedOrder(res.order);
    } catch (err) {
      setTrackError((err as Error).message);
    } finally {
      setTrackLoading(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus('loading');
    setContactFeedback('');
    try {
      await apiRequest('/api/storefront/leads', {
        method: 'POST',
        body: {
          name: contactName,
          email: contactEmail,
          phone: contactPhone,
          message: contactMsg,
          source: 'contact_form',
        },
      });
      setContactStatus('done');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactMsg('');
      setContactFeedback('Your inquiry has been logged with our private client team. Expect a personal reply shortly.');
    } catch (err) {
      setContactStatus('error');
      setContactFeedback((err as Error).message);
    }
  };

  const renderMainContent = () => {
    // 1. Home
    if (pathname === '/' || pathname === '') {
      const homePage = pages.find((p) => p.slug === '/');
      return (
        <SectionRenderer
          sections={homePage?.sections || []}
          storeSettings={storeSettings}
          themeSettings={themeSettings}
          products={products}
          categories={categories}
          collections={collections}
          wishlistIds={wishlistIds}
          onToggleWishlist={toggleWishlist}
          onNavigate={onNavigate}
        />
      );
    }

    // 2. Product Detail Page
    if (pathname.startsWith('/product/')) {
      if (!matchedProduct) {
        return (
          <div className="max-w-xl mx-auto px-5 py-24 text-center space-y-4">
            <h1 className="font-display text-3xl">Piece Not Found</h1>
            <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
              This garment may have been archived from our active catalog.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/shop')}
              className="px-6 py-3 text-xs uppercase tracking-[0.18em] cursor-pointer"
              style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
            >
              Return to Shop
            </button>
          </div>
        );
      }
      return (
        <ProductDetailView
          product={matchedProduct}
          allProducts={products}
          reviews={localReviews}
          storeSettings={storeSettings}
          themeSettings={themeSettings}
          wishlistIds={wishlistIds}
          onToggleWishlist={toggleWishlist}
          onAddToCart={addToCart}
          onNavigate={onNavigate}
          onReviewAdded={(rev) => setLocalReviews((prev) => [rev, ...prev])}
        />
      );
    }

    // 3. Shop All / New Arrivals / Best Sellers / Category
    if (
      pathname === '/shop' ||
      pathname === '/new-arrivals' ||
      pathname === '/best-sellers' ||
      pathname.startsWith('/category/')
    ) {
      const catSlug = pathname.startsWith('/category/') ? pathname.replace('/category/', '') : '';
      const matchedCat = categories.find((c) => c.slug === catSlug);

      let list = [...products];
      let pageHeading = 'Shop All Archive';
      let pageSub = 'Complete ready-to-wear, silk eveningwear, cashmere knitwear, and Italian calfskin.';

      if (pathname === '/new-arrivals') {
        list = list.filter((p) => p.newArrival);
        pageHeading = 'New Arrivals';
        pageSub = 'Latest silhouettes released from our Paris and Milan ateliers.';
      } else if (pathname === '/best-sellers') {
        list = list.filter((p) => p.bestSeller);
        pageHeading = 'Signature Best Sellers';
        pageSub = 'Enduring icons refined season after season.';
      } else if (matchedCat) {
        list = list.filter((p) => p.category.toLowerCase() === matchedCat.name.toLowerCase());
        pageHeading = matchedCat.name;
        pageSub = matchedCat.description;
      }

      if (!matchedCat && catalogCategory !== 'All') {
        list = list.filter((p) => p.category === catalogCategory);
      }

      if (catalogSort === 'price-asc') {
        list.sort((a, b) => (a.salePrice ?? a.regularPrice) - (b.salePrice ?? b.regularPrice));
      } else if (catalogSort === 'price-desc') {
        list.sort((a, b) => (b.salePrice ?? b.regularPrice) - (a.salePrice ?? a.regularPrice));
      } else if (catalogSort === 'newest') {
        list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      }

      return (
        <div className="mx-auto px-5 sm:px-8 py-12" style={{ maxWidth: 'var(--mv-container)' }}>
          <div className="pb-8 border-b flex flex-col md:flex-row md:items-end justify-between gap-6" style={{ borderColor: 'var(--mv-border)' }}>
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
                {storeSettings.brandName} Catalog
              </p>
              <h1 className="font-display text-4xl sm:text-5xl mt-1.5 font-normal">{pageHeading}</h1>
              <p className="text-sm mt-2 max-w-xl" style={{ color: 'var(--mv-muted)' }}>
                {pageSub}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {!matchedCat && (
                <select
                  value={catalogCategory}
                  onChange={(e) => setCatalogCategory(e.target.value)}
                  aria-label="Filter by category"
                  className="px-3.5 py-2 text-xs uppercase tracking-[0.12em] bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                >
                  <option value="All">All Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <select
                value={catalogSort}
                onChange={(e) => setCatalogSort(e.target.value as any)}
                aria-label="Sort products"
                className="px-3.5 py-2 text-xs uppercase tracking-[0.12em] bg-transparent border outline-none"
                style={{ borderColor: 'var(--mv-border)' }}
              >
                <option value="featured">Curated Order</option>
                <option value="newest">Newest First</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {list.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                storeSettings={storeSettings}
                themeSettings={themeSettings}
                isWishlisted={wishlistIds.includes(p.id)}
                onToggleWishlist={toggleWishlist}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      );
    }

    // 4. Collections
    if (pathname === '/collections') {
      const params = new URLSearchParams(searchQuery);
      const selectedCapsule = params.get('capsule');
      const capsuleProducts = selectedCapsule
        ? products.filter((p) => p.collection.toLowerCase() === selectedCapsule.toLowerCase())
        : [];

      return (
        <div className="mx-auto px-5 sm:px-8 py-12 space-y-14" style={{ maxWidth: 'var(--mv-container)' }}>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
              Seasonal Chapters
            </p>
            <h1 className="font-display text-4xl sm:text-5xl mt-1.5 font-normal">Collections</h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {collections.map((col) => (
              <div
                key={col.id}
                onClick={() => onNavigate(`/collections?capsule=${encodeURIComponent(col.name)}`)}
                className="group cursor-pointer border overflow-hidden"
                style={{
                  borderColor: selectedCapsule === col.name ? 'var(--mv-primary)' : 'var(--mv-border)',
                  backgroundColor: 'var(--mv-surface)',
                }}
              >
                <div className="aspect-[4/5] overflow-hidden">
                  <StorefrontImage
                    src={col.image}
                    alt={col.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-6">
                  <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: 'var(--mv-accent)' }}>
                    {col.season}
                  </p>
                  <h2 className="font-display text-2xl mt-1">{col.name}</h2>
                  <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--mv-muted)' }}>
                    {col.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {selectedCapsule && (
            <div className="pt-8 border-t" style={{ borderColor: 'var(--mv-border)' }}>
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-display text-3xl">{selectedCapsule}</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('/collections')}
                  className="text-xs underline cursor-pointer"
                >
                  Clear Filter
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {capsuleProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    storeSettings={storeSettings}
                    themeSettings={themeSettings}
                    isWishlisted={wishlistIds.includes(p.id)}
                    onToggleWishlist={toggleWishlist}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // 5. Wishlist
    if (pathname === '/wishlist') {
      const savedProducts = products.filter((p) => wishlistIds.includes(p.id));
      return (
        <div className="mx-auto px-5 sm:px-8 py-12" style={{ maxWidth: 'var(--mv-container)' }}>
          <h1 className="font-display text-4xl mb-2">Saved Wishlist</h1>
          <p className="text-sm mb-10" style={{ color: 'var(--mv-muted)' }}>
            {savedProducts.length} saved piece{savedProducts.length === 1 ? '' : 's'}
          </p>
          {savedProducts.length === 0 ? (
            <div className="py-16 border text-center space-y-4" style={{ borderColor: 'var(--mv-border)' }}>
              <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
                Your wishlist is currently empty.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="px-6 py-3 text-xs uppercase tracking-[0.18em] cursor-pointer"
                style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
              >
                Explore Archive
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {savedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  storeSettings={storeSettings}
                  themeSettings={themeSettings}
                  isWishlisted={true}
                  onToggleWishlist={toggleWishlist}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          )}
        </div>
      );
    }

    // 6. Full Shopping Cart Page
    if (pathname === '/cart') {
      return (
        <div className="mx-auto px-5 sm:px-8 py-12" style={{ maxWidth: 'var(--mv-container)' }}>
          <h1 className="font-display text-4xl mb-8">Shopping Bag</h1>
          {cart.length === 0 ? (
            <div className="py-16 border text-center space-y-4" style={{ borderColor: 'var(--mv-border)' }}>
              <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
                Your shopping bag is currently empty.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/shop')}
                className="px-6 py-3 text-xs uppercase tracking-[0.18em] cursor-pointer"
                style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
              >
                Browse Collection
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-8 divide-y border-t border-b" style={{ borderColor: 'var(--mv-border)' }}>
                {cart.map((item, idx) => (
                  <div key={`${item.productId}-${item.size}-${item.color}`} className="py-6 flex gap-5">
                    <div className="w-24 h-32 shrink-0 overflow-hidden" style={{ backgroundColor: 'var(--mv-surface)' }}>
                      <StorefrontImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/product/${item.slug}`)}
                          className="font-display text-2xl hover:opacity-75 text-left cursor-pointer"
                        >
                          {item.title}
                        </button>
                        <div className="text-xs mt-1" style={{ color: 'var(--mv-muted)' }}>
                          Color: {item.color} · Size: {item.size}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-4">
                        <div className="inline-flex items-center border" style={{ borderColor: 'var(--mv-border)' }}>
                          <button type="button" onClick={() => updateCartQty(idx, -1)} className="p-2 cursor-pointer">
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-data">{item.quantity}</span>
                          <button type="button" onClick={() => updateCartQty(idx, 1)} className="p-2 cursor-pointer">
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-data text-sm">
                            {formatMoney(item.unitPrice * item.quantity, storeSettings.currencySymbol)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(idx, -item.quantity)}
                            aria-label="Remove item"
                            className="opacity-50 hover:opacity-100 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="lg:col-span-4">
                <div
                  className="p-6 border space-y-4"
                  style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
                >
                  <h2 className="font-display text-2xl">Summary</h2>
                  <div className="flex justify-between text-sm">
                    <span style={{ color: 'var(--mv-muted)' }}>Subtotal</span>
                    <span className="font-data">{formatMoney(cartSubtotal, storeSettings.currencySymbol)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span style={{ color: 'var(--mv-muted)' }}>Express Shipping</span>
                    <span className="font-data">
                      {cartSubtotal >= storeSettings.freeShippingThreshold
                        ? 'Complimentary'
                        : formatMoney(storeSettings.shippingFee, storeSettings.currencySymbol)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/checkout')}
                    className="w-full py-3.5 text-xs uppercase tracking-[0.18em] cursor-pointer"
                    style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
                  >
                    Proceed to Checkout
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // 7. Checkout
    if (pathname === '/checkout') {
      return (
        <CheckoutView
          cart={cart}
          storeSettings={storeSettings}
          activeCoupons={activeCoupons}
          customerUser={customerUser}
          onOrderSuccess={async () => {
            setCart([]);
            await onRefreshStorefront();
          }}
          onNavigate={onNavigate}
        />
      );
    }

    // 8. My Account
    if (pathname === '/account') {
      return (
        <div className="max-w-3xl mx-auto px-5 py-14">
          {!customerUser ? (
            <div className="max-w-md mx-auto p-8 border space-y-6" style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}>
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
                  Private Client Portal
                </p>
                <h1 className="font-display text-3xl mt-1">
                  {authMode === 'login' ? 'Sign In to Your Account' : 'Create Client Profile'}
                </h1>
              </div>

              <form onSubmit={handleCustomerAuth} className="space-y-4">
                {authMode === 'register' && (
                  <>
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                        style={{ borderColor: 'var(--mv-border)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Phone</label>
                      <input
                        type="tel"
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                        style={{ borderColor: 'var(--mv-border)' }}
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                    style={{ borderColor: 'var(--mv-border)' }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                    style={{ borderColor: 'var(--mv-border)' }}
                  />
                </div>
                {authError && <p className="text-xs text-red-700">{authError}</p>}
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 text-xs uppercase tracking-[0.18em] cursor-pointer"
                  style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
                >
                  {authLoading ? 'Please wait...' : authMode === 'login' ? 'Sign In' : 'Register'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'register' : 'login');
                  setAuthError('');
                }}
                className="text-xs underline cursor-pointer"
                style={{ color: 'var(--mv-muted)' }}
              >
                {authMode === 'login' ? 'New to our house? Create an account' : 'Already registered? Sign in'}
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              <div className="flex items-center justify-between pb-5 border-b" style={{ borderColor: 'var(--mv-border)' }}>
                <div>
                  <h1 className="font-display text-4xl">{customerUser.name}</h1>
                  <p className="text-sm mt-1" style={{ color: 'var(--mv-muted)' }}>
                    {customerUser.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerToken(null);
                    setCustomerUser(null);
                    setMyOrders([]);
                  }}
                  className="px-4 py-2 text-xs uppercase tracking-[0.14em] border cursor-pointer"
                  style={{ borderColor: 'var(--mv-border)' }}
                >
                  Sign Out
                </button>
              </div>

              <div>
                <h2 className="font-display text-2xl mb-4">Order History</h2>
                {myOrders.length === 0 ? (
                  <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
                    No orders placed under this email yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {myOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
                      >
                        <div>
                          <div className="font-data text-sm font-medium">{ord.orderNumber}</div>
                          <div className="text-xs mt-1" style={{ color: 'var(--mv-muted)' }}>
                            {ord.items.length} item(s) · Status: {ord.status} · {ord.paymentMethod}
                          </div>
                        </div>
                        <div className="font-data text-sm">
                          {formatMoney(ord.total, storeSettings.currencySymbol)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      );
    }

    // 9. Order Tracking
    if (pathname === '/order-tracking') {
      return (
        <div className="max-w-2xl mx-auto px-5 py-14 space-y-8">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
              Atelier Logistics
            </p>
            <h1 className="font-display text-4xl mt-1">Track Your Order</h1>
            <p className="text-sm mt-2" style={{ color: 'var(--mv-muted)' }}>
              Enter your order number (for example <span className="font-data">MV-2026-1042</span>) to view live fulfillment milestones.
            </p>
          </div>

          <form onSubmit={handleTrackOrder} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              required
              value={trackNumber}
              onChange={(e) => setTrackNumber(e.target.value)}
              placeholder="Order Number (e.g. MV-2026-1042)"
              className="sm:col-span-5 px-4 py-3 text-sm bg-transparent border outline-none font-data"
              style={{ borderColor: 'var(--mv-border)' }}
            />
            <input
              type="email"
              value={trackEmail}
              onChange={(e) => setTrackEmail(e.target.value)}
              placeholder="Email (optional)"
              className="sm:col-span-4 px-4 py-3 text-sm bg-transparent border outline-none"
              style={{ borderColor: 'var(--mv-border)' }}
            />
            <button
              type="submit"
              disabled={trackLoading}
              className="sm:col-span-3 py-3 text-xs uppercase tracking-[0.16em] cursor-pointer"
              style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
            >
              {trackLoading ? 'Searching...' : 'Track'}
            </button>
          </form>

          {trackError && <p className="text-xs text-red-700">{trackError}</p>}

          {trackedOrder && (
            <div
              className="p-6 border space-y-5"
              style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b" style={{ borderColor: 'var(--mv-border)' }}>
                <div>
                  <div className="font-data text-base font-medium">{trackedOrder.orderNumber}</div>
                  <div className="text-xs" style={{ color: 'var(--mv-muted)' }}>
                    {trackedOrder.customerName} · {trackedOrder.shippingAddress.city}, {trackedOrder.shippingAddress.country}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--mv-accent)' }}>
                    {trackedOrder.status}
                  </div>
                  <div className="font-data text-sm">
                    {formatMoney(trackedOrder.total, storeSettings.currencySymbol)}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {trackedOrder.timeline.map((step, i) => (
                  <div key={i} className="flex gap-3 text-sm">
                    <Package className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--mv-accent)' }} />
                    <div>
                      <div className="font-medium">{step.status}</div>
                      <div className="text-xs" style={{ color: 'var(--mv-muted)' }}>
                        {step.note} · <span className="font-data">{new Date(step.timestamp).toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // 10. Contact Us (CRM Lead Form + Interactive Flagship Map)
    if (pathname === '/contact') {
      return (
        <div className="mx-auto px-5 sm:px-8 py-12 space-y-14" style={{ maxWidth: 'var(--mv-container)' }}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
                Private Client Concierge
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-normal">Contact {storeSettings.brandName}</h1>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--mv-muted)' }}>
                Reach our atelier stylists for sizing guidance, bespoke tailoring appointments, private viewing bookings, or order care. Every inquiry flows directly into our clienteling team.
              </p>
              <div className="pt-4 space-y-2 text-sm border-t" style={{ borderColor: 'var(--mv-border)' }}>
                <div>Email: {storeSettings.contactEmail}</div>
                <div>Telephone: {storeSettings.contactPhone}</div>
                <div>WhatsApp Concierge: {storeSettings.whatsappNumber}</div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <form
                onSubmit={handleContactSubmit}
                className="p-6 sm:p-8 border space-y-4"
                style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Name</label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                      style={{ borderColor: 'var(--mv-border)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Email</label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                      style={{ borderColor: 'var(--mv-border)' }}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                    style={{ borderColor: 'var(--mv-border)' }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">How may we assist?</label>
                  <textarea
                    required
                    rows={4}
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                    style={{ borderColor: 'var(--mv-border)' }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={contactStatus === 'loading'}
                  className="px-6 py-3.5 text-xs uppercase tracking-[0.18em] cursor-pointer"
                  style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
                >
                  {contactStatus === 'loading' ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending...
                    </span>
                  ) : (
                    'Send Concierge Inquiry'
                  )}
                </button>
                {contactFeedback && (
                  <p className="text-xs" style={{ color: contactStatus === 'error' ? '#B91C1C' : 'var(--mv-muted)' }}>
                    {contactFeedback}
                  </p>
                )}
              </form>
            </div>
          </div>

          <FlagshipLocatorMap locations={storeSettings.flagshipLocations} brandName={storeSettings.brandName} />
        </div>
      );
    }

    // 11. Fashion Journal & Article Detail
    if (pathname === '/journal' || pathname.startsWith('/journal/')) {
      const slug = pathname.startsWith('/journal/') ? pathname.replace('/journal/', '') : '';
      if (slug) {
        const post = blogPosts.find((b) => b.slug === slug);
        if (post) {
          return (
            <article className="max-w-3xl mx-auto px-5 py-14 space-y-6">
              <button
                type="button"
                onClick={() => onNavigate('/journal')}
                className="text-xs uppercase tracking-[0.16em] underline cursor-pointer"
                style={{ color: 'var(--mv-muted)' }}
              >
                All Journal Essays
              </button>
              <div className="text-[11px] uppercase tracking-[0.2em]" style={{ color: 'var(--mv-accent)' }}>
                {post.category} · {post.readTime} · {post.publishedAt}
              </div>
              <h1 className="font-display text-4xl sm:text-5xl leading-tight">{post.title}</h1>
              <div className="text-xs" style={{ color: 'var(--mv-muted)' }}>
                By {post.author}
              </div>
              <div className="aspect-[16/9] overflow-hidden" style={{ backgroundColor: 'var(--mv-surface)' }}>
                <StorefrontImage src={post.coverImage} alt={post.title} className="w-full h-full object-cover" />
              </div>
              <div className="text-base leading-relaxed whitespace-pre-line pt-4" style={{ color: 'var(--mv-muted)' }}>
                {post.content}
              </div>
            </article>
          );
        }
      }

      return (
        <div className="mx-auto px-5 sm:px-8 py-12 space-y-10" style={{ maxWidth: 'var(--mv-container)' }}>
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
              Editorial Dispatches
            </p>
            <h1 className="font-display text-4xl sm:text-5xl mt-1.5 font-normal">Fashion Journal</h1>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {blogPosts.map((post) => (
              <article
                key={post.id}
                onClick={() => onNavigate(`/journal/${post.slug}`)}
                className="group cursor-pointer flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden mb-4" style={{ backgroundColor: 'var(--mv-surface)' }}>
                  <StorefrontImage
                    src={post.coverImage}
                    alt={post.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="text-[10px] uppercase tracking-[0.2em]" style={{ color: 'var(--mv-accent)' }}>
                  {post.category} · {post.readTime}
                </div>
                <h2 className="font-display text-2xl mt-1.5 group-hover:opacity-75 transition-opacity">
                  {post.title}
                </h2>
                <p className="text-sm mt-2 leading-relaxed line-clamp-3" style={{ color: 'var(--mv-muted)' }}>
                  {post.excerpt}
                </p>
              </article>
            ))}
          </div>
        </div>
      );
    }

    // 12. Any Dynamic Page configured in MongoDB (About, Our Story, Size Guide, FAQs, Policies, Custom Pages)
    if (matchedPage) {
      return (
        <SectionRenderer
          sections={matchedPage.sections}
          storeSettings={storeSettings}
          themeSettings={themeSettings}
          products={products}
          categories={categories}
          collections={collections}
          wishlistIds={wishlistIds}
          onToggleWishlist={toggleWishlist}
          onNavigate={onNavigate}
        />
      );
    }

    // Fallback
    return (
      <div className="max-w-xl mx-auto px-5 py-24 text-center space-y-4">
        <h1 className="font-display text-4xl">Page Not Found</h1>
        <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
          This page is not published yet. You can create or publish any page inside the Admin Panel.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="px-6 py-3 text-xs uppercase tracking-[0.18em] cursor-pointer"
          style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
        >
          Return Home
        </button>
      </div>
    );
  };

  const activeMegaItem: MenuItem | undefined = headerMenu.find(
    (m) => m.id === activeMegaId && m.children && m.children.length > 0
  );

  return (
    <div
      className={`min-h-screen flex flex-col font-body ${themeSettings.mode === 'dark' ? 'dark' : ''}`}
      style={buildThemeStyleVars(themeSettings)}
    >
      {/* Slim Dismissible Announcement Bar */}
      {storeSettings.announcementEnabled && !announcementDismissed && storeSettings.announcementText && (
        <div
          className="relative px-10 py-2 text-center text-[11px] uppercase tracking-[0.16em]"
          style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
        >
          <button
            type="button"
            onClick={() => storeSettings.announcementLink && onNavigate(storeSettings.announcementLink)}
            className="hover:underline cursor-pointer"
          >
            {storeSettings.announcementText}
          </button>
          <button
            type="button"
            aria-label="Dismiss announcement"
            onClick={() => setAnnouncementDismissed(true)}
            className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Zone Top Bar Header */}
      <header
        className="sticky top-0 z-40 border-b"
        style={{
          backgroundColor: 'var(--mv-bg)',
          borderColor: 'var(--mv-border)',
        }}
        onMouseLeave={() => setActiveMegaId(null)}
      >
        <div
          className="mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4"
          style={{ maxWidth: 'var(--mv-container)' }}
        >
          {/* Zone 1: Brand Wordmark + Mobile Hamburger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              aria-label="Open mobile navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
            >
              {storeSettings.logoUrl ? (
                <img src={storeSettings.logoUrl} alt={storeSettings.brandName} className="h-7 object-contain" />
              ) : (
                <span className="font-display text-2xl tracking-[0.14em] uppercase">
                  {storeSettings.brandName}
                </span>
              )}
            </button>
          </div>

          {/* Zone 2: Primary Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
            {headerMenu.slice(0, 6).map((item) => {
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isActive = pathname === item.href;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setActiveMegaId(hasChildren ? item.id : null)}
                  className="relative"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(item.href);
                      setActiveMegaId(null);
                    }}
                    className={`inline-flex items-center gap-1 text-xs uppercase tracking-[0.16em] whitespace-nowrap py-2 transition-opacity cursor-pointer ${
                      isActive ? 'opacity-100 font-medium' : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <span>{item.label}</span>
                    {hasChildren && <ChevronDown className="w-3 h-3 opacity-60" />}
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Zone 3: Compact Utility Cluster */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search and AI Concierge"
              className="p-1.5 hover:opacity-70 transition-opacity cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/wishlist')}
              aria-label="Wishlist"
              className="relative p-1.5 hover:opacity-70 transition-opacity cursor-pointer hidden sm:inline-flex"
            >
              <Heart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="font-data text-[10px] ml-0.5">{wishlistIds.length}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/account')}
              aria-label="Account"
              className="p-1.5 hover:opacity-70 transition-opacity cursor-pointer hidden sm:inline-flex"
            >
              <User className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="Shopping bag"
              className="inline-flex items-center gap-1.5 p-1.5 hover:opacity-70 transition-opacity cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-data text-xs">{cartCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] border hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap"
              style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          </div>
        </div>

        {/* Mega Menu Dropdown */}
        {activeMegaItem && (
          <div
            className="hidden lg:block border-t py-8 px-8"
            style={{ backgroundColor: 'var(--mv-bg)', borderColor: 'var(--mv-border)' }}
          >
            <div className="mx-auto grid grid-cols-4 gap-6" style={{ maxWidth: 'var(--mv-container)' }}>
              {activeMegaItem.children!.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => {
                    onNavigate(child.href);
                    setActiveMegaId(null);
                  }}
                  className="text-left p-3 hover:opacity-75 transition-opacity cursor-pointer"
                >
                  <div className="font-display text-xl">{child.label}</div>
                  {child.description && (
                    <div className="text-xs mt-1" style={{ color: 'var(--mv-muted)' }}>
                      {child.description}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Storefront Content */}
      <main className="flex-1">{renderMainContent()}</main>

      {/* Dynamic Footer */}
      <footer
        className="border-t mt-16"
        style={{ backgroundColor: 'var(--mv-surface)', borderColor: 'var(--mv-border)' }}
      >
        <div
          className="mx-auto px-5 sm:px-8 py-14 grid grid-cols-1 md:grid-cols-12 gap-10"
          style={{ maxWidth: 'var(--mv-container)' }}
        >
          <div className="md:col-span-4 space-y-3">
            <div className="font-display text-2xl uppercase tracking-[0.14em]">
              {storeSettings.brandName}
            </div>
            <p className="text-xs leading-relaxed max-w-sm" style={{ color: 'var(--mv-muted)' }}>
              {storeSettings.description}
            </p>
            <div className="text-xs pt-2 space-y-1" style={{ color: 'var(--mv-muted)' }}>
              <div>{storeSettings.contactEmail}</div>
              <div>{storeSettings.contactPhone}</div>
            </div>
          </div>

          <div className="md:col-span-5 grid grid-cols-2 gap-6">
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] mb-3">Client Care</div>
              <ul className="space-y-2 text-xs" style={{ color: 'var(--mv-muted)' }}>
                {footerMenu.slice(0, Math.ceil(footerMenu.length / 2)).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.href)}
                      className="hover:underline cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] mb-3">House & Legal</div>
              <ul className="space-y-2 text-xs" style={{ color: 'var(--mv-muted)' }}>
                {footerMenu.slice(Math.ceil(footerMenu.length / 2)).map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.href)}
                      className="hover:underline cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <div className="text-[11px] uppercase tracking-[0.18em]">Flagship Salons</div>
            <ul className="space-y-2 text-xs" style={{ color: 'var(--mv-muted)' }}>
              {storeSettings.flagshipLocations.map((loc) => (
                <li key={loc.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('/contact')}
                    className="hover:underline text-left cursor-pointer"
                  >
                    {loc.city} — {loc.hours}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          className="border-t py-5 px-5 sm:px-8"
          style={{ borderColor: 'var(--mv-border)' }}
        >
          <div
            className="mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px]"
            style={{ maxWidth: 'var(--mv-container)', color: 'var(--mv-muted)' }}
          >
            <span>
              © {new Date().getFullYear()} {storeSettings.brandName}. All rights reserved.
            </span>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => onNavigate('/order-tracking')} className="hover:underline cursor-pointer">
                Order Tracking
              </button>
              <button type="button" onClick={() => onNavigate('/admin')} className="hover:underline cursor-pointer">
                Super Admin Studio
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Independent Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex bg-black/50" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-80 max-w-[85vw] h-full p-6 flex flex-col overflow-y-auto"
            style={{ backgroundColor: 'var(--mv-bg)', color: 'var(--mv-text)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-5 border-b" style={{ borderColor: 'var(--mv-border)' }}>
              <span className="font-display text-xl uppercase tracking-[0.14em]">
                {storeSettings.brandName}
              </span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="py-5 space-y-3 flex-1">
              {mobileMenu.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.href);
                    setMobileMenuOpen(false);
                  }}
                  className="block w-full text-left py-2 text-sm uppercase tracking-[0.16em] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-4 border-t space-y-2" style={{ borderColor: 'var(--mv-border)' }}>
              <button
                type="button"
                onClick={() => {
                  onNavigate('/account');
                  setMobileMenuOpen(false);
                }}
                className="block w-full text-left py-2 text-xs uppercase tracking-[0.16em]"
              >
                My Account
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('/admin');
                  setMobileMenuOpen(false);
                }}
                className="block w-full text-left py-2 text-xs uppercase tracking-[0.16em]"
              >
                Super Admin Panel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shopping Bag Slide-Over Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setCartDrawerOpen(false)}>
          <div
            className="w-full max-w-md h-full flex flex-col p-6"
            style={{ backgroundColor: 'var(--mv-bg)', color: 'var(--mv-text)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b" style={{ borderColor: 'var(--mv-border)' }}>
              <h2 className="font-display text-2xl">Shopping Bag ({cartCount})</h2>
              <button type="button" onClick={() => setCartDrawerOpen(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-5 space-y-4">
              {cart.length === 0 ? (
                <p className="text-sm text-center py-12" style={{ color: 'var(--mv-muted)' }}>
                  Your bag is empty.
                </p>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={`${item.productId}-${item.size}-${item.color}`}
                    className="flex gap-3.5 pb-4 border-b"
                    style={{ borderColor: 'var(--mv-border)' }}
                  >
                    <div className="w-16 h-22 shrink-0 overflow-hidden" style={{ backgroundColor: 'var(--mv-surface)' }}>
                      <StorefrontImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-display text-lg truncate">{item.title}</div>
                      <div className="text-xs" style={{ color: 'var(--mv-muted)' }}>
                        {item.color} · {item.size}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border" style={{ borderColor: 'var(--mv-border)' }}>
                          <button type="button" onClick={() => updateCartQty(idx, -1)} className="px-2 py-1 cursor-pointer">
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-data">{item.quantity}</span>
                          <button type="button" onClick={() => updateCartQty(idx, 1)} className="px-2 py-1 cursor-pointer">
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="font-data text-sm">
                          {formatMoney(item.unitPrice * item.quantity, storeSettings.currencySymbol)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--mv-border)' }}>
                <div className="flex justify-between text-sm">
                  <span style={{ color: 'var(--mv-muted)' }}>Subtotal</span>
                  <span className="font-data font-medium">
                    {formatMoney(cartSubtotal, storeSettings.currencySymbol)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    onNavigate('/checkout');
                  }}
                  className="w-full py-3.5 text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
                >
                  Checkout <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    onNavigate('/cart');
                  }}
                  className="w-full py-2.5 text-xs uppercase tracking-[0.16em] border cursor-pointer"
                  style={{ borderColor: 'var(--mv-border)' }}
                >
                  View Full Bag
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Storefront Smart Search & Concierge Modal */}
      <SmartSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        products={products}
        storeSettings={storeSettings}
        onNavigate={onNavigate}
      />
    </div>
  );
};
