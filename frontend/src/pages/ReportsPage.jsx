import React, { useEffect, useState } from 'react';
import { FileBarChart, Download, Sparkles, CheckCircle } from 'lucide-react';
import api from '../services/api';
import { formatINRCompact } from '../services/formatters';

const REPORT_TYPES = [
  { id: 'inventory_health', label: 'Inventory Valuation & Health Report' },
  { id: 'monthly_sales', label: 'Monthly Sales & Revenue Report' },
  { id: 'low_stock', label: 'Low-Stock & Reorder Action Report' },
  { id: 'product_performance', label: 'Product Profitability Report' },
  { id: 'business_recommendations', label: 'AI Strategic Business Recommendations' },
];

export default function ReportsPage() {
  const [reportType, setReportType] = useState('inventory_health');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const generateReport = async (type = reportType) => {
    setLoading(true);
    try {
      const { data } = await api.post('/api/ai/report', { report_type: type });
      setReport(data);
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

  return (
    <div className="space-y-6">
      {/* Report Selector & CSV Export Bar */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/70 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={reportType}
            onChange={(e) => {
              setReportType(e.target.value);
              generateReport(e.target.value);
            }}
            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
          >
            {REPORT_TYPES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
          <button
            onClick={() => generateReport()}
            className="px-4 py-2.5 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white text-sm font-semibold flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" /> Regenerate AI Report
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => downloadCsv('inventory')}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#109878] font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#109878]" /> Inventory CSV
          </button>
          <button
            onClick={() => downloadCsv('low_stock')}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#109878] font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#109878]" /> Low-Stock CSV
          </button>
          <button
            onClick={() => downloadCsv('sales')}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:border-[#109878] font-semibold text-slate-700 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-[#109878]" /> Sales CSV
          </button>
        </div>
      </div>

      {loading || !report ? (
        <div className="bg-white rounded-2xl p-10 text-center text-slate-400">
          Compiling AI executive report from live records...
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-6 lg:p-8 border border-slate-200/70 shadow-2xs space-y-6">
          <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#109878] flex items-center gap-1.5">
                <FileBarChart className="w-4 h-4" /> AI-Generated Executive Report
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 mt-1">{report.title}</h2>
            </div>
            <div className="text-xs text-slate-400">Generated: {report.generated_at_utc}</div>
          </div>

          {/* Executive Summary */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 text-sm text-slate-800 leading-relaxed">
            {report.summary}
          </div>

          {/* Key Statistics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Total SKUs</div>
              <div className="text-lg font-extrabold text-slate-900">{report.statistics.total_products}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Stock Cost</div>
              <div className="text-lg font-extrabold text-slate-900">
                {formatINRCompact(report.statistics.inventory_value_cost)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Total Revenue</div>
              <div className="text-lg font-extrabold text-[#109878]">
                {formatINRCompact(report.statistics.total_revenue)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Total Profit</div>
              <div className="text-lg font-extrabold text-[#109878]">
                {formatINRCompact(report.statistics.total_profit)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Gross Margin</div>
              <div className="text-lg font-extrabold text-slate-900">{report.statistics.gross_margin_pct}%</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200/70">
              <div className="text-[11px] text-slate-500">Low Stock</div>
              <div className="text-lg font-extrabold text-amber-600">{report.statistics.low_stock_count}</div>
            </div>
          </div>

          {/* Key Findings & AI Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-bold text-slate-900 mb-2.5">Key Findings & Trends</h3>
              <ul className="space-y-2 text-slate-700 text-xs">
                {[...report.key_findings, ...report.trends].map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle className="w-4 h-4 text-[#109878] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-bold text-slate-900 mb-2.5">Recommended Business Actions</h3>
              <ul className="space-y-2 text-slate-700 text-xs">
                {report.recommendations.map((rec, idx) => (
                  <li key={idx} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Structured Data Breakdown */}
          {report.table_data?.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    {Object.keys(report.table_data[0]).map((col) => (
                      <th key={col} className="px-4 py-3 font-semibold">{col.replace(/_/g, ' ')}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.table_data.map((row, idx) => (
                    <tr key={idx}>
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="px-4 py-2.5 text-slate-800">
                          {typeof val === 'number' ? val.toLocaleString('en-IN') : String(val)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
            {report.responsible_ai_notice}
          </div>
        </div>
      )}
    </div>
  );
}