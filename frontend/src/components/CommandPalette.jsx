import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  ArrowRight,
  Sparkles,
  LogOut,
  Receipt,
  Package,
  Boxes,
  AlertTriangle,
  TrendingUp,
  Upload,
  FileText,
  BarChart3,
  Bot,
  Database,
  RotateCcw,
} from 'lucide-react';

const ACTION_CATALOG = [
  { id: 'act-record-sale', label: 'Record Sale & Generate Invoice', group: 'New Sale', to: '/sales/new#record-sale', icon: Receipt, keywords: ['sale', 'sell', 'invoice', 'bill', 'billing', 'checkout', 'order', 'receipt', 'customer', 'record'] },
  { id: 'act-add-product', label: 'Add New Product to Catalog', group: 'Products', to: '/products', icon: Package, keywords: ['product', 'sku', 'add', 'create', 'new item', 'catalog', 'price', 'barcode'] },
  { id: 'act-adjust-stock', label: 'Adjust Stock In / Out', group: 'Inventory', to: '/inventory', icon: Boxes, keywords: ['stock', 'inventory', 'adjust', 'restock', 'movement', 'warehouse', 'quantity', 'in', 'out'] },
  { id: 'act-sales-ledger', label: 'View Sales History & Invoices', group: 'Sales History', to: '/sales', icon: Receipt, keywords: ['history', 'past sales', 'transactions', 'ledger', 'invoices', 'orders'] },
  { id: 'act-low-stock', label: 'Check Low-Stock Alerts & Reorder', group: 'Stock Alerts', to: '/alerts', icon: AlertTriangle, keywords: ['alert', 'low stock', 'reorder', 'shortage', 'warning', 'critical', 'empty'] },
  { id: 'act-forecast', label: 'Run ML Sales Demand Forecast', group: 'Forecasting', to: '/forecasting', icon: TrendingUp, keywords: ['forecast', 'predict', 'prediction', 'future', 'ml', 'machine learning', 'regression', 'demand'] },
  { id: 'act-ai-chat', label: 'Ask AI Business Assistant', group: 'AI Assistant', to: '/assistant', icon: Bot, keywords: ['ai', 'assistant', 'chat', 'bot', 'gemini', 'ask', 'insight', 'help'] },
  { id: 'act-nl-sql', label: 'Run Natural Language Query (NL-to-SQL)', group: 'AI Assistant', to: '/assistant', icon: Database, keywords: ['sql', 'query', 'nl', 'natural language', 'database', 'filter', 'search data'] },
  { id: 'act-upload-csv', label: 'Upload / Merge CSV or Create Dataset', group: 'Data Upload', to: '/upload', icon: Upload, keywords: ['upload', 'csv', 'excel', 'xlsx', 'etl', 'import', 'merge', 'new dataset', 'file'] },
  { id: 'act-reset-base', label: 'Reset All Datasets to Default Baseline', group: 'Data Upload', to: '/upload', icon: RotateCcw, keywords: ['reset', 'restore', 'revert', 'wipe', 'baseline', 'default', 'clear', 'delete dataset'] },
  { id: 'act-reports', label: 'Generate AI Executive Report & Export CSV', group: 'Reports', to: '/reports', icon: FileText, keywords: ['report', 'export', 'download', 'pdf', 'summary', 'executive'] },
  { id: 'act-analytics', label: 'View Category Analytics & Trends', group: 'Analytics', to: '/analytics', icon: BarChart3, keywords: ['analytics', 'chart', 'graph', 'category', 'revenue', 'profit', 'pyspark', 'trend'] },
];

