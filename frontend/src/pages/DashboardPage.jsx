import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  Activity,
  Clock,
  Sparkles,
  ArrowUpRight,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import api from '../services/api';
import { formatINR, formatINRCompact } from '../services/formatters';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/api/analytics/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.detail || 'Failed to load dashboard metrics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-32 bg-white rounded-2xl border border-slate-200/70" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
        {error}
      </div>
    );
  }

  const { kpis, monthly_trend, top_products, low_stock_products } = data;

  const kpiCards = [
    {
      label: 'Products',
      value: kpis.total_products.toLocaleString('en-IN'),
      sub: `${kpis.total_stock_units.toLocaleString('en-IN')} units in stock`,
      accent: 'text-[#109878]',
    },
    {
      label: 'Stock value',
      value: formatINRCompact(kpis.inventory_value),
      sub: `Retail ${formatINRCompact(kpis.retail_value)}`,
      accent: 'text-[#109878]',
    },
    {
      label: 'Total sales',
      value: formatINRCompact(kpis.total_revenue),
      sub: `Profit ${formatINRCompact(kpis.total_profit)}`,
      accent: 'text-[#109878]',
    },
    {
      label: 'Low stock',
      value: kpis.low_stock_count,
      sub: 'Reorder review',
      accent: kpis.low_stock_count > 0 ? 'text-amber-600 font-semibold' : 'text-[#109878]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards matching Project Hub layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs hover:shadow-sm transition"
          >
            <div className="text-sm font-medium text-slate-500">{card.label}</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
              {card.value}
            </div>
            <div className={`text-xs font-semibold mt-2 ${card.accent}`}>{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Main Chart + Quick Insights Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Sales and Demand Trend Line Chart */}
        <div className="xl:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Sales and demand trend</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Monthly revenue trajectory across {kpis.total_sales_count.toLocaleString('en-IN')} completed orders
              </p>
            </div>
            <Link
              to="/forecasting"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#109878] hover:underline"
            >
              Open ML Forecast <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly_trend} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                <XAxis
                  dataKey="month_label"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [formatINR(value), 'Revenue']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#109878"
                  strokeWidth={3}
                  dot={{ r: 4.5, fill: '#109878', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quick Insights Panel matching Project Hub Reference */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-4">Quick insights</h2>
            <div className="space-y-3.5">
              <Link
                to="/analytics"
                className="flex items-center gap-3.5 p-4 rounded-xl bg-slate-50/90 hover:bg-emerald-50/60 border border-slate-100 transition"
              >
                <div className="w-9 h-9 rounded-full bg-[#109878] text-white flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">Performance overview</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {top_products[0]
                      ? `Top SKU: ${top_products[0].product_name}`
                      : 'Updated just now'}
                  </div>
                </div>
              </Link>

              <Link
                to="/sales"
                className="flex items-center gap-3.5 p-4 rounded-xl bg-slate-50/90 hover:bg-emerald-50/60 border border-slate-100 transition"
              >
                <div className="w-9 h-9 rounded-full bg-[#109878] text-white flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">Latest activity</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {kpis.total_sales_count.toLocaleString('en-IN')} verified sales records
                  </div>
                </div>
              </Link>

              <Link
                to="/alerts"
                className="flex items-center gap-3.5 p-4 rounded-xl bg-slate-50/90 hover:bg-emerald-50/60 border border-slate-100 transition"
              >
                <div className="w-9 h-9 rounded-full bg-[#109878] text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">Recommended actions</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {kpis.low_stock_count} low-stock SKUs need restock
                  </div>
                </div>
              </Link>
            </div>
          </div>

          <Link
            to="/assistant"
            className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[#111927] hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Ask AI Business Assistant
          </Link>
        </div>
      </div>

      {/* Bottom Two Tables: Top-Selling Products & Low-Stock Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#109878]" />
              Top-Selling Products
            </h3>
            <Link to="/products" className="text-xs font-semibold text-[#109878] hover:underline">
              View Catalog
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-400 uppercase">
                  <th className="pb-2.5 font-semibold">Product</th>
                  <th className="pb-2.5 font-semibold text-right">Units</th>
                  <th className="pb-2.5 font-semibold text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {top_products.slice(0, 5).map((p) => (
                  <tr key={p.sku} className="hover:bg-slate-50/70">
                    <td className="py-2.5">
                      <div className="font-semibold text-slate-800">{p.product_name}</div>
                      <div className="text-xs text-slate-400">{p.sku} • {p.category}</div>
                    </td>
                    <td className="py-2.5 text-right font-medium text-slate-700">{p.units_sold}</td>
                    <td className="py-2.5 text-right font-bold text-slate-900">
                      {formatINRCompact(p.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              Low-Stock Priority Watchlist
            </h3>
            <Link to="/alerts" className="text-xs font-semibold text-[#109878] hover:underline">
              Manage Alerts
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-400 uppercase">
                  <th className="pb-2.5 font-semibold">SKU / Item</th>
                  <th className="pb-2.5 font-semibold text-right">Stock / Min</th>
                  <th className="pb-2.5 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {low_stock_products.slice(0, 5).map((item) => (
                  <tr key={item.sku} className="hover:bg-slate-50/70">
                    <td className="py-2.5">
                      <div className="font-semibold text-slate-800">{item.product_name}</div>
                      <div className="text-xs text-slate-400">{item.sku} • {item.category}</div>
                    </td>
                    <td className="py-2.5 text-right font-semibold text-slate-800">
                      {item.stock_quantity} / {item.min_stock_level}
                    </td>
                    <td className="py-2.5 text-right">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        {item.severity}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}