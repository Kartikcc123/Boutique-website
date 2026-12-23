import React, { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  FolderPlus,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoney } from '../../lib/themeUtils';
import type {
  CategoryItem,
  CollectionItem,
  MediaAsset,
  Product,
  StoreSettings,
} from '../../types/commerce';

interface ProductManagerProps {
  products: Product[];
  categories: CategoryItem[];
  collections: CollectionItem[];
  mediaLibrary: MediaAsset[];
  storeSettings: StoreSettings;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const EMPTY_PRODUCT = (): Product => ({
  id: '',
  title: '',
  sku: `MV-${Math.floor(1000 + Math.random() * 9000)}`,
  slug: '',
  shortDescription: '',
  description: '',
  fabricDetails: '100% Natural Atelier Fibers',
  careInstructions: 'Specialist dry clean only',
  images: [],
  videoUrl: '',
  category: 'Outerwear',
  collection: 'Atelier Limestone AW26',
  variants: [
    { id: `v-${Date.now()}-1`, size: 'S', color: 'Ivory', colorHex: '#E9DFCE', sku: 'MV-NEW-S', stock: 8 },
    { id: `v-${Date.now()}-2`, size: 'M', color: 'Ivory', colorHex: '#E9DFCE', sku: 'MV-NEW-M', stock: 10 },
  ],
  regularPrice: 890,
  salePrice: undefined,
  lowStockThreshold: 3,
  tags: [],
  featured: false,
  newArrival: true,
  bestSeller: false,
  trending: false,
  status: 'active',
  seo: { metaTitle: '', metaDescription: '' },
  rating: 5,
  reviewCount: 0,
  createdAt: new Date().toISOString(),
});

export const ProductManager: React.FC<ProductManagerProps> = ({
  products,
  categories,
  collections,
  mediaLibrary,
  storeSettings,
  onRefresh,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'products' | 'categories' | 'collections'>('products');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [showMediaPicker, setShowMediaPicker] = useState(false);

  // Category & Collection forms
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [colName, setColName] = useState('');
  const [colSeason, setColSeason] = useState('AW26');
  const [colDesc, setColDesc] = useState('');

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  const lowStockCount = products.filter((p) =>
    p.variants.some((v) => v.stock <= p.lowStockThreshold)
  ).length;

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload: Product = {
      ...editing,
      slug:
        editing.slug.trim() ||
        editing.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, ''),
      seo: {
        metaTitle: editing.seo.metaTitle || `${editing.title} — ${storeSettings.brandName}`,
        metaDescription: editing.seo.metaDescription || editing.shortDescription || editing.title,
      },
    };
    await apiRequest('/api/admin/products', {
      method: 'POST',
      authKind: 'admin',
      body: payload,
    });
    setEditing(null);
    await onRefresh();
    onToast(`Saved product "${payload.title}".`);
  };

  const deleteProduct = async (id: string) => {
    await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE', authKind: 'admin' });
    await onRefresh();
    onToast('Product deleted.');
  };

