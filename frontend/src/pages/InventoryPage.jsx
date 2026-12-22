import React, { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, RefreshCw } from 'lucide-react';
import api from '../services/api';

export default function InventoryPage() {
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [sku, setSku] = useState('SKU-1003');
  const [movementType, setMovementType] = useState('IN');
  const [quantity, setQuantity] = useState(15);
  const [reason, setReason] = useState('Supplier restock shipment');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadAll = async () => {
    const [pRes, mRes] = await Promise.all([
      api.get('/api/records/products'),
      api.get('/api/records/inventory/movements', { params: { limit: 40 } }),
    ]);
    setProducts(pRes.data.items);
    setMovements(mRes.data);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAdjust = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      const { data } = await api.post('/api/records/inventory/adjust', {
        sku,
        movement_type: movementType,
        quantity: Number(quantity),
        reason,
      });
      setStatusMsg(
        `Updated ${data.product.product_name} (${data.product.sku}) — New stock: ${data.product.stock_quantity} units.`
      );
      loadAll();
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Stock update failed.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Stock Adjustment Form */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs h-fit">
        <h2 className="text-lg font-bold text-slate-900">Record Stock Movement</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Log inward purchase deliveries, shrinkage reductions, or audit adjustments
        </p>

        {statusMsg && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleAdjust} className="mt-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Select Product</label>
            <select
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} — {p.product_name} (Stock: {p.stock_quantity})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Movement Type</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'IN', label: 'Stock In (+)' },
                { id: 'OUT', label: 'Stock Out (-)' },
                { id: 'ADJUSTMENT', label: 'Set Exact' },
              ].map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => setMovementType(t.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                    movementType === t.id
                      ? 'bg-[#109878] text-white border-[#109878]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {movementType === 'ADJUSTMENT' ? 'New Exact Stock Quantity' : 'Quantity'}
            </label>
            <input
              type="number"
              min="1"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Reference / Reason</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white font-semibold transition"
          >
            Apply Stock Update
          </button>
        </form>
      </div>

      {/* Movement Audit Log */}
      <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-900">Stock Movement History</h2>
          <button
            onClick={loadAll}
            className="text-xs font-semibold text-slate-600 hover:text-[#109878] flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/70 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold text-right">Change</th>
                <th className="px-4 py-3 font-semibold text-right">New Stock</th>
                <th className="px-4 py-3 font-semibold">Reason / Operator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        m.movement_type === 'IN'
                          ? 'bg-emerald-50 text-emerald-700'
                          : m.movement_type === 'OUT'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {m.movement_type === 'IN' ? (
                        <ArrowDownLeft className="w-3 h-3" />
                      ) : (
                        <ArrowUpRight className="w-3 h-3" />
                      )}
                      {m.movement_type}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-800">{m.product_name}</div>
                    <div className="text-xs text-slate-400">{m.sku}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-800">
                    {m.quantity_change > 0 ? `+${m.quantity_change}` : m.quantity_change}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">{m.new_stock}</td>
                  <td className="px-4 py-3">
                    <div className="text-xs text-slate-700">{m.reason}</div>
                    <div className="text-[11px] text-slate-400">{m.performed_by}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}