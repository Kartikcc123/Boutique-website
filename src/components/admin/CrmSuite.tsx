import React, { useState } from 'react';
import {
  Mail,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoney } from '../../lib/themeUtils';
import type {
  AutomationTemplate,
  Customer,
  CustomerSegment,
  Lead,
  LeadSource,
  LeadStatus,
  StoreSettings,
} from '../../types/commerce';

const LEAD_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Interested', 'Follow-up', 'Converted', 'Lost'];

interface CrmSuiteProps {
  customers: Customer[];
  segments: CustomerSegment[];
  leads: Lead[];
  automationTemplates: AutomationTemplate[];
  storeSettings: StoreSettings;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const CrmSuite: React.FC<CrmSuiteProps> = ({
  customers,
  segments,
  leads,
  automationTemplates,
  storeSettings,
  onRefresh,
  onToast,
}) => {
  const [tab, setTab] = useState<'customers' | 'segments' | 'leads' | 'automations'>('customers');
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [newTagText, setNewTagText] = useState('');

  // Segment creator
  const [segName, setSegName] = useState('');
  const [segDesc, setSegDesc] = useState('');
  const [segMinSpend, setSegMinSpend] = useState<number>(1500);
  const [segMinOrders, setSegMinOrders] = useState<number>(1);

  // Manual Lead creator
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadSource, setLeadSource] = useState<LeadSource>('whatsapp');
  const [leadMessage, setLeadMessage] = useState('');

  // Evaluate segment rules live against MongoDB customer records
  const evaluateSegment = (seg: CustomerSegment): Customer[] => {
    const nowMs = Date.now();
    return customers.filter((c) => {
      if (seg.rules.minSpend !== undefined && c.totalSpend < seg.rules.minSpend) return false;
      if (seg.rules.minOrders !== undefined && c.orderCount < seg.rules.minOrders) return false;
      if (seg.rules.maxOrders !== undefined && c.orderCount > seg.rules.maxOrders) return false;
      if (seg.rules.abandonedCartOnly && !(c.abandonedCartValue && c.abandonedCartValue > 0)) return false;
      if (seg.rules.tag && !c.tags.includes(seg.rules.tag)) return false;
      if (seg.rules.inactiveDays !== undefined && c.lastPurchaseDate) {
        const diffDays = (nowMs - new Date(c.lastPurchaseDate).getTime()) / (1000 * 60 * 60 * 24);
        if (diffDays < seg.rules.inactiveDays) return false;
      }
      return true;
    });
  };

  const filteredCustomers = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const saveCustomerUpdate = async (updated: Customer) => {
    const res = await apiRequest<{ customer: Customer }>('/api/admin/customers', {
      method: 'POST',
      authKind: 'admin',
      body: updated,
    });
    setSelectedCustomer(res.customer);
    await onRefresh();
    onToast(`Updated CRM profile for ${updated.name}.`);
  };

