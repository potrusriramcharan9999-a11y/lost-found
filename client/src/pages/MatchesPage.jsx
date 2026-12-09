import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from '../api/client.js';
import { DemoBadge, StatusPill } from '../components/StatusPill.jsx';

export function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [tierFilter, setTierFilter] = useState('all');

  const loadMatches = useCallback(async (tier) => {
    setLoading(true);
    try {
      const res = await api.getMatches({ tier });
      setMatches(res.matches || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches(tierFilter);
  }, [tierFilter, loadMatches]);

  async function handleScan() {
    setScanning(true);
    try {
      await api.scanMatches();
      await loadMatches(tierFilter);
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 lg:py-14 space-y-8 animate-reveal">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E2D9]">
        <div>
          <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
            INTELLIGENT MATCHING ENGINE
          </span>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.025em] text-[#151514]">
            Potential Matches &amp;{' '}
            <span className="font-editorial italic font-normal">Reverse Discovery</span>
          </h1>
          <p className="mt-1.5 text-[15px] text-[#5C5B57] max-w-[650px]">
            Candidate pairs scored transparently across category, color, description, location,
            time, and brand. Scores indicate similarity — ownership always requires verification.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="px-3.5 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="all">All Confidence Tiers</option>
            <option value="High">High Confidence</option>
            <option value="Moderate">Moderate Confidence</option>
            <option value="Low">Low Confidence</option>
          </select>
          <button
            type="button"
            onClick={handleScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-[#151514] text-[#FAF9F6] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-sm cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning...' : 'Re-Scan Pairs'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 bg-white border border-[#E5E2D9] animate-pulse" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-white border border-[#E5E2D9] p-12 text-center">
          <p className="text-[15px] text-[#5C5B57]">No candidate matches found for this filter.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((m) => (
            <div
              key={m.id}
              className="bg-white border border-[#E5E2D9] hover:border-[#151514] hover-lift p-6 group"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1EFE9]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[12px] font-mono-code font-medium text-[#151514]">
                    {m.id}
                  </span>
                  <StatusPill status={m.status} />
                  <span className="text-[11px] font-mono-code px-2 py-0.5 bg-[#FAF9F6] border border-[#E5E2D9] text-[#5C5B57]">
                    {m.discoveredDirection === 'found_to_lost'
                      ? 'Reverse Discovery (Found → Lost)'
                      : 'Proactive Scan (Lost → Found)'}
                  </span>
                  {m.isDemo && <DemoBadge />}
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`text-[15px] font-mono-code font-semibold tabular-nums ${
                      m.confidenceTier === 'High'
                        ? 'text-[#1D4ED8]'
                        : m.confidenceTier === 'Moderate'
                          ? 'text-[#B45309]'
                          : 'text-[#5C5B57]'
                    }`}
                  >
                    {m.score}% · {m.confidenceTier}
                  </span>
                  <Link
                    to={`/investigations/${m.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-[#151514] text-[#FAF9F6] hover:bg-[#1D4ED8] rounded-sm transition-colors"
                  >
                    Open Investigation <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E2D9] flex items-center gap-3.5">
                    {m.lostReport?.imageUrl && (
                      <img
                        src={m.lostReport.imageUrl}
                        alt={m.lostReport.title}
                        className="w-16 h-16 object-contain bg-white border border-[#E5E2D9] p-1 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono-code uppercase text-[#9F1239]">
                        Lost · {m.lostReport?.id}
                      </span>
                      <p className="text-[14px] font-semibold text-[#151514] truncate">
                        {m.lostReport?.title}
                      </p>
                      <p className="text-[12px] text-[#5C5B57] truncate">
                        {m.lostReport?.locationName}
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#FAF9F6] border border-[#E5E2D9] flex items-center gap-3.5">
                    {m.foundReport?.imageUrl && (
                      <img
                        src={m.foundReport.imageUrl}
                        alt={m.foundReport.title}
                        className="w-16 h-16 object-contain bg-white border border-[#E5E2D9] p-1 shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono-code uppercase text-[#1D4ED8]">
                        Found · {m.foundReport?.id}
                      </span>
                      <p className="text-[14px] font-semibold text-[#151514] truncate">
                        {m.foundReport?.title}
                      </p>
                      <p className="text-[12px] text-[#5C5B57] truncate">
                        {m.foundReport?.locationName}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-2.5 text-[12px]">
                  {m.matchingCharacteristics?.slice(0, 2).map((c, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-[#047857]">
                      <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{c}</span>
                    </div>
                  ))}
                  {m.conflictingCharacteristics?.slice(0, 2).map((c, idx) => (
                    <div key={idx} className="flex items-start gap-2 text-[#B45309]">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      <span>{c}</span>
                    </div>
                  ))}
                  <p className="text-[#5C5B57] pt-1 leading-relaxed">{m.explanation}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
