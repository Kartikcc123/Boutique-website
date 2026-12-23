import React, { useEffect, useState } from 'react';
import { ArrowLeft, Database, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest, setAdminToken } from '../../lib/api';
import type { AdminUserPublic } from '../../types/commerce';

interface AdminAuthGateProps {
  brandName: string;
  onAuthenticated: (user: AdminUserPublic, permissions: string[]) => void;
  onBackToStore: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  brandName,
  onAuthenticated,
  onBackToStore,
}) => {
  const [checking, setChecking] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [databaseMode, setDatabaseMode] = useState<'mongodb' | 'local-store'>('local-store');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<{ needsSetup: boolean; databaseMode: 'mongodb' | 'local-store' }>('/api/auth/admin/status')
      .then((res) => {
        if (!active) return;
        setNeedsSetup(res.needsSetup);
        setDatabaseMode(res.databaseMode);
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const endpoint = needsSetup ? '/api/auth/admin/setup' : '/api/auth/admin/login';
      const body = needsSetup ? { name, email, password } : { email, password };
      const res = await apiRequest<{
        token: string;
        user: AdminUserPublic;
        permissions: string[];
      }>(endpoint, { method: 'POST', body });
      setAdminToken(res.token);
      onAuthenticated(res.user, res.permissions);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#F7F6F3] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1C1917]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#1C1917] flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-md bg-white border border-[#E5DFD3] p-8 sm:p-10 space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#6B655E] hover:text-[#1C1917] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Storefront
          </button>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-data text-[#6B655E]">
            <Database className="w-3.5 h-3.5" />
            {databaseMode === 'mongodb' ? 'MongoDB Atlas' : 'Local Preview DB'}
          </span>
        </div>

        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#A68A5B]">
            {brandName} · Super Admin Control
          </p>
          <h1 className="font-display text-3xl mt-1.5">
            {needsSetup ? 'Claim Super Admin Account' : 'Sign In to Admin Studio'}
          </h1>
          <p className="text-xs text-[#6B655E] mt-2 leading-relaxed">
            {needsSetup
              ? 'First-run setup: create your owner Super Admin credentials to unlock the Website Builder, Theme Editor, CRM, and AI Studio.'
              : 'Authenticate with your staff credentials. Sessions are verified with server-side scrypt hashing and in-memory JWTs.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <div>
              <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5 text-[#57534E]">
                Owner Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Claire Valen"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5DFD3] outline-none focus:border-[#1C1917]"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5 text-[#57534E]">
              Admin Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@maisonvalen.com"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5DFD3] outline-none focus:border-[#1C1917]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-[0.14em] mb-1.5 text-[#57534E]">
              Password {needsSetup && '(8+ characters)'}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5DFD3] outline-none focus:border-[#1C1917]"
            />
          </div>

          {error && (
            <div className="p-3 text-xs bg-red-50 border border-red-200 text-red-800">{error}</div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-[#141210] text-[#FBF9F5] text-xs uppercase tracking-[0.18em] flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : needsSetup ? (
              <ShieldCheck className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            {needsSetup ? 'Initialize Super Admin' : 'Enter Admin Panel'}
          </button>
        </form>
      </div>
    </div>
  );
};
