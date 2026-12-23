import React from 'react';
import { Heart } from 'lucide-react';
import type { Product, StoreSettings, ThemeSettings } from '../../types/commerce';
import { formatMoney } from '../../lib/themeUtils';
import { StorefrontImage } from './StorefrontImage';

interface ProductCardProps {
  product: Product;
  storeSettings: StoreSettings;
  themeSettings: ThemeSettings;
  isWishlisted: boolean;
  onToggleWishlist: (productId: string) => void;
  onNavigate: (href: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  storeSettings,
  themeSettings,
  isWishlisted,
  onToggleWishlist,
  onNavigate,
}) => {
  const cardStyle = themeSettings.layout.productCardStyle;
  const totalStock = product.variants.reduce((acc, v) => acc + v.stock, 0);
  const price = product.salePrice ?? product.regularPrice;

  // Single refined text label max (zero pill clutter)
  const editorialTag =
    totalStock === 0
      ? 'Sold Out'
      : product.salePrice
        ? 'Private Offer'
        : product.newArrival
          ? 'New Arrival'
          : product.bestSeller
            ? 'Signature'
            : '';

  const wrapperClass =
    cardStyle === 'bordered'
      ? 'group flex flex-col border transition-transform duration-300 hover:-translate-y-1'
      : 'group flex flex-col transition-transform duration-300 hover:-translate-y-1';

  return (
    <article
      className={wrapperClass}
      style={{
        borderColor: cardStyle === 'bordered' ? 'var(--mv-border)' : 'transparent',
        borderRadius: 'var(--mv-radius)',
        backgroundColor: cardStyle === 'bordered' ? 'var(--mv-surface)' : 'transparent',
      }}
    >
      <div
        className="relative aspect-[3/4] overflow-hidden cursor-pointer"
        style={{
          backgroundColor: 'var(--mv-surface)',
          borderRadius: 'var(--mv-radius)',
        }}
        onClick={() => onNavigate(`/product/${product.slug}`)}
      >
        <StorefrontImage
          src={product.images[0]}
          alt={product.title}
          fallbackLabel={product.title}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />

        {editorialTag && (
          <span
            className="absolute top-3 left-3 text-[10px] uppercase tracking-[0.18em] px-2 py-1"
            style={{
              backgroundColor: 'var(--mv-bg)',
              color: 'var(--mv-text)',
            }}
          >
            {editorialTag}
          </span>
        )}

        <button
          type="button"
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(product.id);
          }}
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center transition-colors"
          style={{
            backgroundColor: 'var(--mv-bg)',
            color: isWishlisted ? 'var(--mv-accent)' : 'var(--mv-text)',
            borderRadius: 'var(--mv-radius)',
          }}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className={cardStyle === 'bordered' ? 'p-4 flex flex-col flex-1' : 'pt-3.5 flex flex-col flex-1'}>
        <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--mv-muted)' }}>
          <span className="truncate">{product.category}</span>
          {product.variants.length > 0 && (
            <div className="flex items-center gap-1 shrink-0">
              {Array.from(new Map(product.variants.map((v) => [v.color, v.colorHex])).entries())
                .slice(0, 3)
                .map(([color, hex]) => (
                  <span
                    key={color}
                    title={color}
                    className="w-2.5 h-2.5 rounded-full border"
                    style={{ backgroundColor: hex, borderColor: 'var(--mv-border)' }}
                  />
                ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate(`/product/${product.slug}`)}
          className="text-left mt-1.5 font-display text-lg leading-snug hover:opacity-75 transition-opacity"
          style={{ color: 'var(--mv-text)' }}
        >
          {product.title}
        </button>

        <div className="mt-1.5 flex items-baseline gap-2 font-data text-sm">
          <span style={{ color: 'var(--mv-text)' }}>
            {formatMoney(price, storeSettings.currencySymbol)}
          </span>
          {product.salePrice && (
            <span className="line-through text-xs" style={{ color: 'var(--mv-muted)' }}>
              {formatMoney(product.regularPrice, storeSettings.currencySymbol)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
