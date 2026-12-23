import React, { useState } from 'react';
import {
  Copy,
  Edit3,
  FileText,
  Menu as MenuIcon,
  Newspaper,
  Plus,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { BlogPost, DynamicPage, MenuItem, NavigationMenu } from '../../types/commerce';

interface PageAndMenuBuilderProps {
  pages: DynamicPage[];
  menus: NavigationMenu[];
  blogPosts: BlogPost[];
  onChangePages: (pages: DynamicPage[]) => void;
  onChangeMenus: (menus: NavigationMenu[]) => void;
  onRefresh: () => Promise<void>;
  onSaveDraft: (summary?: string) => Promise<void>;
  onPublish: (note: string) => Promise<void>;
  onOpenInVisualBuilder: (pageId: string) => void;
  saving: boolean;
}

export const PageAndMenuBuilder: React.FC<PageAndMenuBuilderProps> = ({
  pages,
  menus,
  blogPosts,
  onChangePages,
  onChangeMenus,
  onRefresh,
  onSaveDraft,
  onPublish,
  onOpenInVisualBuilder,
  saving,
}) => {
  const [subTab, setSubTab] = useState<'pages' | 'menus' | 'journal'>('pages');
  const [selectedMenuId, setSelectedMenuId] = useState<string>(menus[0]?.id || '');

  // New page form
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');
  const [newPageTemplate, setNewPageTemplate] = useState<DynamicPage['template']>('editorial');

  // Journal editor
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null);

  const createPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPageTitle.trim()) return;
    const rawSlug =
      newPageSlug.trim() ||
      `/${newPageTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`;
    const slug = rawSlug.startsWith('/') ? rawSlug : `/${rawSlug}`;
    const created: DynamicPage = {
      id: `page-${Date.now()}`,
      slug,
      title: newPageTitle.trim(),
      template: newPageTemplate,
      status: 'published',
      isSystem: false,
      seo: {
        metaTitle: `${newPageTitle.trim()} — Maison Valen`,
        metaDescription: `Explore ${newPageTitle.trim()} at Maison Valen.`,
      },
      sections: [
        {
          id: `sec-${Date.now()}`,
          type: 'rich_content',
          label: `${newPageTitle.trim()} Content`,
          visible: true,
          order: 0,
          content: {
            eyebrow: 'Editorial Page',
            heading: newPageTitle.trim(),
            body: 'Customize this page directly inside the Visual Website Builder.',
          },
          style: { paddingY: 64, maxWidth: 'narrow' },
          responsive: {},
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    onChangePages([...pages, created]);
    setNewPageTitle('');
    setNewPageSlug('');
  };

  const duplicatePage = (page: DynamicPage) => {
    const copy: DynamicPage = {
      ...JSON.parse(JSON.stringify(page)),
      id: `page-${Date.now()}`,
      title: `${page.title} (Copy)`,
      slug: `${page.slug === '/' ? '/home' : page.slug}-copy-${Date.now().toString().slice(-3)}`,
      isSystem: false,
      status: 'draft',
      updatedAt: new Date().toISOString(),
    };
    onChangePages([...pages, copy]);
  };

  const activeMenu = menus.find((m) => m.id === selectedMenuId) || menus[0];

  const updateActiveMenuItems = (items: MenuItem[]) => {
    if (!activeMenu) return;
    onChangeMenus(menus.map((m) => (m.id === activeMenu.id ? { ...m, items } : m)));
  };

  const saveBlogPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost) return;
    await apiRequest('/api/admin/blog', {
      method: 'POST',
      authKind: 'admin',
      body: editingPost,
    });
    setEditingPost(null);
    await onRefresh();
  };

  const deleteBlogPost = async (id: string) => {
    await apiRequest(`/api/admin/blog/${id}`, { method: 'DELETE', authKind: 'admin' });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(
            [
              ['pages', FileText, `Dynamic Pages (${pages.length})`],
              ['menus', MenuIcon, `Navigation & Mega-Menus (${menus.length})`],
              ['journal', Newspaper, `Fashion Journal (${blogPosts.length})`],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-2 text-xs inline-flex items-center gap-1.5 border cursor-pointer ${
                subTab === id
                  ? 'bg-[#141210] text-white border-[#141210]'
                  : 'border-[#E5DFD3] text-[#57534E] hover:bg-[#F3EFE7]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => onSaveDraft('Saved pages and navigation menus draft')}
            className="px-3.5 py-2 text-xs border border-[#141210] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => onPublish('Published pages and navigation updates')}
            className="px-4 py-2 text-xs bg-[#141210] text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" /> Publish
          </button>
        </div>
      </div>

      {/* TAB 1: DYNAMIC PAGE BUILDER */}
      {subTab === 'pages' && (
        <div className="space-y-5">
          <form onSubmit={createPage} className="bg-white border border-[#E5DFD3] p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="block text-[11px] uppercase text-[#6B655E] mb-1">New Page Title</label>
              <input
                type="text"
                required
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
                placeholder="e.g. Private Appointments"
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] uppercase text-[#6B655E] mb-1">URL Slug</label>
              <input
                type="text"
                value={newPageSlug}
                onChange={(e) => setNewPageSlug(e.target.value)}
                placeholder="/private-appointments"
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3] font-data"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] uppercase text-[#6B655E] mb-1">Template</label>
              <select
                value={newPageTemplate}
                onChange={(e) => setNewPageTemplate(e.target.value as any)}
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
              >
                <option value="editorial">Editorial</option>
                <option value="custom">Custom Landing Page</option>
                <option value="policy">Policy</option>
                <option value="faq">FAQ</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full py-2 bg-[#141210] text-white text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Create
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E5DFD3] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FBF9F5] border-b border-[#E5DFD3] uppercase text-[10px] tracking-wider text-[#6B655E]">
                <tr>
                  <th className="p-3.5">Page Title</th>
                  <th className="p-3.5">Slug</th>
                  <th className="p-3.5">Template</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Sections</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD3]">
                {pages.map((page) => (
                  <tr key={page.id} className="hover:bg-[#FBF9F5]">
                    <td className="p-3.5 font-medium">
                      <input
                        type="text"
                        value={page.title}
                        onChange={(e) =>
                          onChangePages(
                            pages.map((p) => (p.id === page.id ? { ...p, title: e.target.value } : p))
                          )
                        }
                        className="bg-transparent border-b border-transparent focus:border-[#141210] outline-none"
                      />
                    </td>
                    <td className="p-3.5 font-data text-[#6B655E]">
                      <input
                        type="text"
                        value={page.slug}
                        disabled={page.slug === '/'}
                        onChange={(e) =>
                          onChangePages(
                            pages.map((p) => (p.id === page.id ? { ...p, slug: e.target.value } : p))
                          )
                        }
                        className="bg-transparent border-b border-transparent focus:border-[#141210] outline-none disabled:opacity-60"
                      />
                    </td>
                    <td className="p-3.5 capitalize">{page.template}</td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() =>
                          onChangePages(
                            pages.map((p) =>
                              p.id === page.id
                                ? { ...p, status: p.status === 'published' ? 'draft' : 'published' }
                                : p
                            )
                          )
                        }
                        className={`text-[11px] underline cursor-pointer ${
                          page.status === 'published' ? 'text-emerald-800' : 'text-amber-800'
                        }`}
                      >
                        {page.status}
                      </button>
                    </td>
                    <td className="p-3.5 font-data">{page.sections.length}</td>
                    <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenInVisualBuilder(page.id)}
                        className="px-2.5 py-1 border border-[#141210] hover:bg-[#141210] hover:text-white cursor-pointer"
                      >
                        Edit Layout
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicatePage(page)}
                        title="Duplicate page"
                        className="p-1.5 border border-[#E5DFD3] hover:bg-[#F3EFE7] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5 inline" />
                      </button>
                      {!page.isSystem && (
                        <button
                          type="button"
                          onClick={() => onChangePages(pages.filter((p) => p.id !== page.id))}
                          title="Delete page"
                          className="p-1.5 border border-[#E5DFD3] text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: NAVIGATION & MEGA-MENU BUILDER */}
      {subTab === 'menus' && activeMenu && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-3 bg-white border border-[#E5DFD3] p-4 space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-[#6B655E] mb-2">
              Storefront Menus
            </div>
            {menus.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMenuId(m.id)}
                className={`w-full text-left px-3 py-2.5 text-xs border cursor-pointer ${
                  activeMenu.id === m.id
                    ? 'border-[#141210] bg-[#F3EFE7] font-medium'
                    : 'border-[#E5DFD3] hover:bg-[#FBF9F5]'
                }`}
              >
                <div>{m.name}</div>
                <div className="text-[10px] font-data text-[#6B655E]">
                  key: {m.key} · {m.items.length} links
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 bg-white border border-[#E5DFD3] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">{activeMenu.name}</h3>
              <button
                type="button"
                onClick={() =>
                  updateActiveMenuItems([
                    ...activeMenu.items,
                    { id: `mi-${Date.now()}`, label: 'New Link', href: '/shop', type: 'page', children: [] },
                  ])
                }
                className="px-3 py-1.5 text-xs bg-[#141210] text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Menu Item
              </button>
            </div>

            <div className="space-y-3">
              {activeMenu.items.map((item, idx) => (
                <div key={item.id} className="p-3.5 border border-[#E5DFD3] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) => {
                        const next = [...activeMenu.items];
                        next[idx] = { ...item, label: e.target.value };
                        updateActiveMenuItems(next);
                      }}
                      placeholder="Label"
                      className="sm:col-span-4 px-2.5 py-1.5 text-xs border border-[#E5DFD3]"
                    />
                    <input
                      type="text"
                      value={item.href}
                      onChange={(e) => {
                        const next = [...activeMenu.items];
                        next[idx] = { ...item, href: e.target.value };
                        updateActiveMenuItems(next);
                      }}
                      placeholder="/href"
                      className="sm:col-span-4 px-2.5 py-1.5 text-xs border border-[#E5DFD3] font-data"
                    />
                    <div className="sm:col-span-4 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...activeMenu.items];
                          next[idx] = {
                            ...item,
                            isMegaMenu: true,
                            children: [
                              ...(item.children || []),
                              { id: `sub-${Date.now()}`, label: 'Sub Link', href: '/shop', description: '' },
                            ],
                          };
                          updateActiveMenuItems(next);
                        }}
                        className="px-2 py-1 text-[11px] border border-[#E5DFD3] hover:bg-[#F3EFE7] cursor-pointer"
                      >
                        + Dropdown Child
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveMenuItems(activeMenu.items.filter((x) => x.id !== item.id))
                        }
                        className="p-1.5 text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {item.children && item.children.length > 0 && (
                    <div className="pl-5 space-y-2 border-l border-[#E5DFD3]">
                      {item.children.map((ch, cIdx) => (
                        <div key={ch.id} className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            value={ch.label}
                            onChange={(e) => {
                              const next = [...activeMenu.items];
                              const children = [...(item.children || [])];
                              children[cIdx] = { ...ch, label: e.target.value };
                              next[idx] = { ...item, children };
                              updateActiveMenuItems(next);
                            }}
                            placeholder="Child label"
                            className="col-span-4 px-2 py-1 text-xs border border-[#E5DFD3]"
                          />
                          <input
                            type="text"
                            value={ch.href}
                            onChange={(e) => {
                              const next = [...activeMenu.items];
                              const children = [...(item.children || [])];
                              children[cIdx] = { ...ch, href: e.target.value };
                              next[idx] = { ...item, children };
                              updateActiveMenuItems(next);
                            }}
                            placeholder="/category/..."
                            className="col-span-4 px-2 py-1 text-xs border border-[#E5DFD3] font-data"
                          />
                          <input
                            type="text"
                            value={ch.description || ''}
                            onChange={(e) => {
                              const next = [...activeMenu.items];
                              const children = [...(item.children || [])];
                              children[cIdx] = { ...ch, description: e.target.value };
                              next[idx] = { ...item, children };
                              updateActiveMenuItems(next);
                            }}
                            placeholder="Mega-menu caption"
                            className="col-span-3 px-2 py-1 text-xs border border-[#E5DFD3]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...activeMenu.items];
                              next[idx] = {
                                ...item,
                                children: (item.children || []).filter((x) => x.id !== ch.id),
                              };
                              updateActiveMenuItems(next);
                            }}
                            className="col-span-1 text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FASHION JOURNAL (BLOG CRUD) */}
      {subTab === 'journal' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setEditingPost({
                  id: '',
                  slug: '',
                  title: '',
                  excerpt: '',
                  content: '',
                  coverImage: '',
                  author: 'Atelier Editorial Desk',
                  category: 'Craftsmanship',
                  readTime: '4 min read',
                  publishedAt: new Date().toISOString().slice(0, 10),
                  status: 'published',
                })
              }
              className="px-4 py-2 text-xs bg-[#141210] text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Journal Essay
            </button>
          </div>

          {editingPost && (
            <form onSubmit={saveBlogPost} className="bg-white border border-[#E5DFD3] p-5 space-y-3">
              <h3 className="font-display text-2xl">{editingPost.id ? 'Edit Essay' : 'New Essay'}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={editingPost.title}
                  onChange={(e) =>
                    setEditingPost({
                      ...editingPost,
                      title: e.target.value,
                      slug:
                        editingPost.slug ||
                        e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                    })
                  }
                  placeholder="Article title"
                  className="px-3 py-2 text-xs border border-[#E5DFD3]"
                />
                <input
                  type="text"
                  required
                  value={editingPost.slug}
                  onChange={(e) => setEditingPost({ ...editingPost, slug: e.target.value })}
                  placeholder="url-slug"
                  className="px-3 py-2 text-xs border border-[#E5DFD3] font-data"
                />
                <input
                  type="text"
                  value={editingPost.coverImage}
                  onChange={(e) => setEditingPost({ ...editingPost, coverImage: e.target.value })}
                  placeholder="Cover image URL"
                  className="px-3 py-2 text-xs border border-[#E5DFD3]"
                />
              </div>
              <input
                type="text"
                value={editingPost.excerpt}
                onChange={(e) => setEditingPost({ ...editingPost, excerpt: e.target.value })}
                placeholder="Short excerpt"
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
              />
              <textarea
                rows={5}
                required
                value={editingPost.content}
                onChange={(e) => setEditingPost({ ...editingPost, content: e.target.value })}
                placeholder="Full editorial copy..."
                className="w-full px-3 py-2 text-xs border border-[#E5DFD3]"
              />
              <div className="flex gap-2">
                <button type="submit" className="px-4 py-2 text-xs bg-[#141210] text-white cursor-pointer">
                  Save Essay
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="px-4 py-2 text-xs border border-[#E5DFD3] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {blogPosts.map((post) => (
              <div key={post.id} className="bg-white border border-[#E5DFD3] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-[#A68A5B]">
                    {post.category} · {post.publishedAt}
                  </div>
                  <div className="font-display text-xl mt-1">{post.title}</div>
                  <p className="text-xs text-[#6B655E] mt-1 line-clamp-2">{post.excerpt}</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5DFD3]">
                  <button
                    type="button"
                    onClick={() => setEditingPost(post)}
                    className="px-2.5 py-1 text-xs border border-[#E5DFD3] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBlogPost(post.id)}
                    className="px-2.5 py-1 text-xs border border-[#E5DFD3] text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
