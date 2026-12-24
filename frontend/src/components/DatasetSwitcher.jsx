import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, ChevronDown, Check, Plus } from 'lucide-react';
import { useDataset } from '../context/DatasetContext';

export default function DatasetSwitcher() {
  const { datasets, activeDataset, switchDataset } = useDataset();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  if (!datasets.length) {
    return (
      <button
        type="button"
        onClick={() => navigate('/upload')}
        className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition"
        title="No active dataset — click to upload or restore default"
      >
        <Database className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">No Dataset</span>
      </button>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#141517] px-3 py-1.5 text-xs text-[#d0d5da] hover:border-emerald-400/40 hover:text-[#f1f3f5] transition max-w-[170px] sm:max-w-[200px]"
        title={`Active dataset: ${activeDataset?.name || 'Default Dataset'}`}
      >
        <Database className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
        <span className="truncate font-medium">{activeDataset?.name || 'Default'}</span>
        <ChevronDown className={`h-3 w-3 text-[#7c848d] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-white/12 bg-[#1b1d20] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.55)] z-50">
          <p className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6e7681]">
            Switch Active Dataset
          </p>
          <div className="max-h-60 overflow-y-auto space-y-0.5">
            {datasets.map((ds) => {
              const selected = ds.id === activeDataset?.id;
              return (
                <button
                  key={ds.id}
                  type="button"
                  onClick={() => {
                    switchDataset(ds.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                    selected
                      ? 'bg-[#34d399]/15 text-[#f1f3f5] border border-[#34d399]/30'
                      : 'text-[#b6bcc2] hover:bg-white/6 hover:text-[#f1f3f5] border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold truncate">{ds.name}</span>
                      {ds.is_default && (
                        <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] text-[#9ba1a6] shrink-0">
                          Base
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-[#7c848d]">
                      {ds.products_count} SKUs · {ds.sales_count} sales
                    </p>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 text-[#34d399] shrink-0" />}
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 pt-1.5 border-t border-white/10">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/upload');
              }}
              className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-emerald-400 hover:bg-white/6 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Manage or upload datasets
            </button>
          </div>
        </div>
      )}
    </div>
  );
}