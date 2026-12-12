import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, AlertCircle, CheckCircle2, Clock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const ROLE_ACCOUNTS = [
  { key: 'admin', label: 'Admin', email: 'admin@si.in' },
  { key: 'manager', label: 'Manager', email: 'manager@si.in' },
  { key: 'staff', label: 'Staff', email: 'staff@si.in' },
];

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'pending'
  const [roleKey, setRoleKey] = useState('admin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('admin@si.in');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [creditsOpen, setCreditsOpen] = useState(false);

  const [pendingInfo, setPendingInfo] = useState({ email: '', role: 'staff' });

  // Real-time polling while user waits for Admin approval
  useEffect(() => {
    if (mode !== 'pending' || !pendingInfo.email) return;

    const checkStatus = async () => {
      try {
        const { data } = await api.get('/api/auth/status', {
          params: { email: pendingInfo.email },
        });
        if (data.status === 'approved') {
          setRoleKey(data.role || pendingInfo.role);
          setEmail(pendingInfo.email);
          setPassword('');
          setError('');
          setNotice('Account approved! Enter your password below to sign in.');
          setMode('login');
        } else if (data.status === 'rejected') {
          setNotice('');
          setError('Your access request was declined by an administrator.');
          setMode('login');
        }
      } catch {
        // keep polling silently on transient errors
      }
    };

    const interval = setInterval(checkStatus, 3000);
    return () => clearInterval(interval);
  }, [mode, pendingInfo]);

  const selectRole = (key) => {
    setRoleKey(key);
    setError('');
    setNotice('');
    if (mode === 'login') {
      const match = ROLE_ACCOUNTS.find((r) => r.key === key);
      if (match) setEmail(match.email);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    setPassword('');
    setConfirmPassword('');
    if (nextMode === 'register') {
      setEmail('');
      setFullName('');
    } else if (nextMode === 'login') {
      const match = ROLE_ACCOUNTS.find((r) => r.key === roleKey);
      if (match) setEmail(match.email);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (mode === 'register') {
      if (!fullName.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      try {
        await register(fullName.trim(), email.trim(), password, roleKey);
        setPendingInfo({ email: email.trim().toLowerCase(), role: roleKey });
        setMode('pending');
      } catch (err) {
        setError(err?.response?.data?.detail || 'Could not submit registration request.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err?.response?.data?.detail || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen w-full flex items-center justify-center overflow-hidden px-4 py-10"
      style={{ background: 'linear-gradient(155deg, #f9f5ee 0%, #f3ece0 52%, #efe5d5 100%)' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full opacity-60"
        style={{ background: 'radial-gradient(circle, #eadbc3 0%, rgba(234,219,195,0) 70%)' }}
      />

      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        className="pointer-events-none absolute -left-28 -bottom-28 h-[420px] w-[420px] opacity-[0.16] text-stone-700"
        fill="none"
      >
        <circle cx="300" cy="300" r="240" stroke="currentColor" strokeWidth="1" />
        <circle cx="300" cy="300" r="185" stroke="currentColor" strokeWidth="1" />
        <circle cx="300" cy="300" r="130" stroke="currentColor" strokeWidth="1" />
      </svg>

      <div className="relative z-10 w-full max-w-[408px] animate-strata-in">
        <div className="text-center mb-7">
          <img
            src="/favicon.svg"
            alt="Strata logo"
            className="h-11 w-11 rounded-xl shadow-[0_8px_20px_rgba(28,25,23,0.18)] mx-auto mb-4"
          />
          <h1 className="text-[19px] font-semibold tracking-tight text-stone-900 leading-snug">
            Strata <span className="font-normal text-stone-400">—</span> Smart Inventory &amp; Sales Forecasting System
          </h1>
          <p className="mt-2 text-sm text-stone-500">
            {mode === 'login' && 'Sign in to continue to your workspace.'}
            {mode === 'register' && 'Request access for your role.'}
            {mode === 'pending' && 'Awaiting administrator verification.'}
          </p>
        </div>

        <div
          className="rounded-2xl border border-stone-200/90 p-6 sm:p-7 backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(255, 253, 249, 0.88)',
            boxShadow: '0 18px 45px rgba(68, 56, 42, 0.09), 0 1px 2px rgba(28, 25, 23, 0.04)',
          }}
        >
          {mode === 'pending' ? (
            <div className="text-center py-4 space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Clock className="h-6 w-6 animate-pulse" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-stone-900">Waiting for Admin Approval</h2>
                <p className="mt-2 text-xs text-stone-600 leading-relaxed">
                  Your request for <span className="font-semibold uppercase">{pendingInfo.role}</span> access using{' '}
                  <span className="font-semibold">{pendingInfo.email}</span> has been sent to the Admin.
                </p>
                <p className="mt-2 text-[11px] text-stone-400">
                  Stay on this page — you will be redirected automatically as soon as you are approved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-xs font-medium text-stone-500 hover:text-stone-900 underline underline-offset-4 transition"
              >
                Back to Sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-200/55 p-1 mb-2">
                {ROLE_ACCOUNTS.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => selectRole(r.key)}
                    className={`rounded-lg py-1.5 text-xs font-medium transition ${
                      roleKey === r.key
                        ? 'bg-white text-stone-900 shadow-sm'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              {notice && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{notice}</span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Full name</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="strata-input"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@si.in"
                  className="strata-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Min. 6 characters' : 'Enter your password'}
                    className="strata-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">Confirm password</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="strata-input"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 mt-2 inline-flex items-center justify-center gap-2 rounded-full bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading
                  ? mode === 'register'
                    ? 'Submitting...'
                    : 'Signing in...'
                  : mode === 'register'
                  ? 'Request Account'
                  : 'Sign in'}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>

              <div className="pt-2 text-center">
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-xs font-medium text-stone-500 hover:text-stone-900 transition"
                  >
                    New user? <span className="underline underline-offset-4">Create account</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-xs font-medium text-stone-500 hover:text-stone-900 transition"
                  >
                    Already have an account? <span className="underline underline-offset-4">Sign in</span>
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setCreditsOpen(true)}
            className="text-[11px] text-stone-400/70 hover:text-stone-600 transition tracking-wide"
          >
            Strata v1.0
          </button>
        </div>
      </div>

      {creditsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/30 backdrop-blur-[2px] p-4"
          onClick={() => setCreditsOpen(false)}
        >
          <div className="strata-card w-full max-w-sm p-6 animate-strata-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-stone-900">Built by Team Strata</h2>
                <p className="text-xs text-stone-400 mt-0.5">Smart Inventory &amp; Sales Forecasting</p>
              </div>
              <button
                type="button"
                onClick={() => setCreditsOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Aryavardhan, Devansh, Yuvraj, and Akshat.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}