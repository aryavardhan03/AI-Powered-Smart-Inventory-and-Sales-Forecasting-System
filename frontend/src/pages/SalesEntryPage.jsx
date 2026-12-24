import React, { useEffect, useState } from 'react';
import { Receipt, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { formatINR } from '../services/formatters';

export default function SalesEntryPage() {
  const [products, setProducts] = useState([]);
  const [sku, setSku] = useState('SKU-1006');
  const [customerName, setCustomerName] = useState('Apex Retail Solutions');
  const [quantity, setQuantity] = useState(3);
  const [discountPct, setDiscountPct] = useState(0);
  const [invoice, setInvoice] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadProducts = async () => {
    const { data } = await api.get('/api/records/products');
    setProducts(data.items);
    if (data.items?.length && !data.items.some((p) => p.sku === sku)) {
      setSku(data.items[0].sku);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const selected = products.find((p) => p.sku === sku);
  const unitPrice = selected ? selected.selling_price * (1 - Number(discountPct || 0) / 100) : 0;
  const estTotal = unitPrice * Number(quantity || 0);

  const handleCreateSale = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/api/records/sales', {
        sku,
        customer_name: customerName,
        quantity: Number(quantity),
        discount_pct: Number(discountPct),
      });
      setInvoice(data.invoice);
      loadProducts();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to record sale.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div id="record-sale" className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
        <h2 className="text-lg font-bold text-slate-900">New Sales Order & Invoice</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Automatically deducts warehouse inventory and updates revenue analytics
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={handleCreateSale} className="mt-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Product</label>
            <select
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} — {p.product_name} ({formatINR(p.selling_price)} • Stock: {p.stock_quantity})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Customer / Business Name</label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Quantity</label>
              <input
                type="number"
                min="1"
                max={selected?.stock_quantity || 999}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Discount (%)</label>
              <input
                type="number"
                min="0"
                max="90"
                step="0.5"
                value={discountPct}
                onChange={(e) => setDiscountPct(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">Estimated Invoice Total</div>
              <div className="text-xl font-extrabold text-slate-900">{formatINR(estTotal)}</div>
            </div>
            <div className="text-right text-xs text-slate-500">
              Available Stock: <span className="font-bold text-slate-800">{selected?.stock_quantity ?? 0}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white font-semibold transition disabled:opacity-60"
          >
            {submitting ? 'Generating Invoice...' : 'Record Sale & Generate Invoice'}
          </button>
        </form>
      </div>

      {/* Live Generated Invoice Receipt */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs flex flex-col justify-between">
        {invoice ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-6 h-6 text-[#109878]" />
                <div>
                  <div className="font-bold text-slate-900">Tax Invoice Generated</div>
                  <div className="text-xs text-slate-500">{invoice.transaction_id} • {invoice.sale_date}</div>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                PAID
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-semibold text-slate-900">{invoice.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Product</span>
                <span className="font-semibold text-slate-900">{invoice.product_name} ({invoice.sku})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Quantity Ã— Unit Price</span>
                <span className="font-semibold text-slate-900">
                  {invoice.quantity} Ã— {formatINR(invoice.unit_price)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Discount Applied</span>
                <span className="font-semibold text-slate-900">{invoice.discount_pct}%</span>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-100 text-base">
                <span className="font-bold text-slate-900">Grand Total</span>
                <span className="font-extrabold text-[#109878]">{formatINR(invoice.revenue)}</span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 text-xs text-slate-600">
              Remaining warehouse stock for <strong>{invoice.sku}</strong>: <strong>{invoice.remaining_stock} units</strong>.
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400">
            <Receipt className="w-10 h-10 mb-3 text-slate-300" />
            <div className="text-sm font-semibold text-slate-600">No invoice generated yet</div>
            <p className="text-xs max-w-xs mt-1">
              Submit a sales order on the left to generate an itemized receipt and deduct inventory in real time.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}