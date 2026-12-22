import React, { useEffect, useState, useCallback } from 'react';
import { Bell, Check, X, UserCheck, Users, Shield, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const ROLE_FILTERS = ['all', 'admin', 'manager', 'staff'];

export default function PendingApprovalsBell() {
  const { user } = useAuth();
  const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
  const [pending, setPending] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('pending'); // 'pending' | 'users'
  const [roleFilter, setRoleFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [error, setError] = useState('');

  const fetchPending = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const { data } = await api.get('/api/auth/pending');
      setPending(Array.isArray(data) ? data : []);
    } catch {
      // ignore transient errors
    }
  }, [isAdmin]);

  const fetchUsers = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const { data } = await api.get('/api/auth/users');
      setActiveUsers(Array.isArray(data) ? data : []);
    } catch {
      // ignore transient errors
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchPending();
    const id = setInterval(fetchPending, 5000);
    return () => clearInterval(id);
  }, [isAdmin, fetchPending]);

  if (!isAdmin) return null;

  const openModal = () => {
    setError('');
    setConfirmId(null);
    setOpen(true);
    fetchPending();
    fetchUsers();
  };

  const closeModal = () => {
    setConfirmId(null);
    setOpen(false);
  };

  const handleAction = async (userId, action) => {
    setBusyId(userId);
    setError('');
    try {
      if (action === 'approve') {
        await api.post(`/api/auth/approve/${userId}`);
        await Promise.all([fetchPending(), fetchUsers()]);
      } else {
        await api.delete(`/api/auth/reject/${userId}`);
        setPending((prev) => prev.filter((u) => u.id !== userId));
      }
    } catch (err) {
      setError(err?.response?.data?.detail || 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (targetUser) => {
    setBusyId(targetUser.id);
    setError('');
    try {
      await api.delete(`/api/auth/users/${targetUser.id}`);
      setActiveUsers((prev) => prev.filter((u) => u.id !== targetUser.id));
      setConfirmId(null);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not remove access.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers =
    roleFilter === 'all'
      ? activeUsers
      : activeUsers.filter((u) => String(u.role || '').toLowerCase() === roleFilter);

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        className="relative shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-[#1b1d20]/92 backdrop-blur-md border border-white/10 shadow-[0_6px_24px_rgba(0,0,0,0.36)] h-14 px-3.5 sm:px-4 text-xs sm:text-sm font-medium text-[#e6edf3] hover:border-emerald-400/40 hover:text-white transition"
        title="User access & pending approvals"
      >
        <Bell className="h-3.5 w-3.5 text-[#34d399]" />
        <span className="hidden sm:inline">Access</span>
        {pending.length > 0 && (
          <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-stone-950 animate-pulse">
            {pending.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#2b3038] bg-[#11151a] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-[#34d399]" />
                <h2 className="text-sm font-semibold text-[#f1f3f5]">User Access Management</h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-[#8b929a] hover:text-white hover:bg-white/5 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#161b22] p-1 mb-4 border border-[#2b3038]">
              <button
                type="button"
                onClick={() => {
                  setConfirmId(null);
                  setTab('pending');
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                  tab === 'pending'
                    ? 'bg-[#21262d] text-[#f1f3f5]'
                    : 'text-[#8b929a] hover:text-[#e6edf3]'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Pending ({pending.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmId(null);
                  setTab('users');
                  fetchUsers();
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                  tab === 'users'
                    ? 'bg-[#21262d] text-[#f1f3f5]'
                    : 'text-[#8b929a] hover:text-[#e6edf3]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Active Users ({activeUsers.length})
              </button>
            </div>

            {error && (
              <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {error}
              </div>
            )}

            {tab === 'pending' ? (
              pending.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#2b3038] py-8 text-center">
                  <Shield className="h-6 w-6 text-[#6e7681] mx-auto mb-2" />
                  <p className="text-xs text-[#8b929a]">No pending user requests right now.</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {pending.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#2b3038] bg-[#161b22] p-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#f1f3f5] truncate">{req.full_name}</p>
                        <p className="text-xs text-[#8b929a] truncate">{req.email}</p>
                        <span className="mt-1 inline-block rounded-full bg-[#34d399]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#34d399]">
                          {req.role}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleAction(req.id, 'approve')}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#109878] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#0d7f64] disabled:opacity-50 transition"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => handleAction(req.id, 'reject')}
                          className="inline-flex items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-400 hover:bg-red-500/20 disabled:opacity-50 transition"
                          title="Reject request"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div>
                <div className="flex items-center gap-1.5 mb-3">
                  {ROLE_FILTERS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setConfirmId(null);
                        setRoleFilter(r);
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                        roleFilter === r
                          ? 'bg-[#34d399]/20 text-[#34d399] border border-[#34d399]/40'
                          : 'bg-[#161b22] text-[#8b929a] border border-[#2b3038] hover:text-[#f1f3f5]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>

                {filteredUsers.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#2b3038] py-8 text-center">
                    <p className="text-xs text-[#8b929a]">No active users in this role.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {filteredUsers.map((u) => {
                      const isSelf = u.email?.toLowerCase() === user?.email?.toLowerCase();
                      const isConfirming = confirmId === u.id;
                      return (
                        <div
                          key={u.id}
                          className={`rounded-xl border p-3 transition ${
                            isConfirming
                              ? 'border-red-500/40 bg-red-500/5'
                              : 'border-[#2b3038] bg-[#161b22]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#f1f3f5] truncate">
                                {u.full_name} {isSelf && <span className="text-[10px] text-[#8b929a]">(You)</span>}
                              </p>
                              <p className="text-xs text-[#8b929a] truncate">{u.email}</p>
                              <span className="mt-1 inline-block rounded-full bg-[#34d399]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#34d399]">
                                {u.role}
                              </span>
                            </div>
                            {!isSelf && !isConfirming && (
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => setConfirmId(u.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-400 hover:bg-red-500/20 disabled:opacity-50 transition shrink-0"
                                title="Remove access"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove
                              </button>
                            )}
                          </div>

                          {isConfirming && (
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-red-500/20 pt-2.5">
                              <p className="text-[11px] text-red-300">
                                Remove access for <span className="font-semibold">{u.full_name}</span>?
                              </p>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyId === u.id}
                                  onClick={() => setConfirmId(null)}
                                  className="rounded-lg border border-[#2b3038] bg-[#161b22] px-2.5 py-1 text-[11px] font-medium text-[#e6edf3] hover:bg-white/5 disabled:opacity-50 transition"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === u.id}
                                  onClick={() => handleRevoke(u)}
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-red-500 disabled:opacity-50 transition"
                                >
                                  {busyId === u.id ? 'Removing...' : 'Confirm'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}