import React, { useState } from 'react';
import { UploadCloud, FileSpreadsheet, CheckCircle2, AlertCircle, Download } from 'lucide-react';
import api from '../services/api';

export default function DataUploadPage() {
  const [datasetType, setDatasetType] = useState('sales');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const downloadSampleTemplate = (type) => {
    const content =
      type === 'products'
        ? 'sku,barcode,product_name,category,purchase_price,selling_price,stock_quantity,min_stock_level,supplier\nSKU-2001,8901002001,ProDock USB-C Hub,Accessories,1200,2199,35,10,ConnectPlus\nSKU-2002,8901002002,UltraFast WiFi 7 Adapter,Networking,1800,3199,22,8,NetCore Global\n'
        : 'transaction_id,sale_date,sku,product_name,category,customer_name,quantity,unit_price,discount_pct,promotion\nINV-99001,2026-12-08,SKU-1006,ErgoGlide Wireless Mouse,Peripherals,Apex Retail Solutions,4,1499,0,0\nINV-99002,2026-12-08,SKU-1009,NVMe 1TB Gen4 SSD,Storage,Delta Office Mart,2,6499,0,0\n';
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sample_${type}_upload.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a CSV or Excel (.xlsx) file first.');
      return;
    }
    setError('');
    setResult(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('dataset_type', datasetType);
      formData.append('file', file);

      const { data } = await api.post('/api/data/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.detail || 'ETL validation failed. Check required columns.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload & ETL Trigger Card */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
          <h2 className="text-lg font-bold text-slate-900">Automated CSV / Excel ETL Pipeline</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Extracts records, removes duplicates, imputes missing fields, computes profit margins, and syncs to SQL
          </p>

          {error && (
            <div className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleUpload} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'sales', title: 'Sales Transactions CSV', desc: 'transaction_id, sale_date, sku, quantity, unit_price' },
                { id: 'products', title: 'Product Catalog CSV', desc: 'sku, product_name, category, purchase_price, selling_price' },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setDatasetType(opt.id)}
                  className={`p-4 rounded-xl border text-left transition ${
                    datasetType === opt.id
                      ? 'border-[#109878] bg-emerald-50/40'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">{opt.title}</div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono">{opt.desc}</div>
                </button>
              ))}
            </div>

            <label className="border-2 border-dashed border-slate-300 hover:border-[#109878] rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/60 transition">
              <UploadCloud className="w-10 h-10 text-[#109878] mb-2" />
              <div className="text-sm font-bold text-slate-800">
                {file ? file.name : 'Click to select CSV or Excel (.xlsx) dataset'}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Supports batch records with automatic deduplication & Z-score outlier checks
              </div>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>

            <button
              type="submit"
              disabled={uploading}
              className="w-full py-2.5 rounded-xl bg-[#109878] hover:bg-[#0d8267] text-white font-semibold text-sm transition disabled:opacity-60"
            >
              {uploading ? 'Running Pandas ETL Pipeline...' : 'Upload & Execute ETL Pipeline'}
            </button>
          </form>
        </div>

        {/* Sample Templates Card for Live Demo */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#109878]" />
              Sample ETL Templates
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Download pre-formatted CSV files to test schema validation, cleaning metrics, and database ingestion right away.
            </p>
            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => downloadSampleTemplate('sales')}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-[#109878] flex items-center justify-between text-xs font-semibold text-slate-800 transition"
              >
                <span>sample_sales_upload.csv</span>
                <Download className="w-4 h-4 text-[#109878]" />
              </button>
              <button
                type="button"
                onClick={() => downloadSampleTemplate('products')}
                className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-[#109878] flex items-center justify-between text-xs font-semibold text-slate-800 transition"
              >
                <span>sample_products_upload.csv</span>
                <Download className="w-4 h-4 text-[#109878]" />
              </button>
            </div>
          </div>

          <div className="mt-6 p-3.5 rounded-xl bg-slate-50 text-[11px] text-slate-600">
            <strong>Pipeline Stages:</strong> Extract (Pandas) → Clean & Deduplicate → Derive Revenue/Profit → Load to SQLite/PostgreSQL.
          </div>
        </div>
      </div>

      {/* ETL Execution Summary & Cleaned Preview */}
      {result && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 text-[#109878] font-bold">
            <CheckCircle2 className="w-5 h-5" />
            <span>ETL Pipeline Completed — {result.filename}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            {Object.entries(result.etl_stats || {}).map(([k, v]) => (
              <div key={k} className="p-3.5 rounded-xl bg-slate-50">
                <div className="text-slate-500 capitalize">{k.replace(/_/g, ' ')}</div>
                <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {typeof v === 'number' ? v.toLocaleString('en-IN') : String(v)}
                </div>
              </div>
            ))}
          </div>

          {result.preview?.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    {Object.keys(result.preview[0]).map((col) => (
                      <th key={col} className="px-3.5 py-2.5 font-semibold">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.preview.map((row, idx) => (
                    <tr key={idx}>
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2 text-slate-800">{String(val)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}