import React, { useState } from 'react';
import { Download, Eye, Search, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatMoney } from '../../lib/themeUtils';
import type { Order, OrderStatus, StoreSettings } from '../../types/commerce';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
];

interface OrderManagerProps {
  orders: Order[];
  storeSettings: StoreSettings;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const OrderManager: React.FC<OrderManagerProps> = ({
  orders,
  storeSettings,
  onRefresh,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selected, setSelected] = useState<Order | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('Pending');
  const [nextPaymentStatus, setNextPaymentStatus] = useState<Order['paymentStatus']>('pending');
  const [timelineNote, setTimelineNote] = useState('');
  const [returnStatus, setReturnStatus] = useState<'none' | 'requested' | 'approved' | 'completed' | 'rejected'>('none');
  const [refundAmount, setRefundAmount] = useState<number>(0);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'All' && o.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.customerEmail.toLowerCase().includes(q)
    );
  });

  const openOrder = (ord: Order) => {
    setSelected(ord);
    setNextStatus(ord.status);
    setNextPaymentStatus(ord.paymentStatus);
    setTimelineNote('');
    setReturnStatus(ord.returnRequest?.status || 'none');
    setRefundAmount(ord.refundAmount || 0);
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const res = await apiRequest<{ order: Order }>(`/api/admin/orders/${selected.id}`, {
      method: 'PUT',
      authKind: 'admin',
      body: {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        timelineNote,
        refundAmount: refundAmount > 0 ? refundAmount : undefined,
        returnRequest:
          returnStatus !== 'none'
            ? {
                status: returnStatus,
                type: selected.returnRequest?.type || 'return',
                reason: selected.returnRequest?.reason || 'Managed by Admin',
                requestedAt: selected.returnRequest?.requestedAt || new Date().toISOString(),
              }
            : undefined,
      },
    });
    setSelected(res.order);
    setTimelineNote('');
    await onRefresh();
    onToast(`Order ${res.order.orderNumber} updated to ${res.order.status}.`);
  };

  const downloadInvoiceHtml = (ord: Order) => {
    const safeBrand = storeSettings.brandName.replace(/</g, '&lt;');
    const itemsRows = ord.items
      .map(
        (it) =>
          `<tr>
            <td style="padding:10px;border-bottom:1px solid #E5DFD3;">${it.title} (${it.color} / ${it.size})</td>
            <td style="padding:10px;border-bottom:1px solid #E5DFD3;">${it.sku}</td>
            <td style="padding:10px;border-bottom:1px solid #E5DFD3;text-align:right;">${it.quantity}</td>
            <td style="padding:10px;border-bottom:1px solid #E5DFD3;text-align:right;">${formatMoney(it.unitPrice * it.quantity, storeSettings.currencySymbol)}</td>
          </tr>`
      )
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${ord.invoiceNumber}</title></head>
      <body style="font-family:Georgia,serif;color:#1C1917;max-width:760px;margin:40px auto;padding:24px;">
        <div style="display:flex;justify-content:space-between;border-bottom:2px solid #141210;padding-bottom:16px;">
          <div><h1 style="margin:0;letter-spacing:0.12em;text-transform:uppercase;">${safeBrand}</h1><p style="margin:4px 0;font-size:12px;color:#6B655E;">${storeSettings.contactEmail} · ${storeSettings.contactPhone}</p></div>
          <div style="text-align:right;font-family:monospace;font-size:13px;"><strong>INVOICE ${ord.invoiceNumber}</strong><br/>Order: ${ord.orderNumber}<br/>Date: ${new Date(ord.createdAt).toLocaleDateString()}</div>
        </div>
        <div style="margin:24px 0;font-size:13px;">
          <strong>Billed & Shipped To:</strong><br/>
          ${ord.customerName} (${ord.customerEmail})<br/>
          ${ord.shippingAddress.line1}, ${ord.shippingAddress.city}, ${ord.shippingAddress.postalCode}, ${ord.shippingAddress.country}
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead><tr style="background:#F3EFE7;"><th style="padding:10px;text-align:left;">Item</th><th style="padding:10px;text-align:left;">SKU</th><th style="padding:10px;text-align:right;">Qty</th><th style="padding:10px;text-align:right;">Amount</th></tr></thead>
          <tbody>${itemsRows}</tbody>
        </table>
        <div style="margin-top:20px;text-align:right;font-size:14px;">
          <div>Subtotal: ${formatMoney(ord.subtotal, storeSettings.currencySymbol)}</div>
          <div>Discount: -${formatMoney(ord.discount, storeSettings.currencySymbol)}</div>
          <div>Shipping: ${formatMoney(ord.shippingFee, storeSettings.currencySymbol)}</div>
          <div style="font-size:18px;margin-top:8px;"><strong>Total: ${formatMoney(ord.total, storeSettings.currencySymbol)}</strong></div>
          <div style="font-size:12px;color:#6B655E;margin-top:4px;">Payment: ${ord.paymentMethod} (${ord.paymentStatus})</div>
        </div>
      </body></html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ord.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E5DFD3] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8278]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, email..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-[#E5DFD3] outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['All', ...ORDER_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 text-[11px] border cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#141210] text-white border-[#141210]'
                  : 'border-[#E5DFD3] text-[#57534E] hover:bg-[#F3EFE7]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#E5DFD3] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FBF9F5] border-b border-[#E5DFD3] uppercase text-[10px] tracking-wider text-[#6B655E]">
            <tr>
              <th className="p-3.5">Order / Invoice</th>
              <th className="p-3.5">Client</th>
              <th className="p-3.5">Items</th>
              <th className="p-3.5">Payment</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Total</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5DFD3]">
            {filtered.map((ord) => (
              <tr key={ord.id} className="hover:bg-[#FBF9F5]">
                <td className="p-3.5 font-data">
                  <div className="font-medium">{ord.orderNumber}</div>
                  <div className="text-[10px] text-[#6B655E]">{ord.invoiceNumber}</div>
                </td>
                <td className="p-3.5">
                  <div className="font-medium">{ord.customerName}</div>
                  <div className="text-[11px] text-[#6B655E]">{ord.customerEmail}</div>
                </td>
                <td className="p-3.5 font-data">{ord.items.length} pcs</td>
                <td className="p-3.5">
                  <div>{ord.paymentMethod}</div>
                  <div className="text-[11px] text-[#6B655E] capitalize">{ord.paymentStatus}</div>
                </td>
                <td className="p-3.5 font-medium">{ord.status}</td>
                <td className="p-3.5 text-right font-data font-medium">
                  {formatMoney(ord.total, storeSettings.currencySymbol)}
                </td>
                <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => openOrder(ord)}
                    className="px-2.5 py-1 border border-[#141210] hover:bg-[#141210] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" /> Manage
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadInvoiceHtml(ord)}
                    title="Download Invoice"
                    className="p-1.5 border border-[#E5DFD3] hover:bg-[#F3EFE7] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 inline" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ORDER DETAIL DRAWER */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" onClick={() => setSelected(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl h-full bg-white overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#E5DFD3]">
              <div>
                <div className="font-data text-sm font-medium">{selected.orderNumber}</div>
                <div className="text-xs text-[#6B655E]">{selected.customerName} · {selected.customerEmail}</div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadInvoiceHtml(selected)}
                  className="px-3 py-1.5 text-xs border border-[#E5DFD3] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Invoice
                </button>
                <button type="button" onClick={() => setSelected(null)} className="cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-4 bg-[#FBF9F5] border border-[#E5DFD3] text-xs space-y-1">
              <div className="font-medium">Shipping Address</div>
              <div className="text-[#6B655E]">
                {selected.shippingAddress.line1}, {selected.shippingAddress.city}, {selected.shippingAddress.state}{' '}
                {selected.shippingAddress.postalCode}, {selected.shippingAddress.country}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="uppercase tracking-wider text-[#6B655E]">Items</div>
              {selected.items.map((it, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-[#E5DFD3]">
                  <div>
                    <div className="font-medium">{it.title}</div>
                    <div className="text-[#6B655E]">
                      {it.color} · {it.size} · SKU {it.sku} · Qty {it.quantity}
                    </div>
                  </div>
                  <div className="font-data">
                    {formatMoney(it.unitPrice * it.quantity, storeSettings.currencySymbol)}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleUpdateOrder} className="p-4 border border-[#E5DFD3] space-y-3 text-xs">
              <div className="font-medium uppercase tracking-wider">Update Status, Payment & Returns</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#6B655E] mb-1">Fulfillment Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                    className="w-full px-2.5 py-2 border border-[#E5DFD3]"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[#6B655E] mb-1">Payment Status</label>
                  <select
                    value={nextPaymentStatus}
                    onChange={(e) => setNextPaymentStatus(e.target.value as any)}
                    className="w-full px-2.5 py-2 border border-[#E5DFD3]"
                  >
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                    <option value="refunded">Refunded</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#6B655E] mb-1">Return / Exchange</label>
                  <select
                    value={returnStatus}
                    onChange={(e) => setReturnStatus(e.target.value as any)}
                    className="w-full px-2.5 py-2 border border-[#E5DFD3]"
                  >
                    <option value="none">None</option>
                    <option value="requested">Requested</option>
                    <option value="approved">Approved</option>
                    <option value="completed">Completed</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#6B655E] mb-1">Refund Amount</label>
                  <input
                    type="number"
                    min={0}
                    max={selected.total}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(Number(e.target.value))}
                    className="w-full px-2.5 py-2 border border-[#E5DFD3] font-data"
                  />
                </div>
              </div>
              <input
                type="text"
                value={timelineNote}
                onChange={(e) => setTimelineNote(e.target.value)}
                placeholder="Timeline note (e.g. DHL Express tracking #882311)"
                className="w-full px-3 py-2 border border-[#E5DFD3]"
              />
              <button type="submit" className="w-full py-2.5 bg-[#141210] text-white uppercase tracking-wider cursor-pointer">
                Save Order Update
              </button>
            </form>

            <div className="space-y-2 text-xs">
              <div className="uppercase tracking-wider text-[#6B655E]">Order Timeline</div>
              {selected.timeline.map((step, i) => (
                <div key={i} className="p-3 bg-[#FBF9F5] border border-[#E5DFD3]">
                  <div className="font-medium">{step.status} · {step.actor}</div>
                  <div className="text-[#6B655E] mt-0.5">{step.note}</div>
                  <div className="font-data text-[10px] text-[#8A8278] mt-0.5">
                    {new Date(step.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
