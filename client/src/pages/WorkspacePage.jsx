import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  GitCompareArrows,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client.js';
import { AgentTimeline } from '../components/AgentTimeline.jsx';
import { DemoBadge, StatusPill, formatRelativeTime } from '../components/StatusPill.jsx';

export function WorkspacePage({ onRefreshNotifications }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  async function loadWorkspace() {
    try {
      setLoading(true);
      setError('');
      const res = await api.dashboard();
      setData(res);
      onRefreshNotifications?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadWorkspace();
  }, []);

  async function handleRunScan() {
    try {
      setScanning(true);
      const res = await api.scanMatches();
      setBanner(
        `Matching Agent sweep completed: ${res.totalQualified} qualified pair(s), ${res.newMatchesCount} new match(es) discovered.`
      );
      await loadWorkspace();
    } catch (err) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  }

  async function handleResetDemo() {
    try {
      setResetting(true);
      await api.resetDemo();
      setBanner('Campus demonstration dataset restored to initial state.');
      await loadWorkspace();
    } catch (err) {
      setError(err.message);
    } finally {
      setResetting(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-16">
        <div className="h-8 w-64 bg-[#EFECE4] animate-pulse" />
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-28 bg-white border border-[#E5E2D9] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const metrics = data?.metrics || {};

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 lg:py-14 space-y-12 animate-reveal">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E5E2D9]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
              INVESTIGATION WORKSPACE
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-mono-code border rounded-full ${
                data?.aiAvailable
                  ? 'bg-[#ECFDF5] text-[#047857] border-[#B7F0D6]'
                  : 'bg-[#FEF6EC] text-[#B45309] border-[#FDE6BA]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {data?.aiAvailable
                ? 'Gemini Vision Connected'
                : 'Vision Fallback Mode (No API Key)'}
            </span>
          </div>
          <h1 className="mt-2.5 text-[34px] sm:text-[40px] leading-[1.1] font-semibold tracking-[-0.025em] text-[#151514]">
            Active Cases &amp;{' '}
            <span className="font-editorial italic font-normal">Orchestrator Feed</span>
          </h1>
          <p className="mt-2 text-[15px] text-[#5C5B57] max-w-[620px]">
            Live operational overview of campus reports, reverse-discovery pairings, confidential
            ownership checks, and verified agent executions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRunScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-white border border-[#D8D4C9] text-[#151514] hover:border-[#151514] disabled:opacity-60 rounded-sm transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            {scanning ? 'Scanning...' : 'Run Discovery Sweep'}
          </button>
          <button
            type="button"
            onClick={handleResetDemo}
            disabled={resetting}
            className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-medium bg-white border border-[#D8D4C9] text-[#5C5B57] hover:text-[#151514] hover:border-[#151514] disabled:opacity-60 rounded-sm transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
          <Link
            to="/report/found"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium bg-[#151514] text-[#FAF9F6] hover:bg-[#1D4ED8] rounded-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Report
          </Link>
        </div>
      </div>

      {banner && (
        <div className="px-4 py-3 bg-[#EFF4FF] border border-[#C7D7FE] text-[13px] text-[#1D4ED8] flex items-center justify-between gap-4">
          <span>{banner}</span>
          <button
            type="button"
            onClick={() => setBanner('')}
            className="text-xs font-mono-code underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Real Application Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E5E2D9] p-5">
          <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#8C8A83]">
            Lost Reports
          </p>
          <p className="mt-3 text-[32px] font-semibold tabular-nums text-[#151514]">
            {metrics.lostCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E5E2D9] p-5">
          <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#8C8A83]">
            Found Reports
          </p>
          <p className="mt-3 text-[32px] font-semibold tabular-nums text-[#151514]">
            {metrics.foundCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E5E2D9] p-5">
          <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8]">
            Potential Matches
          </p>
          <p className="mt-3 text-[32px] font-semibold tabular-nums text-[#1D4ED8]">
            {metrics.matchesCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E5E2D9] p-5">
          <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#B45309]">
            Pending Verification
          </p>
          <p className="mt-3 text-[32px] font-semibold tabular-nums text-[#151514]">
            {metrics.pendingVerificationsCount ?? 0}
          </p>
        </div>
        <div className="bg-white border border-[#E5E2D9] p-5">
          <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#047857]">
            Recovered Items
          </p>
          <p className="mt-3 text-[32px] font-semibold tabular-nums text-[#151514]">
            {metrics.recoveredCount ?? 0}
          </p>
        </div>
      </div>

      {/* Main Split: Recent Investigations & Agent Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-semibold text-[#151514]">Recent Investigations</h2>
            <Link
              to="/matches"
              className="text-[13px] font-medium text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
            >
              All Matches <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {data?.recentMatches?.length === 0 ? (
            <div className="bg-white border border-[#E5E2D9] p-10 text-center">
              <GitCompareArrows className="w-6 h-6 mx-auto text-[#8C8A83]" />
              <p className="mt-3 text-sm text-[#5C5B57]">
                No matches discovered yet. Submit a lost and found report or run a discovery sweep.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {data.recentMatches.map((match) => (
                <Link
                  key={match.id}
                  to={`/investigations/${match.id}`}
                  className="block bg-white border border-[#E5E2D9] hover:border-[#151514] hover-lift p-5 group"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#F1EFE9]">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-mono-code text-[#8C8A83]">{match.id}</span>
                      <StatusPill status={match.status} />
                      {match.isDemo && <DemoBadge />}
                    </div>
                    <span className="text-[13px] font-mono-code font-semibold text-[#1D4ED8]">
                      {match.score}% · {match.confidenceTier}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div className="flex items-center gap-3.5">
                      {match.lostReport?.imageUrl && (
                        <img
                          src={match.lostReport.imageUrl}
                          alt={match.lostReport.title}
                          className="w-14 h-14 object-contain bg-[#FAF9F6] border border-[#E5E2D9] p-1 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[10px] font-mono-code uppercase text-[#9F1239]">
                          Lost Report
                        </p>
                        <p className="text-[14px] font-medium text-[#151514] truncate">
                          {match.lostReport?.title}
                        </p>
                        <p className="text-[12px] text-[#5C5B57] truncate">
                          {match.lostReport?.locationName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3.5">
                      {match.foundReport?.imageUrl && (
                        <img
                          src={match.foundReport.imageUrl}
                          alt={match.foundReport.title}
                          className="w-14 h-14 object-contain bg-[#FAF9F6] border border-[#E5E2D9] p-1 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-[10px] font-mono-code uppercase text-[#1D4ED8]">
                          Found Report
                        </p>
                        <p className="text-[14px] font-medium text-[#151514] truncate">
                          {match.foundReport?.title}
                        </p>
                        <p className="text-[12px] text-[#5C5B57] truncate">
                          {match.foundReport?.locationName}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3.5 text-[13px] text-[#5C5B57] line-clamp-2">
                    {match.explanation}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right column: Notifications & Agent Activity */}
        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-semibold text-[#151514]">Recent Alerts</h2>
              <Link
                to="/notifications"
                className="text-[13px] font-medium text-[#1D4ED8] hover:underline"
              >
                View Inbox
              </Link>
            </div>
            <div className="bg-white border border-[#E5E2D9] divide-y divide-[#E5E2D9]">
              {data?.recentNotifications?.slice(0, 4).map((n) => (
                <Link
                  key={n.id}
                  to={n.relatedMatchId ? `/investigations/${n.relatedMatchId}` : '/notifications'}
                  className="block p-4 hover:bg-[#FAF9F6] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#151514] flex items-center gap-2">
                      {!n.isRead && <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />}
                      {n.title}
                    </span>
                    <span className="text-[11px] font-mono-code text-[#8C8A83] shrink-0">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#5C5B57] line-clamp-2">{n.message}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-semibold text-[#151514]">Live Agent Activity</h2>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-code text-[#8C8A83]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] animate-pulse" />
                ORCHESTRATOR LOG
              </span>
            </div>
            <AgentTimeline runs={data?.recentAgentRuns?.slice(0, 6) || []} compact />
          </div>
        </div>
      </div>
    </div>
  );
}
