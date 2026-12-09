import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, LogOut, Shield, User } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { StatusPill, formatRelativeTime } from '../components/StatusPill.jsx';

export function ProfilePage() {
  const { user, logout, updateProfile } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState(user?.name || '');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    api
      .getProfileSummary()
      .then(setSummary)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user?.name]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    setError('');
    try {
      await updateProfile({
        name,
        ...(newPassword ? { newPassword } : {}),
      });
      setNewPassword('');
      setMsg('Profile updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-10 lg:py-14 space-y-10 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E5E2D9]">
        <div className="flex items-center gap-4">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              className="w-14 h-14 rounded-full border border-[#E5E2D9] object-cover"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#151514] text-[#FAF9F6] flex items-center justify-center text-lg font-semibold">
              {(user?.name || 'U').slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
              USER PROFILE · {user?.role?.toUpperCase()}
            </span>
            <h1 className="mt-1 text-[30px] font-semibold text-[#151514]">{user?.name}</h1>
            <p className="text-[14px] text-[#5C5B57] font-mono-code">{user?.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-white border border-[#D8D4C9] text-[#5C5B57] hover:text-[#151514] hover:border-[#151514] rounded-sm cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>

      {msg && (
        <div className="px-4 py-3 bg-[#ECFDF5] border border-[#B7F0D6] text-[13px] text-[#047857] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Account Settings */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-4 bg-white border border-[#E5E2D9] p-6 space-y-4 h-fit"
        >
          <h2 className="text-[18px] font-semibold text-[#151514] flex items-center gap-2">
            <User className="w-4 h-4 text-[#1D4ED8]" /> Account Details
          </h2>
          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1">
              New Password (optional)
            </label>
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current"
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            />
          </div>
          <div className="text-[11px] font-mono-code text-[#8C8A83] pt-1">
            Auth provider: {user?.authProvider === 'google' ? 'Google OAuth' : 'Email & Password'}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Owned Reports & Verifications */}
        <div className="lg:col-span-8 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-semibold text-[#151514]">
                My Reports ({summary?.reports?.length || 0})
              </h2>
              <Link
                to="/report/lost"
                className="text-[13px] font-medium text-[#1D4ED8] hover:underline"
              >
                + File New Report
              </Link>
            </div>
            {loading ? (
              <div className="h-32 bg-white border border-[#E5E2D9] animate-pulse" />
            ) : !summary?.reports?.length ? (
              <div className="bg-white border border-[#E5E2D9] p-8 text-center text-[14px] text-[#5C5B57]">
                You haven&apos;t filed any lost or found reports yet.
              </div>
            ) : (
              <div className="bg-white border border-[#E5E2D9] divide-y divide-[#E5E2D9]">
                {summary.reports.map((r) => (
                  <Link
                    key={r.id}
                    to={`/reports/${r.id}`}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-[#FAF9F6] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono-code text-[#8C8A83]">{r.id}</span>
                        <StatusPill status={r.type} />
                        <StatusPill status={r.status} />
                      </div>
                      <p className="mt-1 text-[15px] font-medium text-[#151514] truncate">
                        {r.title}
                      </p>
                      <p className="text-[12px] text-[#5C5B57]">
                        {r.locationName} · {formatRelativeTime(r.createdAt)}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#8C8A83] shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h2 className="text-[20px] font-semibold text-[#151514]">
              My Verification Claims ({summary?.verifications?.length || 0})
            </h2>
            {!summary?.verifications?.length ? (
              <div className="bg-white border border-[#E5E2D9] p-8 text-center text-[14px] text-[#5C5B57]">
                No ownership verification claims started under this account yet.
              </div>
            ) : (
              <div className="bg-white border border-[#E5E2D9] divide-y divide-[#E5E2D9]">
                {summary.verifications.map((v) => (
                  <Link
                    key={v.id}
                    to="/verification"
                    className="p-4 flex items-center justify-between gap-4 hover:bg-[#FAF9F6]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono-code text-[#8C8A83]">{v.id}</span>
                        <StatusPill status={v.status} />
                      </div>
                      <p className="mt-1 text-[14px] font-medium text-[#151514]">
                        {v.match?.lostReport?.title || `Match ${v.matchId}`}
                      </p>
                    </div>
                    <Shield className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
