import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  Loader2,
  MapPin,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoney } from '../../lib/themeUtils';
import type {
  Order,
  Product,
  Review,
  StoreSettings,
  ThemeSettings,
} from '../../types/commerce';
import {
  CheckoutAddressAutocomplete,
  type ParsedAddress,
} from '../maps/CheckoutAddressAutocomplete';
import { ProductCard } from './ProductCard';
import { StorefrontImage } from './StorefrontImage';

export interface CartItem {
  productId: string;
  title: string;
  slug: string;
  image: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
}

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  reviews: Review[];
  storeSettings: StoreSettings;
  themeSettings: ThemeSettings;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (item: CartItem) => void;
  onNavigate: (href: string) => void;
  onReviewAdded: (review: Review) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  reviews,
  storeSettings,
  themeSettings,
  wishlistIds,
  onToggleWishlist,
  onAddToCart,
  onNavigate,
  onReviewAdded,
}) => {
  const colors = Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries());
  const [selectedColor, setSelectedColor] = useState(colors[0]?.[0] || '');
  const sizesForColor = product.variants.filter((v) => v.color === selectedColor);
  const [selectedSize, setSelectedSize] = useState(sizesForColor[0]?.size || product.variants[0]?.size || '');
  const [activeImage, setActiveImage] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState(false);

  // Review form state
  const [reviewerName, setReviewerName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState('');

  useEffect(() => {
    const firstColor = colors[0]?.[0] || '';
    setSelectedColor(firstColor);
    const matching = product.variants.filter((v) => v.color === firstColor);
    setSelectedSize(matching[0]?.size || product.variants[0]?.size || '');
    setActiveImage(0);
  }, [product.id]);

  const activeVariant =
    product.variants.find((v) => v.color === selectedColor && v.size === selectedSize) ||
    product.variants[0];
  const price = activeVariant?.priceOverride ?? product.salePrice ?? product.regularPrice;
  const inStock = (activeVariant?.stock ?? 0) > 0;
  const isLowStock = inStock && (activeVariant?.stock ?? 0) <= product.lowStockThreshold;
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const related = allProducts
    .filter((p) => p.id !== product.id && (p.category === product.category || p.collection === product.collection))
    .slice(0, 4);

  const handleAdd = () => {
    if (!inStock) return;
    onAddToCart({
      productId: product.id,
      title: product.title,
      slug: product.slug,
      image: product.images[0] || '',
      size: activeVariant?.size || 'One Size',
      color: activeVariant?.color || 'Default',
      unitPrice: price,
      quantity: 1,
    });
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewerName.trim() || !reviewComment.trim()) return;
    setSubmittingReview(true);
    setReviewMsg('');
    try {
      const res = await apiRequest<{ review: Review }>('/api/storefront/reviews', {
        method: 'POST',
        body: {
          productId: product.id,
          customerName: reviewerName.trim(),
          rating: reviewRating,
          title: reviewTitle.trim(),
          comment: reviewComment.trim(),
        },
      });
      onReviewAdded(res.review);
      setReviewerName('');
      setReviewTitle('');
      setReviewComment('');
      setReviewMsg('Thank you. Your client review has been published.');
    } catch (err) {
      setReviewMsg((err as Error).message);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto px-5 sm:px-8 py-10 sm:py-14" style={{ maxWidth: 'var(--mv-container)' }}>
      <button
        type="button"
        onClick={() => onNavigate('/shop')}
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] mb-8 hover:opacity-70 cursor-pointer"
        style={{ color: 'var(--mv-muted)' }}
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Catalog
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Left: Editorial Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div
            className="aspect-[3/4] overflow-hidden"
            style={{ backgroundColor: 'var(--mv-surface)', borderRadius: 'var(--mv-radius)' }}
          >
            <StorefrontImage
              src={product.images[activeImage] || product.images[0]}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`aspect-[3/4] overflow-hidden border transition-opacity cursor-pointer ${
                    activeImage === i ? 'opacity-100' : 'opacity-60 hover:opacity-90'
                  }`}
                  style={{
                    borderColor: activeImage === i ? 'var(--mv-text)' : 'var(--mv-border)',
                    borderRadius: 'var(--mv-radius)',
                  }}
                >
                  <StorefrontImage src={img} alt={`${product.title} view ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
          {product.videoUrl && (
            <div className="border p-3" style={{ borderColor: 'var(--mv-border)' }}>
              <video src={product.videoUrl} controls className="w-full max-h-[380px] object-cover" />
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 self-start space-y-6">
          <div>
            <div className="text-[11px] uppercase tracking-[0.2em]" style={{ color: 'var(--mv-muted)' }}>
              {product.category} · {product.collection}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-normal mt-2 leading-tight">
              {product.title}
            </h1>
            <div className="mt-3 flex items-baseline gap-3">
              <span className="font-data text-2xl">
                {formatMoney(price, storeSettings.currencySymbol)}
              </span>
              {product.salePrice && (
                <span className="font-data text-sm line-through" style={{ color: 'var(--mv-muted)' }}>
                  {formatMoney(product.regularPrice, storeSettings.currencySymbol)}
                </span>
              )}
              <span className="text-xs ml-auto font-data" style={{ color: 'var(--mv-muted)' }}>
                SKU {activeVariant?.sku || product.sku}
              </span>
            </div>
          </div>

          <p className="text-sm leading-relaxed" style={{ color: 'var(--mv-muted)' }}>
            {product.description}
          </p>

          {/* Color Selector */}
          {colors.length > 0 && (
            <div>
              <div className="text-xs uppercase tracking-[0.16em] mb-2.5">
                Color — <span style={{ color: 'var(--mv-muted)' }}>{selectedColor}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {colors.map(([color, hex]) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setSelectedColor(color);
                      const nextSizes = product.variants.filter((v) => v.color === color);
                      if (nextSizes.length > 0 && !nextSizes.some((v) => v.size === selectedSize)) {
                        setSelectedSize(nextSizes[0].size);
                      }
                    }}
                    className={`flex items-center gap-2 px-3 py-1.5 text-xs border cursor-pointer ${
                      selectedColor === color ? 'ring-1' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{
                      borderColor: selectedColor === color ? 'var(--mv-text)' : 'var(--mv-border)',
                      borderRadius: 'var(--mv-radius)',
                    }}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border"
                      style={{ backgroundColor: hex, borderColor: 'var(--mv-border)' }}
                    />
                    <span>{color}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selector */}
          {sizesForColor.length > 0 && (
            <div>
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.16em] mb-2.5">
                <span>Size</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/size-guide')}
                  className="underline lowercase tracking-normal cursor-pointer"
                  style={{ color: 'var(--mv-muted)' }}
                >
                  Size & Fit Guide
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {sizesForColor.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    disabled={v.stock === 0}
                    onClick={() => setSelectedSize(v.size)}
                    className="min-w-[52px] px-3.5 py-2.5 text-xs font-data border transition-colors disabled:opacity-35 cursor-pointer"
                    style={{
                      borderColor: selectedSize === v.size ? 'var(--mv-primary)' : 'var(--mv-border)',
                      backgroundColor: selectedSize === v.size ? 'var(--mv-primary)' : 'transparent',
                      color: selectedSize === v.size ? 'var(--mv-primary-fg)' : 'var(--mv-text)',
                      borderRadius: 'var(--mv-radius)',
                    }}
                  >
                    {v.size}
                  </button>
                ))}
              </div>
              <div className="mt-2.5 text-xs" style={{ color: isLowStock ? '#B45309' : 'var(--mv-muted)' }}>
                {!inStock
                  ? 'Currently out of stock in this selection.'
                  : isLowStock
                    ? `Limited availability — only ${activeVariant?.stock} left in the atelier.`
                    : `In stock (${activeVariant?.stock} available) — dispatches within 24 hours.`}
              </div>
            </div>
          )}

          {/* Primary Purchase Actions */}
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              disabled={!inStock}
              onClick={handleAdd}
              className="flex-1 py-4 px-6 text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer"
              style={{
                backgroundColor: 'var(--mv-primary)',
                color: 'var(--mv-primary-fg)',
                borderRadius: 'var(--mv-radius)',
              }}
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" /> Added to Bag
                </>
              ) : inStock ? (
                'Add to Shopping Bag'
              ) : (
                'Out of Stock'
              )}
            </button>
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className="w-14 border flex items-center justify-center cursor-pointer"
              style={{
                borderColor: 'var(--mv-border)',
                color: wishlistIds.includes(product.id) ? 'var(--mv-accent)' : 'var(--mv-text)',
                borderRadius: 'var(--mv-radius)',
              }}
            >
              <Heart className={`w-5 h-5 ${wishlistIds.includes(product.id) ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Fabric, Care & Delivery */}
          <div className="pt-5 border-t space-y-4 text-xs" style={{ borderColor: 'var(--mv-border)' }}>
            <div>
              <div className="uppercase tracking-[0.16em] mb-1">Material & Composition</div>
              <p style={{ color: 'var(--mv-muted)' }}>{product.fabricDetails}</p>
            </div>
            <div>
              <div className="uppercase tracking-[0.16em] mb-1">Garment Care</div>
              <p style={{ color: 'var(--mv-muted)' }}>{product.careInstructions}</p>
            </div>
            <div className="flex items-center gap-5 pt-2" style={{ color: 'var(--mv-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" /> Free delivery over{' '}
                {formatMoney(storeSettings.freeShippingThreshold, storeSettings.currencySymbol)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" /> 14-day complimentary returns
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Client Reviews & Submit Review */}
      <div className="mt-20 pt-12 border-t grid grid-cols-1 lg:grid-cols-12 gap-10" style={{ borderColor: 'var(--mv-border)' }}>
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-3xl">Client Impressions</h2>
            <span className="text-xs font-data" style={{ color: 'var(--mv-muted)' }}>
              {productReviews.length} review{productReviews.length === 1 ? '' : 's'}
            </span>
          </div>
          {productReviews.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
              Be the first private client to share your impression of this silhouette.
            </p>
          ) : (
            <div className="space-y-5">
              {productReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 border"
                  style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1" style={{ color: 'var(--mv-accent)' }}>
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-current" />
                      ))}
                    </div>
                    <span className="text-xs font-data" style={{ color: 'var(--mv-muted)' }}>
                      {rev.createdAt}
                    </span>
                  </div>
                  <h3 className="font-display text-lg mt-2">{rev.title}</h3>
                  <p className="text-sm mt-1.5 leading-relaxed" style={{ color: 'var(--mv-muted)' }}>
                    {rev.comment}
                  </p>
                  <div className="text-xs mt-3 font-medium">
                    {rev.customerName} {rev.verified && <span style={{ color: 'var(--mv-muted)' }}>· Verified Client</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmitReview}
            className="p-6 border space-y-4"
            style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
          >
            <h3 className="font-display text-2xl">Write a Review</h3>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Your Name</label>
              <input
                type="text"
                required
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                style={{ borderColor: 'var(--mv-border)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Rating</label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className="p-1 cursor-pointer"
                    style={{ color: n <= reviewRating ? 'var(--mv-accent)' : 'var(--mv-border)' }}
                  >
                    <Star className="w-5 h-5 fill-current" />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Headline</label>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="e.g. Effortless tailoring and drape"
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                style={{ borderColor: 'var(--mv-border)' }}
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Comment</label>
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                style={{ borderColor: 'var(--mv-border)' }}
              />
            </div>
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-3 text-xs uppercase tracking-[0.18em] cursor-pointer"
              style={{
                backgroundColor: 'var(--mv-primary)',
                color: 'var(--mv-primary-fg)',
                borderRadius: 'var(--mv-radius)',
              }}
            >
              {submittingReview ? 'Publishing...' : 'Publish Review'}
            </button>
            {reviewMsg && <p className="text-xs" style={{ color: 'var(--mv-muted)' }}>{reviewMsg}</p>}
          </form>
        </div>
      </div>

      {/* Related Pieces */}
      {related.length > 0 && (
        <div className="mt-20 pt-12 border-t" style={{ borderColor: 'var(--mv-border)' }}>
          <h2 className="font-display text-3xl mb-8">Complementary Pieces</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                storeSettings={storeSettings}
                themeSettings={themeSettings}
                isWishlisted={wishlistIds.includes(p.id)}
                onToggleWishlist={onToggleWishlist}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface CheckoutViewProps {
  cart: CartItem[];
  storeSettings: StoreSettings;
  activeCoupons: { code: string; type: string; value: number; minOrder: number }[];
  customerUser: { name: string; email: string; phone?: string } | null;
  onOrderSuccess: (order: Order) => void;
  onNavigate: (href: string) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  cart,
  storeSettings,
  activeCoupons,
  customerUser,
  onOrderSuccess,
  onNavigate,
}) => {
  const [name, setName] = useState(customerUser?.name || '');
  const [email, setEmail] = useState(customerUser?.email || '');
  const [phone, setPhone] = useState(customerUser?.phone || '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; type: string; value: number; minOrder: number } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'Razorpay'>('COD');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  const subtotal = cart.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0);
  const discount = appliedCoupon
    ? appliedCoupon.type === 'fixed'
      ? Math.min(subtotal, appliedCoupon.value)
      : Math.round((subtotal * appliedCoupon.value) / 100)
    : 0;
  const shippingFee =
    subtotal - discount >= storeSettings.freeShippingThreshold ? 0 : storeSettings.shippingFee;
  const total = Math.max(0, subtotal - discount + shippingFee);

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const match = activeCoupons.find((c) => c.code.toUpperCase() === code);
    if (!match) {
      setAppliedCoupon(null);
      setCouponFeedback('Coupon code not recognized or expired.');
      return;
    }
    if (subtotal < match.minOrder) {
      setAppliedCoupon(null);
      setCouponFeedback(
        `Minimum order of ${formatMoney(match.minOrder, storeSettings.currencySymbol)} required for ${match.code}.`
      );
      return;
    }
    setAppliedCoupon(match);
    setCouponFeedback(`Privilege code ${match.code} applied.`);
  };

  const handleSelectAddress = (parsed: ParsedAddress) => {
    setLine1(parsed.line1);
    setCity(parsed.city);
    setStateVal(parsed.state);
    setPostalCode(parsed.postalCode);
    setCountry(parsed.country);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest<{ order: Order }>('/api/storefront/orders', {
        method: 'POST',
        body: {
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          shippingAddress: {
            line1,
            city,
            state: stateVal,
            postalCode,
            country,
          },
          items: cart.map((c) => ({
            productId: c.productId,
            size: c.size,
            color: c.color,
            quantity: c.quantity,
          })),
          couponCode: appliedCoupon?.code,
          paymentMethod,
        },
      });
      setCompletedOrder(res.order);
      onOrderSuccess(res.order);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (completedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-16 text-center space-y-6">
        <div
          className="w-12 h-12 mx-auto border flex items-center justify-center"
          style={{ borderColor: 'var(--mv-accent)', color: 'var(--mv-accent)' }}
        >
          <Check className="w-6 h-6" />
        </div>
        <p className="text-[11px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
          Order Confirmed
        </p>
        <h1 className="font-display text-4xl">Thank You, {completedOrder.customerName}</h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--mv-muted)' }}>
          Your order <strong className="font-data">{completedOrder.orderNumber}</strong> (Invoice{' '}
          <span className="font-data">{completedOrder.invoiceNumber}</span>) has been recorded in our atelier system.
        </p>
        <div
          className="p-6 border text-left space-y-2 text-sm"
          style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
        >
          <div className="flex justify-between">
            <span style={{ color: 'var(--mv-muted)' }}>Payment Method</span>
            <span>{completedOrder.paymentMethod}</span>
          </div>
          <div className="flex justify-between">
            <span style={{ color: 'var(--mv-muted)' }}>Shipping To</span>
            <span className="text-right">
              {completedOrder.shippingAddress.line1}, {completedOrder.shippingAddress.city}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t font-data font-medium" style={{ borderColor: 'var(--mv-border)' }}>
            <span>Total</span>
            <span>{formatMoney(completedOrder.total, storeSettings.currencySymbol)}</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onNavigate(`/order-tracking?order=${encodeURIComponent(completedOrder.orderNumber)}`)}
            className="px-6 py-3 text-xs uppercase tracking-[0.18em] cursor-pointer"
            style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
          >
            Track This Order
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/shop')}
            className="px-6 py-3 text-xs uppercase tracking-[0.18em] border cursor-pointer"
            style={{ borderColor: 'var(--mv-border)' }}
          >
            Continue Browsing
          </button>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-5 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl">Your Shopping Bag is Empty</h1>
        <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
          Explore our latest tailored silhouettes and leather archive to begin checkout.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/shop')}
          className="px-6 py-3 text-xs uppercase tracking-[0.18em] cursor-pointer"
          style={{ backgroundColor: 'var(--mv-primary)', color: 'var(--mv-primary-fg)' }}
        >
          Explore Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto px-5 sm:px-8 py-12" style={{ maxWidth: 'var(--mv-container)' }}>
      <h1 className="font-display text-4xl mb-8">Private Checkout</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-8">
          {/* Contact Details */}
          <div className="space-y-4">
            <h2 className="font-display text-2xl pb-2 border-b" style={{ borderColor: 'var(--mv-border)' }}>
              Client Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Phone / WhatsApp</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+33 6 00 00 00 00"
                className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                style={{ borderColor: 'var(--mv-border)' }}
              />
            </div>
          </div>

          {/* Shipping Address with Google Places Autocomplete */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--mv-border)' }}>
              <h2 className="font-display text-2xl">Delivery Address</h2>
              <span className="inline-flex items-center gap-1 text-[11px]" style={{ color: 'var(--mv-muted)' }}>
                <MapPin className="w-3 h-3" /> Google Places Autocomplete
              </span>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Street Address</label>
              <CheckoutAddressAutocomplete
                value={line1}
                onChange={setLine1}
                onSelectAddress={handleSelectAddress}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">City</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">State / Region</label>
                <input
                  type="text"
                  value={stateVal}
                  onChange={(e) => setStateVal(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Postal Code</label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5">Country</label>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-4">
            <h2 className="font-display text-2xl pb-2 border-b" style={{ borderColor: 'var(--mv-border)' }}>
              Payment Selection
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className="p-4 border text-left cursor-pointer"
                style={{
                  borderColor: paymentMethod === 'COD' ? 'var(--mv-primary)' : 'var(--mv-border)',
                  backgroundColor: paymentMethod === 'COD' ? 'var(--mv-surface)' : 'transparent',
                }}
              >
                <div className="text-sm font-medium">Cash on Delivery (COD)</div>
                <div className="text-xs mt-1" style={{ color: 'var(--mv-muted)' }}>
                  Pay upon white-glove courier arrival. Available immediately.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('Razorpay')}
                className="p-4 border text-left cursor-pointer"
                style={{
                  borderColor: paymentMethod === 'Razorpay' ? 'var(--mv-primary)' : 'var(--mv-border)',
                  backgroundColor: paymentMethod === 'Razorpay' ? 'var(--mv-surface)' : 'transparent',
                }}
              >
                <div className="text-sm font-medium">Razorpay Online Checkout</div>
                <div className="text-xs mt-1" style={{ color: 'var(--mv-muted)' }}>
                  {storeSettings.paymentConfig.razorpayConfigured
                    ? 'Cards, UPI, and NetBanking enabled.'
                    : 'Records order as pending payment until RAZORPAY_KEY_ID & SECRET are configured in Secrets.'}
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div
            className="p-6 sm:p-8 border space-y-5 sticky top-24"
            style={{ borderColor: 'var(--mv-border)', backgroundColor: 'var(--mv-surface)' }}
          >
            <h2 className="font-display text-2xl">Order Summary</h2>
            <div className="space-y-3.5 max-h-72 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={`${item.productId}-${item.size}-${item.color}`} className="flex gap-3.5 text-sm">
                  <div className="w-14 h-18 shrink-0 overflow-hidden bg-black/5">
                    <StorefrontImage src={item.image} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-display text-base truncate">{item.title}</div>
                    <div className="text-xs" style={{ color: 'var(--mv-muted)' }}>
                      {item.color} · {item.size} · Qty {item.quantity}
                    </div>
                  </div>
                  <div className="font-data text-sm shrink-0">
                    {formatMoney(item.unitPrice * item.quantity, storeSettings.currencySymbol)}
                  </div>
                </div>
              ))}
            </div>

            {/* Coupon Code */}
            <div className="pt-4 border-t" style={{ borderColor: 'var(--mv-border)' }}>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Privilege or Coupon Code"
                  className="flex-1 px-3 py-2 text-xs uppercase bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)' }}
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 text-xs uppercase tracking-[0.14em] border cursor-pointer"
                  style={{ borderColor: 'var(--mv-text)' }}
                >
                  Apply
                </button>
              </div>
              {couponFeedback && (
                <p className="text-xs mt-1.5" style={{ color: 'var(--mv-muted)' }}>
                  {couponFeedback}
                </p>
              )}
              {activeCoupons.length > 0 && (
                <p className="text-[11px] mt-1.5" style={{ color: 'var(--mv-muted)' }}>
                  Active offers: {activeCoupons.map((c) => c.code).join(' · ')}
                </p>
              )}
            </div>

            <div className="pt-4 border-t space-y-2 text-sm" style={{ borderColor: 'var(--mv-border)' }}>
              <div className="flex justify-between">
                <span style={{ color: 'var(--mv-muted)' }}>Subtotal</span>
                <span className="font-data">{formatMoney(subtotal, storeSettings.currencySymbol)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between" style={{ color: 'var(--mv-accent)' }}>
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span className="font-data">-{formatMoney(discount, storeSettings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span style={{ color: 'var(--mv-muted)' }}>Express Delivery</span>
                <span className="font-data">
                  {shippingFee === 0 ? 'Complimentary' : formatMoney(shippingFee, storeSettings.currencySymbol)}
                </span>
              </div>
              <div
                className="flex justify-between pt-3 border-t text-base font-medium"
                style={{ borderColor: 'var(--mv-border)' }}
              >
                <span>Total</span>
                <span className="font-data">{formatMoney(total, storeSettings.currencySymbol)}</span>
              </div>
            </div>

            {error && <p className="text-xs text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--mv-primary)',
                color: 'var(--mv-primary-fg)',
                borderRadius: 'var(--mv-radius)',
              }}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Placing Order...
                </>
              ) : (
                `Complete Order · ${formatMoney(total, storeSettings.currencySymbol)}`
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
