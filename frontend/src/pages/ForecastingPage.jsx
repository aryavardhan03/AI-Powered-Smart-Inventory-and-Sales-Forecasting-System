import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Cpu, AlertOctagon, Info, Layers } from 'lucide-react';
import api from '../services/api';
import { formatINR } from '../services/formatters';

export default function ForecastingPage() {
  const [products, setProducts] = useState([]);
  const [sku, setSku] = useState('SKU-1001');
  const [horizonDays, setHorizonDays] = useState(14);
  const [promotion, setPromotion] = useState(0);
  const [forecast, setForecast] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [anomalies, setAnomalies] = useState(null);

  // Demand Classifier Inputs
  const [clsInput, setClsInput] = useState({
    quantity: 7,
    unit_price: 1499,
    discount_pct: 5,
    promotion: 1,
    day_of_week: 4,
    stock_quantity: 25,
    min_stock_level: 15,
    category: 'Peripherals',
  });
  const [clsResult, setClsResult] = useState(null);

  useEffect(() => {
    Promise.all([
      api.get('/api/records/products'),
      api.get('/api/ml/metrics'),
      api.get('/api/ml/anomalies'),
    ]).then(([pRes, mRes, aRes]) => {
      setProducts(pRes.data.items || []);
      setMetrics(mRes.data);
      setAnomalies(aRes.data);
    });
  }, []);

  const runForecast = async (targetSku = sku, days = horizonDays, promo = promotion) => {
    const { data } = await api.post('/api/ml/predict', {
      sku: targetSku,
      horizon_days: Number(days),
      promotion: Number(promo),
    });
    setForecast(data);
  };

  useEffect(() => {
    runForecast();
  }, []);

  const runClassifier = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/api/ml/classify', {
      ...clsInput,
      quantity: Number(clsInput.quantity),
      unit_price: Number(clsInput.unit_price),
      discount_pct: Number(clsInput.discount_pct),
      promotion: Number(clsInput.promotion),
      day_of_week: Number(clsInput.day_of_week),
      stock_quantity: Number(clsInput.stock_quantity),
      min_stock_level: Number(clsInput.min_stock_level),
    });
    setClsResult(data);
  };

  return (
    <div className="space-y-6">
      {/* ML Component 1: Interactive Sales Forecasting */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">1. Multi-Day Sales Demand Forecast (Regression)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Predicts daily unit demand and revenue with RMSE confidence bounds
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <select
              value={sku}
              onChange={(e) => {
                setSku(e.target.value);
                runForecast(e.target.value, horizonDays, promotion);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} — {p.product_name}
                </option>
              ))}
            </select>
            <select
              value={horizonDays}
              onChange={(e) => {
                setHorizonDays(Number(e.target.value));
                runForecast(sku, Number(e.target.value), promotion);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
            >
              <option value={7}>Next 7 Days</option>
              <option value={14}>Next 14 Days</option>
              <option value={30}>Next 30 Days</option>
            </select>
            <select
              value={promotion}
              onChange={(e) => {
                setPromotion(Number(e.target.value));
                runForecast(sku, horizonDays, Number(e.target.value));
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
            >
              <option value={0}>Standard Pricing</option>
              <option value={1}>Active Promotion (+10%)</option>
            </select>
          </div>
        </div>

        {forecast && (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-50">
                <div className="text-xs text-slate-500">Projected Units ({forecast.horizon_days}d)</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {forecast.total_predicted_units} units
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50">
                <div className="text-xs text-slate-500">Projected Revenue</div>
                <div className="text-2xl font-extrabold text-[#109878] mt-1">
                  {formatINR(forecast.total_predicted_revenue)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50">
                <div className="text-xs text-slate-500">Current Warehouse Stock</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {forecast.current_stock} units
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50">
                <div className="text-xs text-slate-500">Recommended Reorder</div>
                <div
                  className={`text-2xl font-extrabold mt-1 ${
                    forecast.stockout_risk ? 'text-amber-600' : 'text-[#109878]'
                  }`}
                >
                  {forecast.recommended_reorder_units > 0
                    ? `+${forecast.recommended_reorder_units} units`
                    : 'Sufficient Stock'}
                </div>
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecast.daily_forecast}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="upper_bound"
                    stroke="none"
                    fill="#109878"
                    fillOpacity={0.12}
                    name="Upper Bound"
                  />
                  <Area
                    type="monotone"
                    dataKey="predicted_quantity"
                    stroke="#109878"
                    strokeWidth={2.5}
                    fill="#109878"
                    fillOpacity={0.22}
                    name="Predicted Units"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs text-slate-600 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-[#109878] shrink-0 mt-0.5" />
              <div>
                <strong>Model:</strong> {forecast.model_info.algorithm} (R² ={' '}
                {forecast.model_info.evaluation.R2}, RMSE = {forecast.model_info.evaluation.RMSE}).{' '}
                <strong>Limitation:</strong> {forecast.model_info.limitations}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ML Component 2 & Model Evaluation Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Demand Classification Interactive Form */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#109878]" />
            2. Product Demand Tier Classifier
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Classifies SKU velocity into High, Medium, or Low Demand with class probabilities
          </p>

          <form onSubmit={runClassifier} className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="font-semibold text-slate-600">Daily Order Qty</label>
              <input
                type="number"
                value={clsInput.quantity}
                onChange={(e) => setClsInput({ ...clsInput, quantity: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-600">Unit Price (₹)</label>
              <input
                type="number"
                value={clsInput.unit_price}
                onChange={(e) => setClsInput({ ...clsInput, unit_price: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-600">Category</label>
              <select
                value={clsInput.category}
                onChange={(e) => setClsInput({ ...clsInput, category: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
              >
                <option>Electronics</option>
                <option>Peripherals</option>
                <option>Storage</option>
                <option>Networking</option>
                <option>Accessories</option>
                <option>Office Furniture</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-600">Current Stock</label>
              <input
                type="number"
                value={clsInput.stock_quantity}
                onChange={(e) => setClsInput({ ...clsInput, stock_quantity: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="col-span-2">
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white font-semibold text-sm transition"
              >
                Classify Demand Velocity
              </button>
            </div>
          </form>

          {clsResult && (
            <div className="mt-4 p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Predicted Tier</span>
                <span className="px-3 py-1 rounded-full bg-[#109878] text-white text-xs font-bold">
                  {clsResult.predicted_demand} ({(clsResult.confidence * 100).toFixed(1)}% confidence)
                </span>
              </div>
              <div className="text-[11px] text-slate-600">
                Probabilities:{' '}
                {Object.entries(clsResult.probabilities || {})
                  .map(([k, v]) => `${k}: ${(v * 100).toFixed(1)}%`)
                  .join(' • ')}
              </div>
            </div>
          )}
        </div>

        {/* Trained Models Benchmark Table */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#109878]" />
            Trained Model Evaluation Benchmarks
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            80/20 Train-Test split comparison across Regression & Classification algorithms
          </p>

          {metrics && (
            <div className="mt-4 space-y-4 text-xs">
              <div>
                <div className="font-bold text-slate-800 mb-1.5">
                  Regression Models (Winner: {metrics.sales_forecasting.selected_model})
                </div>
                <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Algorithm</th>
                      <th className="px-3 py-2 text-right">MAE</th>
                      <th className="px-3 py-2 text-right">RMSE</th>
                      <th className="px-3 py-2 text-right">R²</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {Object.entries(metrics.sales_forecasting.models_compared).map(([name, m]) => (
                      <tr key={name}>
                        <td className="px-3 py-2 font-semibold text-slate-800">{name}</td>
                        <td className="px-3 py-2 text-right">{m.MAE}</td>
                        <td className="px-3 py-2 text-right">{m.RMSE}</td>
                        <td className="px-3 py-2 text-right font-bold text-[#109878]">{m.R2}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <div className="font-bold text-slate-800 mb-1.5">
                  Classification Models (Winner: {metrics.demand_classification.selected_model})
                </div>
                <table className="w-full border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2 text-left">Algorithm</th>
                      <th className="px-3 py-2 text-right">Accuracy</th>
                      <th className="px-3 py-2 text-right">Precision</th>
                      <th className="px-3 py-2 text-right">F1-Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {Object.entries(metrics.demand_classification.models_compared).map(([name, m]) => (
                      <tr key={name}>
                        <td className="px-3 py-2 font-semibold text-slate-800">{name}</td>
                        <td className="px-3 py-2 text-right">{(m.Accuracy * 100).toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right">{(m.Precision * 100).toFixed(1)}%</td>
                        <td className="px-3 py-2 text-right font-bold text-[#109878]">
                          {(m.F1_Score * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ML Component 3: Isolation Forest Anomaly Detection */}
      {anomalies && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <AlertOctagon className="w-5 h-5 text-rose-600" />
                3. Inventory & Sales Anomaly Detection (Isolation Forest)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Scanned {anomalies.total_records_scanned} records • Flagged {anomalies.anomalies_flagged} unusual movements for operational review
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200/70">
                <tr>
                  <th className="px-4 py-2.5">Invoice</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Revenue</th>
                  <th className="px-4 py-2.5 text-right">Z-Score</th>
                  <th className="px-4 py-2.5">Review Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {anomalies.flagged_transactions.slice(0, 8).map((row) => (
                  <tr key={row.transaction_id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-bold text-slate-800">{row.transaction_id}</td>
                    <td className="px-4 py-2.5 text-slate-600">{row.sale_date}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{row.product_name}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-rose-600">{row.quantity}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatINR(row.revenue)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{row.z_score}σ</td>
                    <td className="px-4 py-2.5 text-slate-600">{row.review_note}</td>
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