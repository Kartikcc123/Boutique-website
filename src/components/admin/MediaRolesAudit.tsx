import React, { useState } from 'react';
import {
  FileClock,
  FolderOpen,
  ImagePlus,
  Plus,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type {
  AdminRole,
  AdminUserPublic,
  AuditLog,
  MediaAsset,
} from '../../types/commerce';

const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin (Full Control)',
  store_manager: 'Store Manager (Builder, Catalog, Orders, CRM)',
  product_manager: 'Product Manager (Catalog & Media)',
  order_manager: 'Order Manager (Fulfillment & Invoices)',
  marketing_manager: 'Marketing Manager (Coupons, SEO & AI)',
  customer_support: 'Customer Support (CRM & Orders)',
};

export const MediaLibraryManager: React.FC<{
  mediaLibrary: MediaAsset[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ mediaLibrary, onRefresh, onToast }) => {
  const [folderFilter, setFolderFilter] = useState('All');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [folder, setFolder] = useState('Editorial');

  const folders = ['All', ...Array.from(new Set(mediaLibrary.map((m) => m.folder)))];
  const visible =
    folderFilter === 'All' ? mediaLibrary : mediaLibrary.filter((m) => m.folder === folderFilter);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      await apiRequest('/api/admin/media', {
        method: 'POST',
        authKind: 'admin',
        body: {
          name: file.name,
          url: reader.result,
          type: file.type.startsWith('video/') ? 'video' : 'image',
          folder,
          altText: file.name.replace(/\.[^.]+$/, ''),
        },
      });
      await onRefresh();
      onToast(`Uploaded "${file.name}" to Media Library.`);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.16em] font-medium">
            <FolderOpen className="w-4 h-4 text-[#A68A5B]" /> Centralized Media Library ({mediaLibrary.length})
          </div>
          <label className="px-4 py-2 text-xs bg-[#141210] text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Upload Local Image / Video
            <input type="file" accept="image/*,video/*" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim() || !url.trim()) return;
            await apiRequest('/api/admin/media', {
              method: 'POST',
              authKind: 'admin',
              body: { name: name.trim(), url: url.trim(), type: 'image', folder, altText: altText || name },
            });
            setName('');
            setUrl('');
            setAltText('');
            await onRefresh();
            onToast('External media URL registered.');
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs pt-3 border-t border-[#E5DFD3]"
        >
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Asset name"
            className="sm:col-span-3 px-3 py-2 border border-[#E5DFD3]"
          />
          <input
            type="text"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Image URL (https://... or /src/assets/...)"
            className="sm:col-span-4 px-3 py-2 border border-[#E5DFD3]"
          />
          <input
            type="text"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="SEO Alt Text"
            className="sm:col-span-3 px-3 py-2 border border-[#E5DFD3]"
          />
          <button type="submit" className="sm:col-span-2 py-2 border border-[#141210] inline-flex items-center justify-center gap-1 cursor-pointer">
            <ImagePlus className="w-3.5 h-3.5" /> Add URL
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5 pt-2">
          {folders.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFolderFilter(f)}
              className={`px-3 py-1 text-[11px] border cursor-pointer ${
                folderFilter === f ? 'bg-[#141210] text-white border-[#141210]' : 'border-[#E5DFD3] text-[#57534E]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {visible.map((asset) => (
          <div key={asset.id} className="bg-white border border-[#E5DFD3] overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-[#F3EFE7] overflow-hidden">
              {asset.type === 'video' ? (
                <video src={asset.url} controls className="w-full h-full object-cover" />
              ) : (
                <img src={asset.url} alt={asset.altText} className="w-full h-full object-cover" />
              )}
            </div>
            <div className="p-3 space-y-2 text-xs flex-1 flex flex-col justify-between">
              <div>
                <div className="font-medium truncate">{asset.name}</div>
                <div className="text-[10px] text-[#6B655E]">{asset.folder}</div>
              </div>
              <input
                type="text"
                defaultValue={asset.altText}
                onBlur={async (e) => {
                  if (e.target.value !== asset.altText) {
                    await apiRequest('/api/admin/media', {
                      method: 'POST',
                      authKind: 'admin',
                      body: { ...asset, altText: e.target.value },
                    });
                    await onRefresh();
                  }
                }}
                placeholder="Edit SEO alt text"
                className="w-full px-2 py-1 text-[11px] border border-[#E5DFD3]"
              />
              <div className="flex justify-between items-center pt-1">
                <span className="text-[10px] font-data text-[#8A8278] truncate max-w-[140px]">
                  {asset.url}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/api/admin/media/${asset.id}`, { method: 'DELETE', authKind: 'admin' });
                    await onRefresh();
                    onToast('Media asset removed.');
                  }}
                  className="text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const RolesAndAuditManager: React.FC<{
  adminUsers: AdminUserPublic[];
  auditLogs: AuditLog[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}> = ({ adminUsers, auditLogs, onRefresh, onToast }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('store_manager');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSaveStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        authKind: 'admin',
        body: { name, email, role, password, active: true },
      });
      setName('');
      setEmail('');
      setPassword('');
      await onRefresh();
      onToast(`Staff account "${email}" configured as ${role}.`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSaveStaff} className="lg:col-span-5 bg-white border border-[#E5DFD3] p-5 space-y-3 text-xs self-start">
          <div className="flex items-center gap-2 uppercase tracking-wider font-medium">
            <Shield className="w-4 h-4 text-[#A68A5B]" /> Add / Update Staff Role (RBAC)
          </div>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Staff Full Name"
            className="w-full px-3 py-2 border border-[#E5DFD3]"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="staff@maisonvalen.com"
            className="w-full px-3 py-2 border border-[#E5DFD3]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as AdminRole)}
            className="w-full px-3 py-2 border border-[#E5DFD3]"
          >
            {(Object.keys(ROLE_LABELS) as AdminRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Initial Password (8+ chars)"
            className="w-full px-3 py-2 border border-[#E5DFD3]"
          />
          {error && <p className="text-red-700">{error}</p>}
          <button type="submit" className="w-full py-2.5 bg-[#141210] text-white uppercase tracking-wider inline-flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Save Admin User
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-[#E5DFD3] p-5 space-y-3 text-xs">
          <h3 className="uppercase tracking-wider font-medium">Active Admin Accounts ({adminUsers.length})</h3>
          <div className="divide-y border-t border-[#E5DFD3]">
            {adminUsers.map((u) => (
              <div key={u.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium text-sm">{u.name}</div>
                  <div className="text-[#6B655E]">
                    {u.email} · <span className="font-data">{u.role}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiRequest(`/api/admin/users/${u.id}`, { method: 'DELETE', authKind: 'admin' });
                      await onRefresh();
                      onToast('Admin user deleted.');
                    } catch (err) {
                      onToast((err as Error).message);
                    }
                  }}
                  className="text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Security & Activity Audit Log */}
      <div className="bg-white border border-[#E5DFD3] p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-medium">
          <FileClock className="w-4 h-4 text-[#A68A5B]" /> System Audit Logs ({auditLogs.length})
        </div>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FBF9F5] border-b border-[#E5DFD3] uppercase text-[10px] text-[#6B655E]">
              <tr>
                <th className="p-2.5">Timestamp</th>
                <th className="p-2.5">Actor</th>
                <th className="p-2.5">Action</th>
                <th className="p-2.5">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DFD3]">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="p-2.5 font-data text-[11px] text-[#6B655E] whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="p-2.5">
                    {log.actorEmail} <span className="text-[#8A8278]">({log.actorRole})</span>
                  </td>
                  <td className="p-2.5 font-data">{log.action}</td>
                  <td className="p-2.5 text-[#57534E]">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
