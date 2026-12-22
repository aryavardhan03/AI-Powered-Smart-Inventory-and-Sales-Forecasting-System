import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Server, Layers } from 'lucide-react';
import api from '../services/api';
import { formatINR, formatINRCompact } from '../services/formatters';

export default function AnalyticsPage() {
  const [dash, setDash] = useState(null);
  const [sparkReport, setSparkReport] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/api/analytics/dashboard'),
      api.get('/api/analytics/pyspark-report'),
    ]).then(([dRes, sRes]) => {
      setDash(dRes.data);
      setSparkReport(sRes.data);
    });
  }, []);

  if (!dash) {
    return <div className="bg-white rounded-2xl p-8 text-center text-slate-400">Loading analytics...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Category Revenue & Profit Bar Chart */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
        <h2 className="text-lg font-bold text-slate-900">Category Revenue vs. Net Profit Comparison</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Aggregated across all product categories in Indian Rupees (₹)
        </p>

        <div className="h-80 w-full mt-5">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dash.category_breakdown}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
              <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip formatter={(val) => formatINR(val)} />
              <Legend />
              <Bar dataKey="revenue" name="Total Revenue" fill="#109878" radius={[6, 6, 0, 0]} />
              <Bar dataKey="profit" name="Net Profit" fill="#111927" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Performing vs Slow-Moving SKUs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <h3 className="text-base font-bold text-slate-900 mb-3">Fast-Moving High-Revenue SKUs</h3>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-3.5 py-2.5">Product</th>
                <th className="px-3.5 py-2.5 text-right">Units</th>
                <th className="px-3.5 py-2.5 text-right">Revenue</th>
                <th className="px-3.5 py-2.5 text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dash.top_products.map((p) => (
                <tr key={p.sku}>
                  <td className="px-3.5 py-2.5 font-semibold text-slate-800">{p.product_name}</td>
                  <td className="px-3.5 py-2.5 text-right">{p.units_sold}</td>
                  <td className="px-3.5 py-2.5 text-right font-bold">{formatINRCompact(p.revenue)}</td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-[#109878]">
                    {formatINRCompact(p.profit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <h3 className="text-base font-bold text-slate-900 mb-3">Slow-Moving / Low-Turnover SKUs</h3>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-3.5 py-2.5">Product</th>
                <th className="px-3.5 py-2.5">Category</th>
                <th className="px-3.5 py-2.5 text-right">Units Sold</th>
                <th className="px-3.5 py-2.5 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dash.slow_moving_products.map((p) => (
                <tr key={p.sku}>
                  <td className="px-3.5 py-2.5 font-semibold text-slate-800">{p.product_name}</td>
                  <td className="px-3.5 py-2.5 text-slate-500">{p.category}</td>
                  <td className="px-3.5 py-2.5 text-right font-bold text-amber-600">{p.units_sold}</td>
                  <td className="px-3.5 py-2.5 text-right">{formatINRCompact(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PySpark Distributed Batch Analytics Summary */}
      {sparkReport && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Server className="w-4 h-4 text-[#109878]" />
                Data Engineering Batch Aggregation (PySpark / Pandas Window Engine)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Engine: <strong>{sparkReport.engine}</strong> • Records Processed:{' '}
                <strong>{sparkReport.records_processed}</strong> • Execution Time:{' '}
                <strong>{sparkReport.execution_time_ms} ms</strong>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#109878] text-xs font-bold">
              <Layers className="w-3.5 h-3.5" /> 7-Day Rolling Window
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5 text-right">Transactions</th>
                  <th className="px-4 py-2.5 text-right">Total Units</th>
                  <th className="px-4 py-2.5 text-right">Total Revenue</th>
                  <th className="px-4 py-2.5 text-right">Total Profit</th>
                  <th className="px-4 py-2.5 text-right">Avg 7-Order Rolling Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(sparkReport.category_analytics || []).map((row) => (
                  <tr key={row.category}>
                    <td className="px-4 py-2.5 font-bold text-slate-800">{row.category}</td>
                    <td className="px-4 py-2.5 text-right">{row.transactions}</td>
                    <td className="px-4 py-2.5 text-right">{row.total_units}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatINR(row.total_revenue)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-[#109878]">
                      {formatINR(row.total_profit)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">{row.avg_rolling_demand}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}