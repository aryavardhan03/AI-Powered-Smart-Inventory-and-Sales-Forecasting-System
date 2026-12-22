import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Sparkles, LogOut } from 'lucide-react';

export default function CommandPalette({ open, onClose, navItems, onOpenCredits, onLogout }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const actions = useMemo(() => {
    const pages = navItems.map((item) => ({
      id: item.to,
      label: item.label,
      group: item.group,
      icon: item.icon,
      run: () => navigate(item.to),
    }));
    const extras = [
      {
        id: 'credits',
        label: 'View Team Strata Credits',
        group: 'System',
        icon: Sparkles,
        run: () => onOpenCredits(),
      },
      {
        id: 'logout',
        label: 'Sign out',
        group: 'System',
        icon: LogOut,
        run: () => onLogout(),
      },
    ];
    const all = [...pages, ...extras];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [navItems, query, navigate, onOpenCredits, onLogout]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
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
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/25 backdrop-blur-[2px] px-4 pt-[14vh] no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.16)] overflow-hidden animate-strata-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page or action..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
            ESC
          </kbd>
        </div>

        <ul className="max-h-72 overflow-y-auto p-2 space-y-0.5">
          {actions.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-slate-400">
              No matching pages or actions.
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
                    className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                      active ? 'bg-slate-100 text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="truncate font-medium">{item.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-slate-400">{item.group}</span>
                      {active && <ArrowRight className="h-3.5 w-3.5 text-slate-400" />}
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