function scoreItem(item, query) {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const label = item.label.toLowerCase();
  const group = (item.group || '').toLowerCase();
  const kws = item.keywords || [];

  if (label.includes(q)) return 100;
  if (group.includes(q)) return 80;
  if (kws.some((k) => k.includes(q) || q.includes(k))) return 65;

  const qTokens = q.split(/\s+/).filter((t) => t.length >= 2);
  if (!qTokens.length) return 0;

  let hits = 0;
  for (const t of qTokens) {
    if (label.includes(t) || group.includes(t) || kws.some((k) => k.includes(t) || t.includes(k))) {
      hits += 1;
    } else if (t.length >= 4) {
      // Prefix fuzzy check (e.g. "invoic", "forcast", "reordr")
      const pref = t.slice(0, 3);
      if (label.includes(pref) || kws.some((k) => k.startsWith(pref))) {
        hits += 0.5;
      }
    }
  }
  return hits > 0 ? Math.round((hits / qTokens.length) * 55) : 0;
}

export default function CommandPalette({ open, onClose, navItems, onOpenCredits, onLogout }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const { actions, didYouMean } = useMemo(() => {
    const pages = navItems.map((item) => ({
      id: `page-${item.to}`,
      label: item.label,
      group: item.group,
      icon: item.icon,
      keywords: [item.label.toLowerCase(), item.group.toLowerCase()],
      run: () => navigate(item.to),
    }));
    const deepActions = ACTION_CATALOG.map((a) => ({
      ...a,
      run: () => navigate(a.to),
    }));
    const extras = [
      { id: 'credits', label: 'View Team Strata Credits', group: 'System', icon: Sparkles, keywords: ['team', 'credits', 'about', 'version'], run: () => onOpenCredits() },
      { id: 'logout', label: 'Sign out', group: 'System', icon: LogOut, keywords: ['logout', 'sign out', 'exit', 'switch account'], run: () => onLogout() },
    ];
    const all = [...deepActions, ...pages, ...extras];
    const q = query.trim();
    if (!q) return { actions: all.slice(0, 14), didYouMean: null };

    const scored = all
      .map((item) => ({ item, score: scoreItem(item, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    const exact = scored.filter((x) => x.score >= 65).map((x) => x.item);
    const fuzzy = scored.filter((x) => x.score < 65).map((x) => x.item);

    if (exact.length > 0) {
      return { actions: [...exact, ...fuzzy.slice(0, 3)], didYouMean: null };
    }
    return {
      actions: fuzzy.slice(0, 6),
      didYouMean: fuzzy.length > 0 ? fuzzy[0].label : null,
    };
  }, [navItems, query, navigate, onOpenCredits, onLogout]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => { setActiveIndex(0); }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (actions.length ? (prev + 1) % actions.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (actions.length ? (prev - 1 + actions.length) % actions.length : 0));
      } else if (e.key === 'Enter' && actions[activeIndex]) {
        e.preventDefault();
        actions[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, actions, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 backdrop-blur-[3px] px-4 pt-[12vh] no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-white/12 bg-[#1b1d20] shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden animate-strata-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-4 w-4 text-sky-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages or actions (e.g., record sale, restock, sql, reset)..."
            className="w-full bg-transparent text-sm text-[#f1f3f5] placeholder-[#6e7681] outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border border-white/12 bg-[#141517] px-1.5 py-0.5 text-[10px] font-medium text-[#7c848d]">
            ESC
          </kbd>
        </div>

        {didYouMean && (
          <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-400/20 text-xs text-emerald-300">
            Did you mean:{' '}
            <button
              type="button"
              onClick={() => {
                actions[0].run();
                onClose();
              }}
              className="font-bold underline hover:text-emerald-200"
            >
              {didYouMean}
            </button>
            ?
          </div>
        )}

        <ul className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {actions.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-[#7c848d]">
              No matching pages or actions. Try &ldquo;invoice&rdquo;, &ldquo;forecast&rdquo;, &ldquo;csv&rdquo;, or &ldquo;alert&rdquo;.
            </li>
          ) : (
            actions.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                    className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition ${
                      active
                        ? 'bg-[#34d399]/15 text-[#f1f3f5] border border-[#34d399]/30'
                        : 'text-[#b6bcc2] hover:bg-white/6 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#34d399]' : 'text-[#7c848d]'}`} />
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-[#7c848d]">{item.group}</span>
                      {active && <ArrowRight className="h-3.5 w-3.5 text-[#34d399]" />}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}