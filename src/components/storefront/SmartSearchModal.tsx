import React, { useState } from 'react';
import { ImagePlus, Loader2, Search, Sparkles, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { apiRequest } from '../../lib/api';
import { formatMoney } from '../../lib/themeUtils';
import type { Product, StoreSettings } from '../../types/commerce';
import { StorefrontImage } from './StorefrontImage';

interface SmartSearchModalProps {
  open: boolean;
  onClose: () => void;
  products: Product[];
  storeSettings: StoreSettings;
  onNavigate: (href: string) => void;
}

export const SmartSearchModal: React.FC<SmartSearchModalProps> = ({
  open,
  onClose,
  products,
  storeSettings,
  onNavigate,
}) => {
  const [tab, setTab] = useState<'semantic' | 'concierge'>('semantic');
  const [query, setQuery] = useState('');
  const [refImageDataUrl, setRefImageDataUrl] = useState('');
  const [refMimeType, setRefMimeType] = useState('image/jpeg');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [semanticResults, setSemanticResults] = useState<{ product: Product; score: number }[] | null>(null);

  const [conciergePrompt, setConciergePrompt] = useState('');
  const [conciergeLoading, setConciergeLoading] = useState(false);
  const [conciergeReply, setConciergeReply] = useState('');
  const [conciergeError, setConciergeError] = useState('');

  if (!open) return null;

  const quickLocalMatches = query.trim()
    ? products.filter((p) => {
        const hay = `${p.title} ${p.category} ${p.collection} ${p.shortDescription} ${p.tags.join(' ')}`.toLowerCase();
        return hay.includes(query.trim().toLowerCase());
      })
    : products.slice(0, 4);

  const handleUploadRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRefMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRefImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const runSemanticSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() && !refImageDataUrl) return;
    setSearching(true);
    setSearchError('');
    try {
      const res = await apiRequest<{ results: { product: Product; score: number }[] }>(
        '/api/ai/embed-search',
        {
          method: 'POST',
          body: {
            query: query.trim(),
            imageBase64: refImageDataUrl || undefined,
            imageMimeType: refMimeType,
          },
        }
      );
      setSemanticResults(res.results);
    } catch (err) {
      setSearchError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  const runConcierge = async (promptText?: string) => {
    const p = (promptText ?? conciergePrompt).trim();
    if (!p) return;
    setConciergeLoading(true);
    setConciergeError('');
    try {
      const res = await apiRequest<{ text: string }>('/api/ai/fast-assist', {
        method: 'POST',
        body: {
          prompt: p,
          context: `Storefront private client inquiry for ${storeSettings.brandName}`,
        },
      });
      setConciergeReply(res.text);
    } catch (err) {
      setConciergeError((err as Error).message);
    } finally {
      setConciergeLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div
        className="w-full max-w-xl h-full overflow-y-auto p-6 sm:p-8 flex flex-col"
        style={{ backgroundColor: 'var(--mv-bg)', color: 'var(--mv-text)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-5 border-b" style={{ borderColor: 'var(--mv-border)' }}>
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em]" style={{ color: 'var(--mv-accent)' }}>
              {storeSettings.brandName}
            </p>
            <h2 className="font-display text-2xl mt-0.5">Search & Atelier Concierge</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-2 hover:opacity-70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-6 mt-5 border-b" style={{ borderColor: 'var(--mv-border)' }}>
          <button
            type="button"
            onClick={() => setTab('semantic')}
            className={`pb-3 text-xs uppercase tracking-[0.16em] border-b-2 transition-colors cursor-pointer ${
              tab === 'semantic' ? 'font-medium' : 'opacity-60'
            }`}
            style={{
              borderColor: tab === 'semantic' ? 'var(--mv-text)' : 'transparent',
            }}
          >
            Semantic & Visual Search
          </button>
          <button
            type="button"
            onClick={() => setTab('concierge')}
            className={`pb-3 text-xs uppercase tracking-[0.16em] border-b-2 transition-colors cursor-pointer ${
              tab === 'concierge' ? 'font-medium' : 'opacity-60'
            }`}
            style={{
              borderColor: tab === 'concierge' ? 'var(--mv-text)' : 'transparent',
            }}
          >
            Instant Style Concierge
          </button>
        </div>

        {tab === 'semantic' ? (
          <div className="mt-6 flex-1 flex flex-col gap-6">
            <form onSubmit={runSemanticSearch} className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (!e.target.value && !refImageDataUrl) setSemanticResults(null);
                  }}
                  placeholder="Describe a silhouette, fabric, or occasion (e.g. ivory coat for Paris evening)..."
                  className="w-full pl-10 pr-4 py-3 text-sm bg-transparent border outline-none"
                  style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  className="inline-flex items-center gap-2 text-xs px-3 py-2 border cursor-pointer hover:opacity-80"
                  style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{refImageDataUrl ? 'Change Reference Photo' : 'Upload Inspiration Photo'}</span>
                  <input type="file" accept="image/*" onChange={handleUploadRef} className="hidden" />
                </label>

                <button
                  type="submit"
                  disabled={searching || (!query.trim() && !refImageDataUrl)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs uppercase tracking-[0.16em] disabled:opacity-40 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--mv-primary)',
                    color: 'var(--mv-primary-fg)',
                    borderRadius: 'var(--mv-radius)',
                  }}
                >
                  {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  AI Semantic Match
                </button>
              </div>

              {refImageDataUrl && (
                <div className="flex items-center gap-3 p-2 border" style={{ borderColor: 'var(--mv-border)' }}>
                  <img src={refImageDataUrl} alt="Reference upload" className="w-12 h-12 object-cover" />
                  <span className="text-xs flex-1 truncate" style={{ color: 'var(--mv-muted)' }}>
                    Reference image ready for multimodal visual matching
                  </span>
                  <button
                    type="button"
                    onClick={() => setRefImageDataUrl('')}
                    className="text-xs underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </form>

            {searchError && (
              <div className="p-3.5 text-xs border border-amber-700/40 bg-amber-950/5 text-amber-900 dark:text-amber-200">
                {searchError}
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--mv-muted)' }}>
                <span>{semanticResults ? 'Semantic Similarity Ranking' : 'Instant Catalog Matches'}</span>
                {semanticResults && (
                  <button
                    type="button"
                    onClick={() => setSemanticResults(null)}
                    className="underline cursor-pointer"
                  >
                    Clear AI Rank
                  </button>
                )}
              </div>

              {(semanticResults
                ? semanticResults
                : quickLocalMatches.map((product) => ({ product, score: null as number | null }))
              ).map(({ product, score }) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => {
                    onNavigate(`/product/${product.slug}`);
                    onClose();
                  }}
                  className="w-full flex items-center gap-4 p-2.5 border text-left hover:opacity-85 transition-opacity cursor-pointer"
                  style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
                >
                  <div className="w-16 h-20 shrink-0 overflow-hidden" style={{ backgroundColor: 'var(--mv-surface)' }}>
                    <StorefrontImage src={product.images[0]} alt={product.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--mv-muted)' }}>
                      {product.category} · {product.collection}
                    </div>
                    <div className="font-display text-lg truncate">{product.title}</div>
                    <div className="font-data text-xs mt-1">
                      {formatMoney(product.salePrice ?? product.regularPrice, storeSettings.currencySymbol)}
                    </div>
                  </div>
                  {score !== null && (
                    <div className="text-right shrink-0">
                      <div className="font-data text-xs font-medium" style={{ color: 'var(--mv-accent)' }}>
                        {Math.max(0, Math.round(score * 100))}% match
                      </div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-6 flex-1 flex flex-col gap-5">
            <p className="text-sm" style={{ color: 'var(--mv-muted)' }}>
              Ask our rapid styling concierge about sizing, tailoring drape, fabric care, or complete wardrobe pairings.
            </p>

            <div className="flex flex-wrap gap-2">
              {[
                'Style an evening look around the Obsidian Blazer',
                'How does the Mulberry Silk Trench fit over cashmere?',
                'Suggest a travel capsule under $2,000',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => {
                    setConciergePrompt(suggestion);
                    runConcierge(suggestion);
                  }}
                  className="text-xs px-3 py-1.5 border text-left hover:opacity-75 cursor-pointer"
                  style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runConcierge();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={conciergePrompt}
                onChange={(e) => setConciergePrompt(e.target.value)}
                placeholder="Ask about fit, fabrics, or styling..."
                className="flex-1 px-4 py-3 text-sm bg-transparent border outline-none"
                style={{ borderColor: 'var(--mv-border)', borderRadius: 'var(--mv-radius)' }}
              />
              <button
                type="submit"
                disabled={conciergeLoading || !conciergePrompt.trim()}
                className="px-5 py-3 text-xs uppercase tracking-[0.16em] disabled:opacity-40 cursor-pointer"
                style={{
                  backgroundColor: 'var(--mv-primary)',
                  color: 'var(--mv-primary-fg)',
                  borderRadius: 'var(--mv-radius)',
                }}
              >
                {conciergeLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Ask'}
              </button>
            </form>

            {conciergeError && (
              <div className="p-3.5 text-xs border border-amber-700/40 text-amber-800 dark:text-amber-200">
                {conciergeError}
              </div>
            )}

            {conciergeReply && (
              <div
                className="p-5 border text-sm leading-relaxed space-y-2"
                style={{
                  borderColor: 'var(--mv-border)',
                  backgroundColor: 'var(--mv-surface)',
                  borderRadius: 'var(--mv-radius)',
                }}
              >
                <div className="text-[10px] uppercase tracking-[0.2em]" style={{ color: 'var(--mv-accent)' }}>
                  Atelier Stylist Note
                </div>
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <ReactMarkdown>{conciergeReply}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
