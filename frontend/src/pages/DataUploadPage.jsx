import React, { useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Download,
  Database,
  Trash2,
  RotateCcw,
  Plus,
  GitMerge,
  ShieldAlert,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDataset } from '../context/DatasetContext';
import { formatINRCompact } from '../services/formatters';

export default function DataUploadPage() {
  const { user } = useAuth();
  const role = String(user?.role || '').toLowerCase();
  const canManage = role === 'admin' || role === 'manager';

  const { datasets, activeDataset, refreshDatasets, switchDataset } = useDataset();

  const [datasetType, setDatasetType] = useState('sales');
  const [mode, setMode] = useState('merge'); // 'merge' | 'new'
  const [datasetName, setDatasetName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [confirmRevertId, setConfirmRevertId] = useState(null);
  const [busyDsId, setBusyDsId] = useState(null);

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
    if (!canManage) return;
    if (!file) {
      setError('Please select a CSV or Excel (.xlsx) file first.');
      return;
    }
    if (mode === 'new' && !datasetName.trim()) {
      setError('Please enter a name for the new separate dataset.');
      return;
    }
    setError('');
    setActionMsg('');
    setResult(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('dataset_type', datasetType);
      formData.append('mode', mode);
      formData.append('dataset_name', datasetName.trim());
      formData.append('description', description.trim());
      formData.append('file', file);

      const { data } = await api.post('/api/data/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
      setDatasetName('');
      setDescription('');
      await refreshDatasets(data.dataset_id);
      switchDataset(data.dataset_id);
    } catch (err) {
      setError(err.response?.data?.detail || 'ETL validation failed. No changes were saved.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDataset = async (ds) => {
    setBusyDsId(ds.id);
    setError('');
    setActionMsg('');
    try {
      await api.delete(`/api/datasets/${ds.id}`);
      setConfirmDeleteId(null);
      setActionMsg(`Removed dataset "${ds.name}" and all its records.`);
      await refreshDatasets(activeDataset?.id === ds.id ? null : activeDataset?.id);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not remove dataset.');
    } finally {
      setBusyDsId(null);
    }
  };

  const handleRevertDataset = async (ds) => {
    setBusyDsId(ds.id);
    setError('');
    setActionMsg('');
    try {
      const { data } = await api.post(`/api/datasets/${ds.id}/revert`);
      setConfirmRevertId(null);
      setActionMsg(data.detail || 'Restored baseline dataset.');
      await refreshDatasets(ds.id);
      switchDataset(ds.id);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not revert dataset.');
    } finally {
      setBusyDsId(null);
    }
  };

  return (
    <div className="space-y-6">
      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {actionMsg}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {!canManage && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            <strong>View-Only Access:</strong> Staff can switch between datasets using the top header dropdown, while only <strong>Admin</strong> and <strong>Manager</strong> roles can upload, merge, delete, or revert datasets.
          </span>
        </div>
      )}

      {canManage && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs">
            <h2 className="text-lg font-bold text-slate-900">Automated CSV / Excel ETL Pipeline</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Upload into a <strong>separate dataset</strong> (isolated charts &amp; ML) or <strong>merge</strong> into <strong>{activeDataset?.name || 'Default Dataset'}</strong>
            </p>

            <form onSubmit={handleUpload} className="mt-5 space-y-4">
              {/* Upload Mode */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode('merge')}
                  className={`p-3.5 rounded-xl border text-left transition flex items-start gap-2.5 ${
                    mode === 'merge'
                      ? 'border-[#109878] bg-emerald-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <GitMerge className="w-4 h-4 text-[#109878] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">Merge into Active</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Add/update rows in {activeDataset?.name || 'Default'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('new')}
                  className={`p-3.5 rounded-xl border text-left transition flex items-start gap-2.5 ${
                    mode === 'new'
                      ? 'border-[#109878] bg-emerald-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Plus className="w-4 h-4 text-[#109878] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-slate-900">Create Separate Dataset</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Isolated graphs, AI &amp; forecasting
                    </div>
                  </div>
                </button>
              </div>

              {mode === 'new' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">New Dataset Name *</label>
                    <input
                      type="text"
                      required
                      value={datasetName}
                      onChange={(e) => setDatasetName(e.target.value)}
                      placeholder="e.g., Q1 2027 Retail"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Description (Optional)</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Short note about this file"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm text-slate-900"
                    />
                  </div>
                </div>
              )}

              {/* Dataset Type */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'sales', title: 'Sales Transactions CSV', desc: 'transaction_id, sale_date, sku, quantity, unit_price' },
                  { id: 'products', title: 'Product Catalog CSV', desc: 'sku, product_name, category, purchase_price, selling_price' },
                ].map((opt) => (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => setDatasetType(opt.id)}
                    className={`p-3.5 rounded-xl border text-left transition ${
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

              <label className="border-2 border-dashed border-slate-300 hover:border-[#109878] rounded-2xl p-7 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/60 transition">
                <UploadCloud className="w-9 h-9 text-[#109878] mb-2" />
                <div className="text-sm font-bold text-slate-800">
                  {file ? file.name : 'Click to select CSV or Excel (.xlsx) dataset'}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Automatically cleans nulls, skips duplicate IDs, and recalculates analytics &amp; forecasts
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
                {uploading
                  ? 'Running ETL & Recalculating...'
                  : mode === 'new'
                  ? 'Create Dataset & Run ETL'
                  : `Merge into "${activeDataset?.name || 'Default'}" & Recalculate`}
              </button>
            </form>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs flex flex-col justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-[#109878]" />
                Sample ETL Templates
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Download pre-formatted CSV files to test schema validation, merging, and separate dataset isolation.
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
              <strong>Conflict Protection:</strong> Duplicate invoice IDs are skipped during merge; invalid CSVs roll back automatically so existing data stays untouched.
            </div>
          </div>
        </div>
      )}

      {/* Upload Result & Warnings */}
      {result && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-[#109878] font-bold">
              <CheckCircle2 className="w-5 h-5" />
              <span>
                ETL Completed — {result.filename} ({result.mode === 'new' ? 'New Dataset' : 'Merged'} into "{result.dataset_name}")
              </span>
            </div>
            {result.ml_recalculated && (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-[#109878]">
                Analytics &amp; Forecasts Recalculated
              </span>
            )}
          </div>

          {result.warnings?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-1">
              {result.warnings.map((w, idx) => (
                <p key={idx} className="text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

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
        </div>
      )}

      {/* Manage Saved Datasets */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/70 shadow-2xs space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#109878]" />
          <h3 className="text-base font-bold text-slate-900">Saved Datasets</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {datasets.map((ds) => {
            const isActive = ds.id === activeDataset?.id;
            const isConfirmDel = confirmDeleteId === ds.id;
            const isConfirmRev = confirmRevertId === ds.id;
            return (
              <div
                key={ds.id}
                className={`rounded-xl border p-4 transition ${
                  isActive ? 'border-[#109878] bg-emerald-50/30' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900 truncate">{ds.name}</h4>
                      {ds.is_default && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Baseline
                        </span>
                      )}
                      {isActive && (
                        <span className="rounded-full bg-[#109878] px-2 py-0.5 text-[10px] font-semibold text-white">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1 truncate">
                      {ds.description || 'No description'}
                    </p>
                    <p className="text-[11px] font-medium text-slate-600 mt-2">
                      {ds.products_count} SKUs · {ds.sales_count} sales · {formatINRCompact(ds.total_revenue)} revenue
                    </p>
                  </div>

                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => switchDataset(ds.id)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#109878] hover:text-[#109878] transition shrink-0"
                    >
                      Switch
                    </button>
                  )}
                </div>

                {canManage && (
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    {ds.is_default ? (
                      isConfirmRev ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-amber-800 font-medium">
                            Reset Default Dataset to original CSVs?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmRevertId(null)}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={busyDsId === ds.id}
                              onClick={() => handleRevertDataset(ds)}
                              className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                            >
                              {busyDsId === ds.id ? 'Reverting...' : 'Confirm Reset'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRevertId(ds.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:text-amber-800"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Revert to Original State
                        </button>
                      )
                    ) : isConfirmDel ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-rose-700 font-medium">
                          Delete "{ds.name}" and all its records?
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busyDsId === ds.id}
                            onClick={() => handleDeleteDataset(ds)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                          >
                            {busyDsId === ds.id ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ds.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Dataset
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}