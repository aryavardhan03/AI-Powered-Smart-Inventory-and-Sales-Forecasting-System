import React, { useEffect, useState } from 'react';
import {
  Search,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  X,
  Activity,
} from 'lucide-react';
import api from '../services/api';
import { formatINR } from '../services/formatters';
import { useDataset } from '../context/DatasetContext';

function FlagBadge({ sale, onClick }) {
  const level = sale.risk_level || (sale.is_anomaly ? 'Abnormal' : 'Normal');
  const styles =
    level === 'Risky'
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25'
      : level === 'Abnormal'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/20';

  const Icon =
    level === 'Risky' ? ShieldAlert : level === 'Abnormal' ? AlertTriangle : ShieldCheck;

  return (
    <button
      type="button"
      onClick={() => onClick(sale)}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition cursor-pointer ${styles}`}
      title="Click to inspect risk analysis"
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{level}</span>
      {typeof sale.risk_score === 'number' && sale.risk_score > 0 && (
        <span className="opacity-75 font-mono text-[10px]">({sale.risk_score})</span>
      )}
    </button>
  );
}

export default function SalesHistoryPage() {
  const { activeDatasetId } = useDataset();
  const [sales, setSales] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [filterFlag, setFilterFlag] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedSale, setSelectedSale] = useState(null);

  const loadSales = async () => {
    setLoading(true);
    try {
      const params = { limit: 100 };
      if (search.trim()) params.search = search.trim();
      const { data } = await api.get('/api/records/sales', { params });
      setSales(data.items || []);
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSales();
  }, [activeDatasetId]);

  useEffect(() => {
    const t = window.setTimeout(loadSales, 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const filtered = sales.filter((s) => {
    if (filterFlag === 'all') return true;
    const lvl = (s.risk_level || (s.is_anomaly ? 'Abnormal' : 'Normal')).toLowerCase();
    if (filterFlag === 'flagged') return lvl !== 'normal';
    return lvl === filterFlag;
  });

  return (
    <div className="space-y-5">
      {/* Search & Flag Filter Bar */}
      <div className="rounded-3xl border border-white/10 bg-[#1b1d20] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6e7681]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice ID, customer, or SKU..."
            className="w-full rounded-full border border-white/12 bg-[#141517] pl-10 pr-4 py-2 text-xs text-[#f1f3f5] placeholder-[#6e7681] focus:border-[#34d399] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterFlag}
            onChange={(e) => setFilterFlag(e.target.value)}
            className="rounded-full border border-white/12 bg-[#141517] px-3.5 py-2 text-xs font-medium text-[#d0d5da] focus:border-[#34d399] focus:outline-none"
          >
            <option value="all">All Flags</option>
            <option value="flagged">Flagged Only (Abnormal / Risky)</option>
            <option value="risky">Risky Only</option>
            <option value="abnormal">Abnormal Only</option>
            <option value="normal">Normal Only</option>
          </select>
          <span className="text-xs text-[#7c848d] px-2">
            Showing {filtered.length} of {total.toLocaleString('en-IN')} records
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-3xl border border-white/10 bg-[#1b1d20] overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#7c848d] uppercase tracking-wider">
                <th className="px-4 py-3 font-semibold">Invoice</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold text-right">Qty</th>
                <th className="px-4 py-3 font-semibold text-right">Disc %</th>
                <th className="px-4 py-3 font-semibold text-right">Revenue</th>
                <th className="px-4 py-3 font-semibold text-right">Profit</th>
                <th className="px-4 py-3 font-semibold text-center">Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6 text-[#d0d5da]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-[#7c848d]">
                    Loading sales ledger &amp; running risk analysis...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-[#7c848d]">
                    No matching sales records found.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.transaction_id} className="hover:bg-white/[0.03] transition">
                    <td className="px-4 py-3 font-mono font-semibold text-[#f1f3f5] whitespace-nowrap">
                      {s.transaction_id}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#9ba1a6]">{s.sale_date}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#f1f3f5]">{s.product_name}</div>
                      <div className="text-[11px] text-[#7c848d]">{s.sku} • {s.category}</div>
                    </td>
                    <td className="px-4 py-3 text-[#b6bcc2]">{s.customer_name}</td>
                    <td className="px-4 py-3 text-right font-semibold text-[#f1f3f5]">{s.quantity}</td>
                    <td className="px-4 py-3 text-right text-[#9ba1a6]">
                      {Number(s.discount_pct || 0).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#f1f3f5] whitespace-nowrap">
                      {formatINR(s.revenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#34d399] whitespace-nowrap">
                      {formatINR(s.profit)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <FlagBadge sale={s} onClick={setSelectedSale} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Risk Detail Modal */}
      {selectedSale && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[3px] p-4"
          onClick={() => setSelectedSale(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-white/12 bg-[#1b1d20] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#34d399]">
                  <Activity className="h-3.5 w-3.5" />
                  Transaction Risk Analysis
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#f1f3f5]">
                  {selectedSale.transaction_id}
                </h2>
                <p className="text-xs text-[#8b929a]">
                  {selectedSale.product_name} ({selectedSale.sku}) • {selectedSale.customer_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                className="rounded-full p-1.5 text-[#8b929a] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Score Bar */}
            <div className="rounded-2xl border border-white/10 bg-[#141517] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#d0d5da]">
                  Risk Level:{' '}
                  <span
                    className={
                      selectedSale.risk_level === 'Risky'
                        ? 'text-rose-400'
                        : selectedSale.risk_level === 'Abnormal'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }
                  >
                    {selectedSale.risk_level || 'Normal'}
                  </span>
                </span>
                <span className="font-mono font-bold text-[#f1f3f5]">
                  {selectedSale.risk_score ?? 0} / 100
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    selectedSale.risk_level === 'Risky'
                      ? 'bg-rose-500'
                      : selectedSale.risk_level === 'Abnormal'
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.max(4, selectedSale.risk_score ?? 0)}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-[11px]">
                <div className="rounded-xl bg-[#1b1d20] px-3 py-2">
                  <div className="text-[#7c848d]">Discount</div>
                  <div className="font-bold text-[#f1f3f5]">
                    {Number(selectedSale.discount_pct || 0).toFixed(1)}%
                  </div>
                </div>
                <div className="rounded-xl bg-[#1b1d20] px-3 py-2">
                  <div className="text-[#7c848d]">Gross Margin</div>
                  <div className="font-bold text-[#f1f3f5]">
                    {selectedSale.margin_pct ?? 0}%
                  </div>
                </div>
                <div className="rounded-xl bg-[#1b1d20] px-3 py-2">
                  <div className="text-[#7c848d]">Qty Z-Score</div>
                  <div className="font-bold text-[#f1f3f5]">
                    {selectedSale.z_score ?? 0}σ
                  </div>
                </div>
              </div>
            </div>

            {/* Triggered Rules */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6]">
                Triggered Checks
              </h3>
              {(selectedSale.risk_reasons || []).map((r, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-white/10 bg-[#141517]/80 px-4 py-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#f1f3f5]">{r.rule}</span>
                    {r.points > 0 && (
                      <span
                        className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          r.severity === 'high'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        +{r.points} pts
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[#9ba1a6] leading-relaxed">{r.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}