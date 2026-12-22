import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, PackagePlus } from 'lucide-react';
import api from '../services/api';
import { formatINR } from '../services/formatters';

export default function StockAlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  const loadAlerts = () => {
    setLoading(true);
    api
      .get('/api/records/inventory/alerts')
      .then((res) => setAlerts(res.data.alerts || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAlerts();
  }, []);

  const handleQuickRestock = async (item) => {
    setToast('');
    await api.post('/api/records/inventory/adjust', {
      sku: item.sku,
      movement_type: 'IN',
      quantity: item.recommended_reorder,
      reason: `Automated reorder replenishment (+${item.recommended_reorder} units)`,
    });
    setToast(`Restocked ${item.product_name} (+${item.recommended_reorder} units).`);
    loadAlerts();
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {toast}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl p-8 text-center text-slate-400">Checking inventory thresholds...</div>
      ) : alerts.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-slate-200/70 text-center">
          <CheckCircle2 className="w-12 h-12 text-[#109878] mx-auto mb-3" />
          <h3 className="text-lg font-bold text-slate-900">All Stock Levels Healthy</h3>
          <p className="text-sm text-slate-500 mt-1">
            Every SKU is currently above its minimum safety threshold.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {alerts.map((item) => (
            <div
              key={item.sku}
              className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">{item.sku} • {item.category}</span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    <AlertTriangle className="w-3 h-3" /> {item.severity}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-2">{item.product_name}</h3>
                <div className="text-xs text-slate-400 mt-0.5">Supplier: {item.supplier}</div>

                <div className="mt-4 grid grid-cols-3 gap-2 p-3 rounded-xl bg-slate-50 text-center">
                  <div>
                    <div className="text-[11px] text-slate-400">On Hand</div>
                    <div className="text-base font-extrabold text-rose-600">{item.stock_quantity}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Min Level</div>
                    <div className="text-base font-bold text-slate-800">{item.min_stock_level}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Reorder</div>
                    <div className="text-base font-extrabold text-[#109878]">+{item.recommended_reorder}</div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <div className="text-xs text-slate-500">
                  Est. PO Cost: <strong className="text-slate-800">{formatINR(item.recommended_reorder * item.purchase_price)}</strong>
                </div>
                <button
                  onClick={() => handleQuickRestock(item)}
                  className="px-3.5 py-2 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Restock Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}