  const exportCsv = () => {
    const headers = ['title', 'sku', 'category', 'collection', 'regularPrice', 'salePrice', 'stock', 'shortDescription'];
    const rows = products.map((p) => {
      const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
      return [
        `"${p.title.replace(/"/g, '""')}"`,
        `"${p.sku}"`,
        `"${p.category}"`,
        `"${p.collection}"`,
        p.regularPrice,
        p.salePrice ?? '',
        totalStock,
        `"${(p.shortDescription || '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${storeSettings.brandName.toLowerCase().replace(/\s+/g, '-')}-products.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return;
    const cols = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
    const parsed = lines.slice(1).map((line) => {
      const values = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(',');
      const obj: Record<string, any> = {};
      cols.forEach((col, i) => {
        obj[col] = (values[i] || '').replace(/^"|"$/g, '').trim();
      });
      return obj;
    });
    const res = await apiRequest<{ imported: number }>('/api/admin/products/bulk-import', {
      method: 'POST',
      authKind: 'admin',
      body: { products: parsed },
    });
    await onRefresh();
    onToast(`Imported ${res.imported} products from CSV.`);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(
            [
              ['products', `Products (${products.length})`],
              ['categories', `Categories (${categories.length})`],
              ['collections', `Collections (${collections.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 text-xs border cursor-pointer ${
                subTab === id
                  ? 'bg-[#141210] text-white border-[#141210]'
                  : 'border-[#E5DFD3] text-[#57534E] hover:bg-[#F3EFE7]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {subTab === 'products' && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-2 text-xs border border-[#E5DFD3] hover:bg-[#F3EFE7] inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import CSV
              <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
            </label>
            <button
              type="button"
              onClick={exportCsv}
              className="px-3 py-2 text-xs border border-[#E5DFD3] hover:bg-[#F3EFE7] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button
              type="button"
              onClick={() => setEditing(EMPTY_PRODUCT())}
              className="px-4 py-2 text-xs bg-[#141210] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </button>
          </div>
        )}
      </div>

      {/* PRODUCTS TAB */}
      {subTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8278]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, SKU, or category..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E5DFD3] outline-none"
              />
            </div>
            {lowStockCount > 0 && (
              <div className="inline-flex items-center gap-1.5 text-xs text-amber-800">
                <AlertTriangle className="w-3.5 h-3.5" />
                {lowStockCount} product{lowStockCount === 1 ? '' : 's'} with low-stock variants
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E5DFD3] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FBF9F5] border-b border-[#E5DFD3] uppercase text-[10px] tracking-wider text-[#6B655E]">
                <tr>
                  <th className="p-3.5">Product</th>
                  <th className="p-3.5">SKU</th>
                  <th className="p-3.5">Category · Collection</th>
                  <th className="p-3.5 text-right">Price</th>
                  <th className="p-3.5 text-right">Stock</th>
                  <th className="p-3.5">Flags</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD3]">
                {filteredProducts.map((p) => {
                  const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
                  const low = p.variants.some((v) => v.stock <= p.lowStockThreshold);
                  return (
                    <tr key={p.id} className="hover:bg-[#FBF9F5]">
                      <td className="p-3.5 flex items-center gap-3">
                        <div className="w-10 h-12 bg-[#F3EFE7] shrink-0 overflow-hidden">
                          {p.images[0] && (
                            <img src={p.images[0]} alt={p.title} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-sm">{p.title}</div>
                          <div className="text-[11px] text-[#6B655E] capitalize">{p.status}</div>
                        </div>
                      </td>
                      <td className="p-3.5 font-data text-[#6B655E]">{p.sku}</td>
                      <td className="p-3.5">
                        <div>{p.category}</div>
                        <div className="text-[11px] text-[#6B655E]">{p.collection}</div>
                      </td>
                      <td className="p-3.5 text-right font-data">
                        <div>{formatMoney(p.salePrice ?? p.regularPrice, storeSettings.currencySymbol)}</div>
                        {p.salePrice && (
                          <div className="line-through text-[10px] text-[#8A8278]">
                            {formatMoney(p.regularPrice, storeSettings.currencySymbol)}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 text-right font-data">
                        <span className={low ? 'text-amber-700 font-medium' : ''}>{totalStock}</span>
                        <div className="text-[10px] text-[#8A8278]">{p.variants.length} variants</div>
                      </td>
                      <td className="p-3.5 text-[11px] text-[#6B655E]">
                        {[
                          p.featured && 'Featured',
                          p.newArrival && 'New',
                          p.bestSeller && 'Best Seller',
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Standard'}
                      </td>
                      <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditing(JSON.parse(JSON.stringify(p)))}
                          className="px-2.5 py-1 border border-[#E5DFD3] hover:bg-[#F3EFE7] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          className="p-1.5 border border-[#E5DFD3] text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {subTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!catName.trim()) return;
              await apiRequest('/api/admin/categories', {
                method: 'POST',
                authKind: 'admin',
                body: {
                  name: catName.trim(),
                  slug: catName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  description: catDesc,
                  image: mediaLibrary[0]?.url || '',
                  featured: true,
                },
              });
              setCatName('');
              setCatDesc('');
              await onRefresh();
              onToast('Category created.');
            }}
            className="lg:col-span-4 bg-white border border-[#E5DFD3] p-5 space-y-3 self-start"
          >
            <h3 className="font-display text-2xl flex items-center gap-2">
              <FolderPlus className="w-5 h-5" /> Add Category
            </h3>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name"
              className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
            />
            <textarea
              rows={3}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
            />
            <button type="submit" className="w-full py-2.5 text-xs bg-[#141210] text-white uppercase tracking-wider cursor-pointer">
              Save Category
            </button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {categories.map((cat) => (
              <div key={cat.id} className="bg-white border border-[#E5DFD3] p-4 flex justify-between gap-3">
                <div>
                  <div className="font-display text-xl">{cat.name}</div>
                  <div className="text-[11px] font-data text-[#6B655E]">/category/{cat.slug}</div>
                  <p className="text-xs text-[#6B655E] mt-1">{cat.description}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/categories/${cat.id}`, { method: 'DELETE', authKind: 'admin' });
                    await onRefresh();
                  }}
                  className="text-red-700 self-start cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COLLECTIONS TAB */}
      {subTab === 'collections' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!colName.trim()) return;
              await apiRequest('/api/admin/collections', {
                method: 'POST',
                authKind: 'admin',
                body: {
                  name: colName.trim(),
                  slug: colName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  season: colSeason,
                  description: colDesc,
                  image: mediaLibrary[0]?.url || '',
                  featured: true,
                },
              });
              setColName('');
              setColDesc('');
              await onRefresh();
              onToast('Collection created.');
            }}
            className="lg:col-span-4 bg-white border border-[#E5DFD3] p-5 space-y-3 self-start"
          >
            <h3 className="font-display text-2xl">Add Collection</h3>
            <input
              type="text"
              required
              value={colName}
              onChange={(e) => setColName(e.target.value)}
              placeholder="Collection Name"
              className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
            />
            <input
              type="text"
              value={colSeason}
              onChange={(e) => setColSeason(e.target.value)}
              placeholder="Season (e.g. Resort 27)"
              className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
            />
            <textarea
              rows={3}
              value={colDesc}
              onChange={(e) => setColDesc(e.target.value)}
              placeholder="Editorial description"
              className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
            />
            <button type="submit" className="w-full py-2.5 text-xs bg-[#141210] text-white uppercase tracking-wider cursor-pointer">
              Save Collection
            </button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {collections.map((col) => (
              <div key={col.id} className="bg-white border border-[#E5DFD3] p-4 flex justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#A68A5B]">{col.season}</div>
                  <div className="font-display text-xl">{col.name}</div>
                  <p className="text-xs text-[#6B655E] mt-1">{col.description}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/collections/${col.id}`, { method: 'DELETE', authKind: 'admin' });
                    await onRefresh();
                  }}
                  className="text-red-700 self-start cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRODUCT EDITOR MODAL */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" onClick={() => setEditing(null)}>
          <form
            onSubmit={saveProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl h-full bg-white overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E5DFD3]">
              <h3 className="font-display text-2xl">{editing.id ? 'Edit Product' : 'Create Product'}</h3>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block text-[#6B655E] mb-1">Product Title</label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5DFD3]"
                />
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">SKU</label>
                <input
                  type="text"
                  required
                  value={editing.sku}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5DFD3] font-data"
                />
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">Category</label>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5DFD3]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">Collection</label>
                <select
                  value={editing.collection}
                  onChange={(e) => setEditing({ ...editing, collection: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5DFD3]"
                >
                  {collections.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">Regular Price ({storeSettings.currencySymbol})</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editing.regularPrice}
                  onChange={(e) => setEditing({ ...editing, regularPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#E5DFD3] font-data"
                />
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">Sale Price (optional)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.salePrice ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, salePrice: e.target.value ? Number(e.target.value) : undefined })
                  }
                  className="w-full px-3 py-2 border border-[#E5DFD3] font-data"
                />
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#6B655E] mb-1">Short Description</label>
                <input
                  type="text"
                  value={editing.shortDescription}
                  onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5DFD3]"
                />
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">Full Editorial Description</label>
                <textarea
                  rows={3}
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5DFD3]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#6B655E] mb-1">Fabric & Composition</label>
                  <input
                    type="text"
                    value={editing.fabricDetails}
                    onChange={(e) => setEditing({ ...editing, fabricDetails: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E5DFD3]"
                  />
                </div>
                <div>
                  <label className="block text-[#6B655E] mb-1">Product Video URL (optional)</label>
                  <input
                    type="text"
                    value={editing.videoUrl || ''}
                    onChange={(e) => setEditing({ ...editing, videoUrl: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E5DFD3]"
                  />
                </div>
              </div>
            </div>

            {/* Product Images */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <label className="uppercase tracking-wider text-[#6B655E]">Product Images</label>
                <button
                  type="button"
                  onClick={() => setShowMediaPicker((v) => !v)}
                  className="px-2.5 py-1 border border-[#E5DFD3] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" /> Pick from Media Library
                </button>
              </div>
              {showMediaPicker && (
                <div className="grid grid-cols-4 gap-2 p-2 bg-[#FBF9F5] border border-[#E5DFD3]">
                  {mediaLibrary
                    .filter((m) => m.type === 'image')
                    .map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setEditing({ ...editing, images: [...editing.images, m.url] });
                          setShowMediaPicker(false);
                        }}
                        className="border border-[#E5DFD3] hover:border-[#141210] overflow-hidden cursor-pointer"
                      >
                        <img src={m.url} alt={m.name} className="w-full h-16 object-cover" />
                      </button>
                    ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {editing.images.map((url, idx) => (
                  <div key={idx} className="relative w-16 h-20 border border-[#E5DFD3] overflow-hidden">
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({ ...editing, images: editing.images.filter((_, i) => i !== idx) })
                      }
                      className="absolute top-0.5 right-0.5 bg-black/70 text-white p-0.5 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Variants */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="uppercase tracking-wider text-[#6B655E]">Size & Color Variants</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      variants: [
                        ...editing.variants,
                        {
                          id: `v-${Date.now()}`,
                          size: 'L',
                          color: 'Obsidian',
                          colorHex: '#1A1918',
                          sku: `${editing.sku}-L`,
                          stock: 5,
                        },
                      ],
                    })
                  }
                  className="px-2.5 py-1 border border-[#E5DFD3] cursor-pointer"
                >
                  + Add Variant
                </button>
              </div>
              {editing.variants.map((v, idx) => (
                <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={v.size}
                    onChange={(e) => {
                      const next = [...editing.variants];
                      next[idx] = { ...v, size: e.target.value };
                      setEditing({ ...editing, variants: next });
                    }}
                    placeholder="Size"
                    className="col-span-2 px-2 py-1 border border-[#E5DFD3] font-data"
                  />
                  <input
                    type="text"
                    value={v.color}
                    onChange={(e) => {
                      const next = [...editing.variants];
                      next[idx] = { ...v, color: e.target.value };
                      setEditing({ ...editing, variants: next });
                    }}
                    placeholder="Color"
                    className="col-span-3 px-2 py-1 border border-[#E5DFD3]"
                  />
                  <input
                    type="color"
                    value={v.colorHex}
                    onChange={(e) => {
                      const next = [...editing.variants];
                      next[idx] = { ...v, colorHex: e.target.value };
                      setEditing({ ...editing, variants: next });
                    }}
                    className="col-span-1 h-7 border border-[#E5DFD3]"
                  />
                  <input
                    type="text"
                    value={v.sku}
                    onChange={(e) => {
                      const next = [...editing.variants];
                      next[idx] = { ...v, sku: e.target.value };
                      setEditing({ ...editing, variants: next });
                    }}
                    placeholder="SKU"
                    className="col-span-3 px-2 py-1 border border-[#E5DFD3] font-data"
                  />
                  <input
                    type="number"
                    min={0}
                    value={v.stock}
                    onChange={(e) => {
                      const next = [...editing.variants];
                      next[idx] = { ...v, stock: Number(e.target.value) };
                      setEditing({ ...editing, variants: next });
                    }}
                    placeholder="Stock"
                    className="col-span-2 px-2 py-1 border border-[#E5DFD3] font-data"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({ ...editing, variants: editing.variants.filter((x) => x.id !== v.id) })
                    }
                    className="col-span-1 text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Toggles */}
            <div className="flex flex-wrap gap-4 text-xs pt-2 border-t border-[#E5DFD3]">
              {(
                [
                  ['featured', 'Featured'],
                  ['newArrival', 'New Arrival'],
                  ['bestSeller', 'Best Seller'],
                  ['trending', 'Trending'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing[key])}
                    onChange={(e) => setEditing({ ...editing, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex gap-2 pt-3 border-t border-[#E5DFD3]">
              <button type="submit" className="px-6 py-2.5 bg-[#141210] text-white text-xs uppercase tracking-wider cursor-pointer">
                Save Product
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-5 py-2.5 border border-[#E5DFD3] text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
