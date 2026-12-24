import React, { useEffect, useState } from 'react';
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
  Sparkles,
  FileUp,
  X,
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
  const hasDefaultDataset = datasets.some((d) => d.is_default);

  const [datasetType, setDatasetType] = useState('sales');
  const [mode, setMode] = useState(datasets.length > 0 ? 'merge' : 'new');
  const [datasetName, setDatasetName] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [restoringDefault, setRestoringDefault] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [busyDsId, setBusyDsId] = useState(null);

  useEffect(() => {
    if (datasets.length === 0 && mode === 'merge') {
      setMode('new');
    }
  }, [datasets.length, mode]);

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
      setError('Please enter a name for the new dataset.');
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
      setFile(null);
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

  const handleRestoreDefault = async () => {
    setRestoringDefault(true);
    setError('');
    setActionMsg('');
    try {
      const { data } = await api.post('/api/datasets/restore-default');
      setActionMsg(data.detail || 'Default Dataset restored.');
      await refreshDatasets(data.dataset?.id ?? null);
      if (data.dataset?.id) switchDataset(data.dataset.id);
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not restore the Default Dataset.');
    } finally {
      setRestoringDefault(false);
    }
  };

  const handleDeleteDataset = async (ds) => {
    setBusyDsId(ds.id);
    setError('');
    setActionMsg('');
    try {
      await api.delete(`/api/datasets/${ds.id}`);
      setConfirmDeleteId(null);
      setActionMsg(`Removed dataset "${ds.name}". You can restore the baseline anytime using Restore Default.`);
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
            setActionMsg(data.detail || `Reset "${ds.name}" to original baseline CSVs.`);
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
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#1b1d20] px-6 py-5 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#f1f3f5]">Data Upload &amp; Datasets</h1>
          <p className="mt-1 text-xs text-[#8b929a]">
            Run CSV/Excel ETL imports, isolate separate datasets, merge records, or wipe everything and restore the baseline.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            disabled={restoringDefault}
            onClick={() => setConfirmResetAll(true)}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 transition"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${restoringDefault ? 'animate-spin' : ''}`} />
            {restoringDefault
              ? 'Restoring...'
              : hasDefaultDataset
              ? 'Reset Default Baseline'
              : 'Restore Default Dataset'}
          </button>
        )}
      </div>

            {confirmResetAll && canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/12 px-5 py-4 text-xs text-amber-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-200">Confirm Full Reset to Saved Baseline State?</p>
              <p className="mt-0.5 text-amber-100/80">
                This will permanently remove all uploaded/custom datasets and restore the original Default Dataset (24 products, 1,642 sales).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmResetAll(false)}
              className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-medium text-[#e2e8f0] hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={restoringDefault}
              onClick={async () => {
                setConfirmResetAll(false);
                await handleRestoreDefault();
              }}
              className="rounded-full bg-amber-500 px-4 py-1.5 text-xs font-bold text-[#0b0f0d] hover:bg-amber-400 disabled:opacity-50"
            >
              {restoringDefault ? 'Resetting...' : 'Yes, Reset Everything'}
            </button>
          </div>
        </div>
      )}

      {/* Status Alerts */}
      {actionMsg && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {actionMsg}
          </span>
          <button type="button" onClick={() => setActionMsg('')} className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError('')} className="opacity-70 hover:opacity-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {!canManage && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-400/25 bg-amber-500/10 px-4 py-3.5 text-xs text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            <strong>View-Only Access:</strong> Staff can switch between saved datasets from the top header bar, while only <strong>Admin</strong> and <strong>Manager</strong> roles can upload, merge, remove, or restore datasets.
          </span>
        </div>
      )}

      {/* Upload & Templates Workspace */}
      {canManage && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Upload Form Card */}
          <form
            onSubmit={handleUpload}
            className="xl:col-span-2 rounded-3xl border border-white/10 bg-[#1b1d20] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.28)] space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#f1f3f5]">Import CSV / Excel File</h2>
                <p className="text-xs text-[#8b929a] mt-0.5">
                  Automatically cleans nulls, drops invalid dates, skips duplicates, and recalculates analytics.
                </p>
              </div>

              {/* Segmented Mode Toggle */}
              <div className="inline-flex rounded-full border border-white/10 bg-[#141517] p-1">
                <button
                  type="button"
                  disabled={datasets.length === 0}
                  onClick={() => setMode('merge')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${
                    mode === 'merge'
                      ? 'bg-[#34d399] text-[#0b0f0d]'
                      : 'text-[#9ba1a6] hover:text-[#f1f3f5]'
                  }`}
                >
                  <GitMerge className="h-3.5 w-3.5" />
                  Merge
                </button>
                <button
                  type="button"
                  onClick={() => setMode('new')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    mode === 'new'
                      ? 'bg-[#34d399] text-[#0b0f0d]'
                      : 'text-[#9ba1a6] hover:text-[#f1f3f5]'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Dataset
                </button>
              </div>
            </div>

            {mode === 'merge' && activeDataset ? (
              <div className="rounded-2xl border border-white/8 bg-[#141517]/70 px-4 py-2.5 text-xs text-[#b6bcc2]">
                Merging into active dataset:{' '}
                <span className="font-semibold text-emerald-300">{activeDataset.name}</span>
                <span className="text-[#6e7681]"> ({activeDataset.products_count} SKUs · {activeDataset.sales_count} sales)</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8b929a] mb-1.5">
                    Dataset Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={datasetName}
                    onChange={(e) => setDatasetName(e.target.value)}
                    placeholder="e.g., Q1 2027 Retail"
                    className="w-full rounded-xl border border-white/12 bg-[#141517] px-3.5 py-2.5 text-sm text-[#f1f3f5] placeholder-[#5a626b] focus:border-[#34d399] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8b929a] mb-1.5">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short note about this dataset"
                    className="w-full rounded-xl border border-white/12 bg-[#141517] px-3.5 py-2.5 text-sm text-[#f1f3f5] placeholder-[#5a626b] focus:border-[#34d399] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Dataset Type Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'sales',
                  title: 'Sales Transactions',
                  cols: 'transaction_id, sale_date, sku, quantity, unit_price',
                },
                {
                  id: 'products',
                  title: 'Product Catalog',
                  cols: 'sku, product_name, category, purchase_price, selling_price',
                },
              ].map((opt) => {
                const selected = datasetType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDatasetType(opt.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      selected
                        ? 'border-[#34d399]/60 bg-[#34d399]/10'
                        : 'border-white/10 bg-[#141517]/60 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#f1f3f5]">{opt.title}</span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          selected ? 'bg-[#34d399]' : 'bg-white/15'
                        }`}
                      />
                    </div>
                    <p className="mt-1.5 font-mono text-[11px] text-[#7c848d] leading-relaxed">
                      {opt.cols}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* File Dropzone */}
            <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#141517]/60 px-6 py-8 text-center transition hover:border-[#34d399]/60 hover:bg-[#34d399]/[0.04]">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#34d399]/12 text-[#34d399] transition group-hover:scale-105">
                {file ? <FileUp className="h-6 w-6" /> : <UploadCloud className="h-6 w-6" />}
              </div>
              <p className="text-sm font-semibold text-[#f1f3f5]">
                {file ? file.name : 'Choose a CSV or Excel file to upload'}
              </p>
              <p className="mt-1 text-xs text-[#7c848d]">
                {file
                  ? `${(file.size / 1024).toFixed(1)} KB · Click to replace`
                  : 'Supports .csv, .xlsx, and .xls files'}
              </p>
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
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#34d399] py-3 text-sm font-bold text-[#0b0f0d] hover:bg-[#2ec48d] disabled:opacity-50 transition shadow-[0_8px_20px_rgba(52,211,153,0.22)]"
            >
              <Sparkles className="h-4 w-4" />
              {uploading
                ? 'Running ETL Pipeline...'
                : mode === 'new'
                ? 'Create Dataset & Run ETL'
                : `Merge into "${activeDataset?.name || 'Dataset'}"`}
            </button>
          </form>

          {/* Right Sidebar: Templates & Pipeline Info */}
          <div className="flex flex-col gap-5">
            <div className="rounded-3xl border border-white/10 bg-[#1b1d20] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
              <div className="flex items-center gap-2.5 mb-2">
                <FileSpreadsheet className="h-4 w-4 text-[#34d399]" />
                <h3 className="text-sm font-semibold text-[#f1f3f5]">Sample Templates</h3>
              </div>
              <p className="text-xs text-[#8b929a] leading-relaxed mb-4">
                Download starter CSVs formatted with every required column to test uploads quickly.
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => downloadSampleTemplate('sales')}
                  className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-[#141517] px-3.5 py-2.5 text-xs font-medium text-[#d0d5da] hover:border-[#34d399]/50 hover:text-white transition"
                >
                  <span>sample_sales_upload.csv</span>
                  <Download className="h-3.5 w-3.5 text-[#34d399]" />
                </button>
                <button
                  type="button"
                  onClick={() => downloadSampleTemplate('products')}
                  className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-[#141517] px-3.5 py-2.5 text-xs font-medium text-[#d0d5da] hover:border-[#34d399]/50 hover:text-white transition"
                >
                  <span>sample_products_upload.csv</span>
                  <Download className="h-3.5 w-3.5 text-[#34d399]" />
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-[#1b1d20] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.28)] space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6e7681]">
                Safety &amp; Rollback
              </h3>
              <ul className="space-y-2.5 text-xs text-[#9ba1a6] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#34d399] shrink-0" />
                  <span>Duplicate invoice IDs are skipped during merge so totals never double-count.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-sky-400 shrink-0" />
                  <span>Invalid files roll back automatically with no partial writes.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" />
                  <span>You can delete every dataset (including Default) and click <strong>Restore Default Dataset</strong> anytime.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Upload Execution Result */}
      {result && (
        <div className="rounded-3xl border border-emerald-400/30 bg-[#1b1d20] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                ETL Completed — {result.filename} ({result.mode === 'new' ? 'New Dataset' : 'Merged'} into &ldquo;{result.dataset_name}&rdquo;)
              </span>
            </div>
            {result.ml_recalculated && (
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                Analytics &amp; Forecasts Updated
              </span>
            )}
          </div>

          {result.warnings?.length > 0 && (
            <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 space-y-1">
              {result.warnings.map((w, idx) => (
                <p key={idx} className="flex items-start gap-2 text-xs text-amber-200">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {Object.entries(result.etl_stats || {}).map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-white/8 bg-[#141517] p-3.5">
                <div className="text-[#7c848d] capitalize">{k.replace(/_/g, ' ')}</div>
                <div className="mt-1 text-lg font-bold text-[#f1f3f5]">
                  {typeof v === 'number' ? v.toLocaleString('en-IN') : String(v)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Datasets Grid */}
      <div className="rounded-3xl border border-white/10 bg-[#1b1d20] p-6 shadow-[0_10px_30px_rgba(0,0,0,0.28)] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#34d399]" />
            <h2 className="text-sm font-semibold text-[#f1f3f5]">
              Saved Datasets <span className="text-[#6e7681] font-normal">({datasets.length})</span>
            </h2>
          </div>
        </div>

        {datasets.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#141517]/50 py-12 px-6 text-center">
            <Database className="h-8 w-8 text-[#5a626b] mb-3" />
            <h3 className="text-sm font-semibold text-[#f1f3f5]">No datasets loaded</h3>
            <p className="mt-1 max-w-sm text-xs text-[#8b929a]">
              The workspace is currently empty. Upload a CSV above as a new dataset or restore the original baseline dataset.
            </p>
            {canManage && (
              <button
                type="button"
                disabled={restoringDefault}
                onClick={() => setConfirmResetAll(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#34d399] px-5 py-2 text-xs font-bold text-[#0b0f0d] hover:bg-[#2ec48d] disabled:opacity-50 transition"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {restoringDefault ? 'Restoring...' : 'Restore Default Dataset'}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {datasets.map((ds) => {
              const isActive = ds.id === activeDataset?.id;
              const isConfirmDel = confirmDeleteId === ds.id;
                            return (
                <div
                  key={ds.id}
                  className={`rounded-2xl border p-4 transition ${
                    isActive
                      ? 'border-[#34d399]/50 bg-[#34d399]/[0.06]'
                      : 'border-white/10 bg-[#141517]/70 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[#f1f3f5] truncate">{ds.name}</h3>
                        {ds.is_default && (
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#b6bcc2]">
                            Default
                          </span>
                        )}
                        {isActive && (
                          <span className="rounded-full bg-[#34d399]/20 border border-[#34d399]/40 px-2 py-0.5 text-[10px] font-semibold text-[#34d399]">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#7c848d] truncate">
                        {ds.description || 'No description'}
                      </p>
                      <p className="mt-2.5 text-[11px] font-medium text-[#b6bcc2]">
                        {ds.products_count} SKUs · {ds.sales_count} sales · {formatINRCompact(ds.total_revenue)} revenue
                      </p>
                    </div>

                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => switchDataset(ds.id)}
                        className="shrink-0 rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#d0d5da] hover:border-[#34d399]/50 hover:text-[#34d399] transition"
                      >
                        Switch
                      </button>
                    )}
                  </div>

                  {canManage && (
                    <div className="mt-3.5 pt-3 border-t border-white/8">
                      {isConfirmDel ? (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-rose-300 font-medium">
                            Remove &ldquo;{ds.name}&rdquo; permanently?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] font-medium text-[#d0d5da] hover:bg-white/5"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={busyDsId === ds.id}
                              onClick={() => handleDeleteDataset(ds)}
                              className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              {busyDsId === ds.id ? 'Removing...' : 'Confirm'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-4">
                          
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(ds.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400 hover:text-rose-300 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove Dataset
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}