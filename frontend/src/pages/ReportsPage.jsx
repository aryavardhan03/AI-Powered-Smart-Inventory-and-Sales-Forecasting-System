import React, { useEffect, useState } from 'react';
import {
  FileBarChart,
  Download,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  Lightbulb,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import { formatINR, formatINRCompact } from '../services/formatters';

const REPORT_TYPES = [
  { id: 'inventory_health', label: 'Inventory Valuation & Health' },
  { id: 'monthly_sales', label: 'Monthly Sales & Revenue' },
  { id: 'low_stock', label: 'Low-Stock & Reorder Action' },
  { id: 'product_performance', label: 'Product Profitability' },
  { id: 'business_recommendations', label: 'Strategic Recommendations' },
];

export default function ReportsPage() {
  const [reportType, setReportType] = useState('inventory_health');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const generateReport = async (type = reportType) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/api/ai/report', { report_type: type });
      setReport(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to generate AI report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    generateReport('inventory_health');
  }, []);

  const downloadCsv = async (exportType) => {
    const res = await api.get(`/api/reports/export/${exportType}`, { responseType: 'blob' });
    const url = URL.createObjectURL(new Blob([res.data]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportType}_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = report?.table_data?.length ? Object.keys(report.table_data[0]) : [];

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <div className="rounded-3xl border border-white/10 bg-[#1b1d20] p-5 shadow-[0_10px_30px_rgba(0,0,0,0.28)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={reportType}
            onChange={(e) => {
              setReportType(e.target.value);
              generateReport(e.target.value);
            }}
            className="rounded-full border border-white/12 bg-[#141517] px-4 py-2 text-xs font-semibold text-[#f1f3f5] focus:border-[#34d399] focus:outline-none"
          >
            {REPORT_TYPES.map((r) => (
              <option key={r.id} value={r.id} className="bg-[#141517] text-[#f1f3f5]">
                {r.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => generateReport()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-[#34d399] px-4 py-2 text-xs font-bold text-[#0b0f0d] hover:bg-[#2ec48d] disabled:opacity-50 transition"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {loading ? 'Generating...' : 'Regenerate AI Report'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'inventory', label: 'Inventory CSV' },
            { id: 'low_stock', label: 'Low-Stock CSV' },
            { id: 'sales', label: 'Sales CSV' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => downloadCsv(btn.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#141517] px-3.5 py-2 text-xs font-medium text-[#d0d5da] hover:border-[#34d399]/50 hover:text-white transition"
            >
              <Download className="h-3.5 w-3.5 text-[#34d399]" />
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
          {error}
        </div>
      )}

      {loading || !report ? (
        <div className="rounded-3xl border border-white/10 bg-[#1b1d20] p-12 text-center text-xs text-[#8b929a]">
          Compiling live executive report from active dataset...
        </div>
      ) : (
        <div className="rounded-3xl border border-white/10 bg-[#1b1d20] p-6 lg:p-8 shadow-[0_10px_30px_rgba(0,0,0,0.28)] space-y-6">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#34d399]">
                <FileBarChart className="h-3.5 w-3.5" />
                AI-Generated Executive Report
              </div>
              <h1 className="mt-1.5 text-xl font-bold tracking-tight text-[#f1f3f5]">
                {report.title}
              </h1>
            </div>
            <span className="rounded-full border border-white/10 bg-[#141517] px-3 py-1 text-[11px] font-mono text-[#8b929a]">
              {new Date(report.generated_at_utc).toLocaleString()}
            </span>
          </div>

          {/* Executive Summary */}
          <div className="rounded-2xl border border-white/10 bg-[#141517]/80 px-5 py-4 text-sm leading-relaxed text-[#d0d5da]">
            {report.summary}
          </div>

          {/* 6 KPI Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total SKUs', value: report.statistics.total_products, color: 'text-[#f1f3f5]' },
              { label: 'Stock Cost', value: formatINRCompact(report.statistics.inventory_value_cost), color: 'text-[#f1f3f5]' },
              { label: 'Total Revenue', value: formatINRCompact(report.statistics.total_revenue), color: 'text-[#34d399]' },
              { label: 'Total Profit', value: formatINRCompact(report.statistics.total_profit), color: 'text-[#34d399]' },
              { label: 'Gross Margin', value: `${report.statistics.gross_margin_pct}%`, color: 'text-sky-400' },
              { label: 'Low Stock', value: report.statistics.low_stock_count, color: report.statistics.low_stock_count > 0 ? 'text-amber-400' : 'text-[#34d399]' },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-white/8 bg-[#141517] p-4">
                <div className="text-[11px] text-[#7c848d]">{k.label}</div>
                <div className={`mt-1 text-xl font-bold tracking-tight ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Findings, Trends & Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-white/10 bg-[#141517]/60 p-5 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6] mb-2.5 flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#34d399]" /> Key Findings
                </h3>
                <ul className="space-y-2 text-xs text-[#d0d5da]">
                  {(report.key_findings || []).map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#34d399] shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="pt-3 border-t border-white/8">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6] mb-2.5 flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-sky-400" /> Active Trends
                </h3>
                <ul className="space-y-2 text-xs text-[#d0d5da]">
                  {(report.trends || []).map((t, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#141517]/60 p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9ba1a6] mb-3 flex items-center gap-1.5">
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" /> Recommended Business Actions
              </h3>
              <div className="space-y-2.5">
                {(report.recommendations || []).map((rec, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-white/8 bg-[#1b1d20] px-4 py-3 text-xs leading-relaxed text-[#d0d5da]"
                  >
                    {rec}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Detailed Data Table */}
          {report.table_data?.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#141517]/60 overflow-hidden">
              <div className="px-5 py-3 border-b border-white/10 text-xs font-semibold uppercase tracking-wider text-[#9ba1a6]">
                Supporting Data Table ({report.table_data.length} rows)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#7c848d] uppercase">
                      {columns.map((col) => (
                        <th key={col} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                          {col.replace(/_/g, ' ')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6 text-[#d0d5da]">
                    {report.table_data.map((row, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.03]">
                        {columns.map((col) => {
                          const val = row[col];
                          const isMoney = col.includes('revenue') || col.includes('profit') || col.includes('price');
                          return (
                            <td key={col} className="px-4 py-2.5 whitespace-nowrap">
                              {isMoney && typeof val === 'number' ? formatINR(val) : String(val)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Responsible AI Footer */}
          <div className="flex items-start gap-2 rounded-2xl border border-white/8 bg-[#141517]/50 px-4 py-3 text-[11px] text-[#7c848d]">
            <ShieldCheck className="h-4 w-4 text-[#34d399] shrink-0 mt-0.5" />
            <span>{report.responsible_ai_notice}</span>
          </div>
        </div>
      )}
    </div>
  );
}