  const updateLead = async (lead: Lead) => {
    await apiRequest('/api/admin/leads', {
      method: 'POST',
      authKind: 'admin',
      body: lead,
    });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-4 flex flex-wrap gap-2">
        {(
          [
            ['customers', Users, `Customers (${customers.length})`],
            ['segments', UserCheck, `Segments (${segments.length})`],
            ['leads', MessageSquare, `Leads Pipeline (${leads.length})`],
            ['automations', Mail, `WhatsApp & Email Rules (${automationTemplates.length})`],
          ] as const
        ).map(([id, Icon, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs inline-flex items-center gap-1.5 border cursor-pointer ${
              tab === id
                ? 'bg-[#141210] text-white border-[#141210]'
                : 'border-[#E5DFD3] text-[#57534E] hover:bg-[#F3EFE7]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* TAB 1: CUSTOMERS DATABASE */}
      {tab === 'customers' && (
        <div className="space-y-4">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8278]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client name, email, tag..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E5DFD3] outline-none"
            />
          </div>

          <div className="bg-white border border-[#E5DFD3] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FBF9F5] border-b border-[#E5DFD3] uppercase text-[10px] tracking-wider text-[#6B655E]">
                <tr>
                  <th className="p-3.5">Client</th>
                  <th className="p-3.5 text-right">Orders</th>
                  <th className="p-3.5 text-right">Total Spend</th>
                  <th className="p-3.5 text-right">AOV</th>
                  <th className="p-3.5 text-right">CLV</th>
                  <th className="p-3.5">Tags</th>
                  <th className="p-3.5 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD3]">
                {filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FBF9F5]">
                    <td className="p-3.5">
                      <div className="font-medium text-sm">{c.name}</div>
                      <div className="text-[11px] text-[#6B655E]">{c.email} · {c.phone}</div>
                    </td>
                    <td className="p-3.5 text-right font-data">{c.orderCount}</td>
                    <td className="p-3.5 text-right font-data font-medium">
                      {formatMoney(c.totalSpend, storeSettings.currencySymbol)}
                    </td>
                    <td className="p-3.5 text-right font-data">
                      {formatMoney(c.avgOrderValue, storeSettings.currencySymbol)}
                    </td>
                    <td className="p-3.5 text-right font-data">
                      {formatMoney(c.clv, storeSettings.currencySymbol)}
                    </td>
                    <td className="p-3.5 text-[11px] text-[#6B655E]">{c.tags.join(' · ') || '—'}</td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(c)}
                        className="px-2.5 py-1 border border-[#141210] hover:bg-[#141210] hover:text-white cursor-pointer"
                      >
                        Open CRM
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: AUTOMATED & CUSTOM SEGMENTS */}
      {tab === 'segments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {segments.map((seg) => {
              const matched = evaluateSegment(seg);
              return (
                <div key={seg.id} className="bg-white border border-[#E5DFD3] p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-2xl">{seg.name}</div>
                      <p className="text-xs text-[#6B655E] mt-0.5">{seg.description}</p>
                    </div>
                    {!seg.isSystem && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/segments/${seg.id}`, { method: 'DELETE', authKind: 'admin' });
                          await onRefresh();
                        }}
                        className="text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="pt-3 border-t border-[#E5DFD3] flex items-center justify-between text-xs">
                    <span className="font-data font-medium">{matched.length} matching clients</span>
                    <span className="text-[#6B655E] truncate max-w-[180px]">
                      {matched.map((m) => m.name).join(', ') || 'No current matches'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!segName.trim()) return;
              await apiRequest('/api/admin/segments', {
                method: 'POST',
                authKind: 'admin',
                body: {
                  name: segName.trim(),
                  description: segDesc || `Spend >= $${segMinSpend} and Orders >= ${segMinOrders}`,
                  isSystem: false,
                  rules: { minSpend: segMinSpend, minOrders: segMinOrders },
                },
              });
              setSegName('');
              setSegDesc('');
              await onRefresh();
              onToast('Custom CRM segment created.');
            }}
            className="lg:col-span-4 bg-white border border-[#E5DFD3] p-5 space-y-3 self-start text-xs"
          >
            <h3 className="font-display text-2xl">Create Custom Segment</h3>
            <input
              type="text"
              required
              value={segName}
              onChange={(e) => setSegName(e.target.value)}
              placeholder="Segment Name (e.g. Paris Couture VIP)"
              className="w-full px-3 py-2 border border-[#E5DFD3]"
            />
            <input
              type="text"
              value={segDesc}
              onChange={(e) => setSegDesc(e.target.value)}
              placeholder="Description"
              className="w-full px-3 py-2 border border-[#E5DFD3]"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[#6B655E] mb-1">Min Spend</label>
                <input
                  type="number"
                  value={segMinSpend}
                  onChange={(e) => setSegMinSpend(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 border border-[#E5DFD3] font-data"
                />
              </div>
              <div>
                <label className="block text-[#6B655E] mb-1">Min Orders</label>
                <input
                  type="number"
                  value={segMinOrders}
                  onChange={(e) => setSegMinOrders(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 border border-[#E5DFD3] font-data"
                />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 bg-[#141210] text-white uppercase tracking-wider cursor-pointer">
              Save Segment
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: LEADS PIPELINE */}
      {tab === 'leads' && (
        <div className="space-y-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!leadName.trim() || !leadEmail.trim()) return;
              await apiRequest('/api/admin/leads', {
                method: 'POST',
                authKind: 'admin',
                body: {
                  name: leadName.trim(),
                  email: leadEmail.trim(),
                  phone: leadPhone.trim(),
                  source: leadSource,
                  status: 'New',
                  assignedTo: 'Salon Concierge',
                  message: leadMessage.trim() || 'Manual CRM lead entry',
                  notes: [],
                  activities: [
                    {
                      id: `act-${Date.now()}`,
                      type: 'manual',
                      text: 'Lead logged in CRM panel',
                      createdAt: new Date().toISOString(),
                      actor: 'Admin',
                    },
                  ],
                },
              });
              setLeadName('');
              setLeadEmail('');
              setLeadPhone('');
              setLeadMessage('');
              await onRefresh();
              onToast('Lead added to pipeline.');
            }}
            className="bg-white border border-[#E5DFD3] p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end text-xs"
          >
            <input
              type="text"
              required
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
              placeholder="Client Name"
              className="sm:col-span-2 px-3 py-2 border border-[#E5DFD3]"
            />
            <input
              type="email"
              required
              value={leadEmail}
              onChange={(e) => setLeadEmail(e.target.value)}
              placeholder="Email"
              className="sm:col-span-2 px-3 py-2 border border-[#E5DFD3]"
            />
            <input
              type="text"
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              placeholder="Phone / WhatsApp"
              className="sm:col-span-2 px-3 py-2 border border-[#E5DFD3]"
            />
            <select
              value={leadSource}
              onChange={(e) => setLeadSource(e.target.value as LeadSource)}
              className="sm:col-span-2 px-2.5 py-2 border border-[#E5DFD3]"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="instagram">Instagram</option>
              <option value="contact_form">Contact Form</option>
              <option value="manual">Manual</option>
              <option value="newsletter">Newsletter</option>
            </select>
            <input
              type="text"
              value={leadMessage}
              onChange={(e) => setLeadMessage(e.target.value)}
              placeholder="Inquiry note"
              className="sm:col-span-2 px-3 py-2 border border-[#E5DFD3]"
            />
            <button type="submit" className="sm:col-span-2 py-2 bg-[#141210] text-white uppercase tracking-wider inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Lead
            </button>
          </form>

          <div className="bg-white border border-[#E5DFD3] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FBF9F5] border-b border-[#E5DFD3] uppercase text-[10px] tracking-wider text-[#6B655E]">
                <tr>
                  <th className="p-3.5">Lead</th>
                  <th className="p-3.5">Source</th>
                  <th className="p-3.5">Inquiry</th>
                  <th className="p-3.5">Assigned Staff</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD3]">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-[#FBF9F5]">
                    <td className="p-3.5">
                      <div className="font-medium text-sm">{lead.name}</div>
                      <div className="text-[11px] text-[#6B655E]">{lead.email} · {lead.phone}</div>
                    </td>
                    <td className="p-3.5 capitalize">{lead.source.replace('_', ' ')}</td>
                    <td className="p-3.5 max-w-xs truncate text-[#57534E]">{lead.message}</td>
                    <td className="p-3.5">
                      <input
                        type="text"
                        value={lead.assignedTo}
                        onBlur={(e) => updateLead({ ...lead, assignedTo: e.target.value })}
                        onChange={() => {}}
                        defaultValue={lead.assignedTo}
                        className="px-2 py-1 border border-[#E5DFD3] w-32"
                      />
                    </td>
                    <td className="p-3.5">
                      <select
                        value={lead.status}
                        onChange={(e) => updateLead({ ...lead, status: e.target.value as LeadStatus })}
                        className="px-2 py-1 border border-[#E5DFD3]"
                      >
                        {LEAD_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/admin/leads/${lead.id}`, { method: 'DELETE', authKind: 'admin' });
                          await onRefresh();
                        }}
                        className="text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: WHATSAPP & EMAIL AUTOMATION TEMPLATES */}
      {tab === 'automations' && (
        <div className="space-y-4">
          <div className="p-4 bg-[#FBF9F5] border border-[#E5DFD3] text-xs text-[#57534E] flex flex-wrap justify-between gap-2">
            <span>
              WhatsApp Business API:{' '}
              <strong>{storeSettings.crmIntegrations.whatsappConfigured ? 'Connected' : 'Template Ready (Add WHATSAPP_API_TOKEN in Secrets for live dispatch)'}</strong>
            </span>
            <span>
              SMTP Email:{' '}
              <strong>{storeSettings.crmIntegrations.emailConfigured ? 'Connected' : 'Template Ready (Add SMTP_URL in Secrets for live dispatch)'}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {automationTemplates.map((tpl) => (
              <div key={tpl.id} className="bg-white border border-[#E5DFD3] p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[#A68A5B]">
                      {tpl.channel} · Trigger: {tpl.trigger.replace('_', ' ')}
                    </div>
                    <div className="font-display text-xl mt-0.5">{tpl.name}</div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tpl.active}
                      onChange={async (e) => {
                        await apiRequest('/api/admin/automation-templates', {
                          method: 'POST',
                          authKind: 'admin',
                          body: { ...tpl, active: e.target.checked },
                        });
                        await onRefresh();
                      }}
                    />
                    Active
                  </label>
                </div>
                {tpl.subject && <div className="text-[#57534E]">Subject: {tpl.subject}</div>}
                <p className="p-3 bg-[#FBF9F5] border border-[#E5DFD3] text-[#57534E] leading-relaxed">
                  {tpl.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOMER CRM DETAIL DRAWER */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" onClick={() => setSelectedCustomer(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white overflow-y-auto p-6 space-y-5 text-xs"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E5DFD3]">
              <div>
                <h3 className="font-display text-2xl">{selectedCustomer.name}</h3>
                <div className="text-[#6B655E]">{selectedCustomer.email} · {selectedCustomer.phone}</div>
              </div>
              <button type="button" onClick={() => setSelectedCustomer(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 bg-[#FBF9F5] border border-[#E5DFD3]">
                <div className="text-[10px] uppercase text-[#6B655E]">Total Spend</div>
                <div className="font-data text-base font-medium mt-1">
                  {formatMoney(selectedCustomer.totalSpend, storeSettings.currencySymbol)}
                </div>
              </div>
              <div className="p-3 bg-[#FBF9F5] border border-[#E5DFD3]">
                <div className="text-[10px] uppercase text-[#6B655E]">Orders</div>
                <div className="font-data text-base font-medium mt-1">{selectedCustomer.orderCount}</div>
              </div>
              <div className="p-3 bg-[#FBF9F5] border border-[#E5DFD3]">
                <div className="text-[10px] uppercase text-[#6B655E]">Loyalty Pts</div>
                <div className="font-data text-base font-medium mt-1">{selectedCustomer.loyaltyPoints}</div>
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <div className="uppercase tracking-wider text-[#6B655E]">Client Tags</div>
              <div className="flex flex-wrap gap-1.5">
                {selectedCustomer.tags.map((t) => (
                  <span key={t} className="px-2 py-1 border border-[#E5DFD3] bg-[#FBF9F5] inline-flex items-center gap-1">
                    {t}
                    <button
                      type="button"
                      onClick={() =>
                        saveCustomerUpdate({
                          ...selectedCustomer,
                          tags: selectedCustomer.tags.filter((x) => x !== t),
                        })
                      }
                      className="cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTagText}
                  onChange={(e) => setNewTagText(e.target.value)}
                  placeholder="Add client tag (e.g. Couture VIP)"
                  className="flex-1 px-2.5 py-1.5 border border-[#E5DFD3]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTagText.trim()) return;
                    saveCustomerUpdate({
                      ...selectedCustomer,
                      tags: Array.from(new Set([...selectedCustomer.tags, newTagText.trim()])),
                    });
                    setNewTagText('');
                  }}
                  className="px-3 py-1.5 bg-[#141210] text-white cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <div className="uppercase tracking-wider text-[#6B655E]">Clienteling Notes</div>
              {selectedCustomer.notes.map((n) => (
                <div key={n.id} className="p-3 bg-[#FBF9F5] border border-[#E5DFD3]">
                  <div>{n.text}</div>
                  <div className="text-[10px] text-[#8A8278] mt-1">
                    {n.author} · {new Date(n.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Log fitting preference or styling note..."
                  className="flex-1 px-2.5 py-1.5 border border-[#E5DFD3]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newNoteText.trim()) return;
                    saveCustomerUpdate({
                      ...selectedCustomer,
                      notes: [
                        ...selectedCustomer.notes,
                        {
                          id: `note-${Date.now()}`,
                          text: newNoteText.trim(),
                          createdAt: new Date().toISOString(),
                          author: 'Admin',
                        },
                      ],
                    });
                    setNewNoteText('');
                  }}
                  className="px-3 py-1.5 bg-[#141210] text-white cursor-pointer"
                >
                  Log Note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
