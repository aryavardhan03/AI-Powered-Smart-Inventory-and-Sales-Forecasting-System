import React, { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { formatINR } from '../services/formatters';

export default function SalesHistoryPage() {
  const [sales, setSales] = useState([]);
  const [categories, setCategories] = useState(['All']);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/records/products').then((res) => {
      setCategories(['All', ...(res.data.categories || [])]);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .get('/api/records/sales', {
        params: {
          search,
          category: category === 'All' ? '' : category,
          page,
          page_size: 15,
        },
      })
      .then((res) => {
        setSales(res.data.items);
        setMeta({ total: res.data.total, total_pages: res.data.total_pages });
      })
      .finally(() => setLoading(false));
  }, [search, category, page]);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl p-4 border border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search invoice ID, customer, or SKU..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#109878]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setPage(1);
              setCategory(e.target.value);
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="text-xs font-semibold text-slate-500">
          Showing {sales.length} of {meta.total.toLocaleString('en-IN')} records
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/70 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200/70 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Invoice</th>
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 font-semibold">Product</th>
                <th className="px-5 py-3.5 font-semibold">Customer</th>
                <th className="px-5 py-3.5 font-semibold text-right">Qty</th>
                <th className="px-5 py-3.5 font-semibold text-right">Revenue</th>
                <th className="px-5 py-3.5 font-semibold text-right">Profit</th>
                <th className="px-5 py-3.5 font-semibold">Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                    Loading transactions...
                  </td>
                </tr>
              ) : (
                sales.map((s) => (
                  <tr key={s.transaction_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-bold text-slate-800">{s.transaction_id}</td>
                    <td className="px-5 py-3 text-slate-600">{s.sale_date}</td>
                    <td className="px-5 py-3">
                      <div className="font-semibold text-slate-900">{s.product_name}</div>
                      <div className="text-xs text-slate-400">{s.sku} • {s.category}</div>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{s.customer_name}</td>
                    <td className="px-5 py-3 text-right font-semibold text-slate-800">{s.quantity}</td>
                    <td className="px-5 py-3 text-right font-bold text-slate-900">{formatINR(s.revenue)}</td>
                    <td className="px-5 py-3 text-right font-semibold text-[#109878]">{formatINR(s.profit)}</td>
                    <td className="px-5 py-3">
                      {s.is_anomaly ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Spike
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Normal</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">
            Page {page} of {meta.total_pages}
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              disabled={page >= meta.total_pages}
              onClick={() => setPage((p) => Math.min(meta.total_pages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-700 disabled:opacity-40 flex items-center gap-1"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}