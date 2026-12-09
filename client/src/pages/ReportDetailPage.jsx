import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  MapPin,
  RefreshCw,
  Save,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { DemoBadge, StatusPill, formatExactTime } from '../components/StatusPill.jsx';

const CATEGORIES = [
  'Backpack & Bags',
  'Drinkware',
  'Wallets & Cards',
  'Audio & Tech',
  'Notebooks & Stationery',
  'ID & Badges',
  'Keys',
  'Clothing & Eyewear',
  'Other',
];

export function ReportDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [saving, setSaving] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);

  const [editForm, setEditForm] = useState({
    category: '',
    primaryColor: '',
    brand: '',
    material: '',
    shape: '',
    distinctiveFeatures: '',
  });

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getReport(id);
      setData(res);
      const r = res.report;
      setEditForm({
        category: r.category,
        primaryColor: r.primaryColor || '',
        brand: r.brand || '',
        material: r.material || '',
        shape: r.shape || '',
        distinctiveFeatures: (r.distinctiveFeatures || []).join(', '),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  const report = data?.report;
  const canEdit =
    user &&
    report &&
    (report.ownerUserId === user.id || user.role === 'coordinator');

  async function handleSaveTraits(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setBanner('');
    try {
      const res = await api.updateReportAnalysis(id, {
        ...editForm,
        distinctiveFeatures: editForm.distinctiveFeatures
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setBanner(
        `Visual attributes updated and Matching Agent re-scanned (${res.scan?.newMatchesCount || 0} new match(es)).`
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleReanalyze() {
    setReanalyzing(true);
    setError('');
    setBanner('');
    try {
      const res = await api.reanalyzeReport(id);
      setBanner(
        res.vision?.aiAvailable
          ? `Gemini Vision (${res.vision.modelUsed}) updated this report's visual features.`
          : res.vision?.extracted?.confidenceNote || 'Ran fallback inspection.'
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setReanalyzing(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="max-w-[1160px] mx-auto px-6 py-16">
        <div className="h-8 w-64 bg-[#EFECE4] animate-pulse" />
        <div className="mt-6 h-80 bg-white border border-[#E5E2D9] animate-pulse" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="max-w-[900px] mx-auto px-6 py-16 text-center">
        <p className="text-[#B91C1C] font-medium">{error}</p>
        <Link to="/browse" className="mt-4 inline-block text-sm text-[#1D4ED8] underline">
          Back to Browse
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-10 lg:py-14 space-y-10 animate-reveal">
      <div className="space-y-4 pb-8 border-b border-[#E5E2D9]">
        <Link
          to="/browse"
          className="inline-flex items-center gap-1.5 text-[13px] text-[#5C5B57] hover:text-[#151514]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Browse
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[12px] font-mono-code text-[#1D4ED8]">{report.id}</span>
          <StatusPill status={report.type} />
          <StatusPill status={report.status} />
          {report.isDemo && <DemoBadge />}
        </div>
        <h1 className="text-[32px] sm:text-[38px] font-semibold tracking-[-0.025em] text-[#151514]">
          {report.title}
        </h1>
      </div>

      {banner && (
        <div className="px-4 py-3 bg-[#EFF4FF] border border-[#C7D7FE] text-[13px] text-[#1D4ED8]">
          {banner}
        </div>
      )}
      {error && (
        <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 bg-white border border-[#E5E2D9] p-6 space-y-5">
          <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-4 flex items-center justify-center">
            {report.imageUrl ? (
              <img
                src={report.imageUrl}
                alt={report.title}
                className="max-h-72 object-contain"
              />
            ) : (
              <span className="py-20 text-xs font-mono-code text-[#8C8A83]">
                No Photograph Uploaded
              </span>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-[14px] text-[#353431] leading-relaxed">{report.description}</p>
            <div className="pt-3 grid grid-cols-2 gap-3 text-[13px] border-t border-[#F1EFE9]">
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">LOCATION</p>
                <p className="font-medium text-[#151514] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#8C8A83]" />
                  {report.locationName}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">EVENT TIME</p>
                <p className="font-medium text-[#151514]">{formatExactTime(report.eventTime)}</p>
              </div>
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">REPORTER</p>
                <p className="font-medium text-[#151514]">
                  {report.reporterName} ({report.reporterContactMasked})
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">ANALYSIS SOURCE</p>
                <p className="font-mono-code text-[12px] text-[#1D4ED8]">{report.analysisSource}</p>
              </div>
            </div>
          </div>

          {report.hasPrivateClues && (
            <div className="p-3.5 bg-[#EFF4FF] border border-[#C7D7FE] text-[12px] text-[#1D4ED8] flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                {report.privateClueCount} private ownership clue(s) are sealed and hidden from public
                view.
              </span>
            </div>
          )}
        </div>

        {/* Right: Edit / Re-analyze Traits & Linked Matches */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-[#E5E2D9] p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-semibold text-[#151514] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1D4ED8]" /> Structured Visual Traits
              </h2>
              {canEdit && report.imageUrl && (
                <button
                  type="button"
                  onClick={handleReanalyze}
                  disabled={reanalyzing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border border-[#D8D4C9] bg-[#FAF9F6] hover:border-[#151514] rounded-sm cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${reanalyzing ? 'animate-spin' : ''}`} />
                  {reanalyzing ? 'Analyzing...' : 'Re-run Vision AI'}
                </button>
              )}
            </div>

            {canEdit ? (
              <form onSubmit={handleSaveTraits} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">
                      Category
                    </label>
                    <select
                      value={editForm.category}
                      onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                      className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">
                      Primary Color
                    </label>
                    <input
                      type="text"
                      value={editForm.primaryColor}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, primaryColor: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">
                      Brand
                    </label>
                    <input
                      type="text"
                      value={editForm.brand}
                      onChange={(e) => setEditForm((p) => ({ ...p, brand: e.target.value }))}
                      className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">
                      Material
                    </label>
                    <input
                      type="text"
                      value={editForm.material}
                      onChange={(e) => setEditForm((p) => ({ ...p, material: e.target.value }))}
                      className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">
                    Distinctive Features (comma separated)
                  </label>
                  <input
                    type="text"
                    value={editForm.distinctiveFeatures}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, distinctiveFeatures: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Updating & Re-Scanning...' : 'Save Corrections & Re-Scan Matches'}
                </button>
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <p className="text-[11px] font-mono-code text-[#8C8A83]">CATEGORY</p>
                  <p className="font-medium text-[#151514]">{report.category}</p>
                </div>
                <div>
                  <p className="text-[11px] font-mono-code text-[#8C8A83]">PRIMARY COLOR</p>
                  <p className="font-medium text-[#151514]">{report.primaryColor || '—'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-mono-code text-[#8C8A83]">BRAND</p>
                  <p className="font-medium text-[#151514]">{report.brand || '—'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-mono-code text-[#8C8A83]">MATERIAL</p>
                  <p className="font-medium text-[#151514]">{report.material || '—'}</p>
                </div>
                <div className="col-span-2 pt-2">
                  <p className="text-[11px] font-mono-code text-[#8C8A83] mb-1.5">
                    DISTINCTIVE FEATURES
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(report.distinctiveFeatures || []).map((f, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 text-[11px] bg-[#FAF9F6] border border-[#E5E2D9]"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E5E2D9] p-6 space-y-4">
            <h2 className="text-[18px] font-semibold text-[#151514]">
              Discovered Candidate Matches ({data.matches?.length || 0})
            </h2>
            {!data.matches?.length ? (
              <p className="text-[13px] text-[#5C5B57]">
                No matches have crossed the similarity threshold for this report yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.matches.map((m) => (
                  <Link
                    key={m.id}
                    to={`/investigations/${m.id}`}
                    className="block p-4 bg-[#FAF9F6] border border-[#E5E2D9] hover:border-[#151514]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-mono-code font-semibold text-[#1D4ED8]">
                        {m.score}% · {m.confidenceTier}
                      </span>
                      <StatusPill status={m.status} />
                    </div>
                    <p className="mt-1 text-[14px] font-medium text-[#151514] flex items-center justify-between">
                      <span>
                        {report.type === 'lost' ? m.foundReport?.title : m.lostReport?.title}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#8C8A83]" />
                    </p>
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
