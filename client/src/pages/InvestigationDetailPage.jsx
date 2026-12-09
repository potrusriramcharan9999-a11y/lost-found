import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, MapPin } from 'lucide-react';
import { api } from '../api/client.js';
import { AgentTimeline } from '../components/AgentTimeline.jsx';
import { AlertBanner } from '../components/FeedbackBanner.jsx';
import { RecoveryStepper } from '../components/RecoveryStepper.jsx';
import { DemoBadge, StatusPill, formatExactTime } from '../components/StatusPill.jsx';
import {
  MatchBreakdownPanel,
  WorkflowActionPanel,
} from '../components/investigation/InvestigationPanels.jsx';

/**
 * Full investigation dossier comparing lost/found reports, scoring signals, timeline, and workflow controls.
 */
export function InvestigationDetailPage({ onRefreshNotifications }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [claimantName, setClaimantName] = useState('');
  const [claimantContact, setClaimantContact] = useState('');
  const [startingVer, setStartingVer] = useState(false);

  const [handoverLocation, setHandoverLocation] = useState('Main Library Circulation Desk');
  const [handoverTime, setHandoverTime] = useState('Tomorrow, 2:00 PM');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getMatch(id);
      setDetail(res);
      if (res.match?.lostReport?.reporterName) {
        setClaimantName((prev) => prev || res.match.lostReport.reporterName);
      }
      onRefreshNotifications?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id, onRefreshNotifications]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleStartVerification(e) {
    e.preventDefault();
    setStartingVer(true);
    setError('');
    try {
      await api.startVerification({ matchId: id, claimantName, claimantContact });
      navigate('/verification');
    } catch (err) {
      setError(err.message);
    } finally {
      setStartingVer(false);
    }
  }

  async function handleArrangeHandover(e) {
    e.preventDefault();
    setBusyAction(true);
    setError('');
    try {
      const evt = await api.arrangeHandover(id, {
        handoverLocation,
        handoverTime,
        notes: handoverNotes,
      });
      setActionMsg(
        `Handover arranged at ${evt.handoverLocation}. Confirmation code: ${evt.handoverCode}`
      );
      await loadDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleCompleteRecovery() {
    setBusyAction(true);
    setError('');
    try {
      await api.completeRecovery(id, 'Owner confirmed physical handover and item condition.');
      setActionMsg('Case marked as Recovered. Both lost and found reports are now closed.');
      await loadDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  if (loading && !detail) {
    return (
      <div className="max-w-[1280px] mx-auto px-6 py-16 space-y-6">
        <div className="h-8 w-72 bg-[#EFECE4] animate-pulse" />
        <div className="h-72 bg-white border border-[#E5E2D9] animate-pulse" />
      </div>
    );
  }

  if (error && !detail) {
    return (
      <div className="max-w-[900px] mx-auto px-6 py-16">
        <div className="bg-white border border-[#FECACA] p-8 text-center">
          <p className="text-[#B91C1C] font-medium">{error}</p>
          <Link to="/matches" className="mt-4 inline-block text-sm text-[#1D4ED8] underline">
            Return to Matches
          </Link>
        </div>
      </div>
    );
  }

  const { match, verifications = [], recoveryEvents = [], agentRuns = [] } = detail;
  const { lostReport, foundReport } = match;
  const effectiveStage = match.status === 'active' ? 'matched' : match.status;
  const latestVer = verifications[0];

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 lg:py-14 space-y-10 animate-reveal">
      <div className="space-y-5 pb-8 border-b border-[#E5E2D9]">
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-[13px] text-[#5C5B57] hover:text-[#151514]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Potential Matches
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[12px] font-mono-code text-[#1D4ED8]">
                INVESTIGATION · {match.id}
              </span>
              <StatusPill status={match.status} />
              {match.isDemo && <DemoBadge />}
            </div>
            <h1 className="mt-2 text-[32px] sm:text-[38px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#151514]">
              {lostReport?.title}
            </h1>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-mono-code uppercase text-[#8C8A83]">Match Score</p>
            <p className="text-[28px] font-mono-code font-semibold text-[#1D4ED8] tabular-nums">
              {match.score}%
            </p>
          </div>
        </div>

        <div className="pt-3">
          <RecoveryStepper currentStatus={match.status} />
        </div>
      </div>

      <AlertBanner tone="success" message={actionMsg} />
      <AlertBanner tone="error" message={error} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[
          { label: 'LOST ITEM REPORT', tone: 'text-[#9F1239]', item: lostReport },
          { label: 'FOUND ITEM REPORT', tone: 'text-[#1D4ED8]', item: foundReport },
        ].map(({ label, tone, item }) => (
          <div key={item.id} className="bg-white border border-[#E5E2D9] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-mono-code uppercase tracking-wider ${tone}`}>
                {label} · {item.id}
              </span>
              <span className="text-[12px] text-[#5C5B57]">{formatExactTime(item.eventTime)}</span>
            </div>

            <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-4 flex items-center justify-center">
              {item.imageUrl ? (
                <img src={item.imageUrl} alt={item.title} className="max-h-56 object-contain" />
              ) : (
                <span className="py-16 text-xs font-mono-code text-[#8C8A83]">
                  No Photograph Uploaded
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              <h2 className="text-[20px] font-semibold text-[#151514]">{item.title}</h2>
              <p className="text-[14px] text-[#5C5B57] leading-relaxed">{item.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#F1EFE9] text-[13px]">
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">CATEGORY</p>
                <p className="font-medium text-[#151514]">{item.category}</p>
              </div>
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">COLOR / BRAND</p>
                <p className="font-medium text-[#151514]">
                  {item.primaryColor || '—'} {item.brand ? `· ${item.brand}` : ''}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">LOCATION</p>
                <p className="font-medium text-[#151514] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#8C8A83] shrink-0" />
                  <span>{item.locationName}</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] font-mono-code text-[#8C8A83]">REPORTER</p>
                <p className="font-medium text-[#151514]">
                  {item.reporterName}{' '}
                  <span className="text-[11px] text-[#8C8A83]">({item.reporterContactMasked})</span>
                </p>
              </div>
            </div>

            {item.distinctiveFeatures?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {item.distinctiveFeatures.map((feat, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 text-[11px] bg-[#FAF9F6] border border-[#E5E2D9] text-[#353431]"
                  >
                    {feat}
                  </span>
                ))}
              </div>
            )}

            {item.type === 'found' && item.hasPrivateClues && (
              <div className="p-3 bg-[#EFF4FF] border border-[#C7D7FE] text-[12px] text-[#1D4ED8] flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {item.privateClueCount} confidential ownership clue(s) sealed by finder (hidden
                  from public).
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <MatchBreakdownPanel match={match} />
        <WorkflowActionPanel
          match={match}
          effectiveStage={effectiveStage}
          latestVer={latestVer}
          recoveryEvents={recoveryEvents}
          claimantName={claimantName}
          setClaimantName={setClaimantName}
          claimantContact={claimantContact}
          setClaimantContact={setClaimantContact}
          startingVer={startingVer}
          onStartVerification={handleStartVerification}
          handoverLocation={handoverLocation}
          setHandoverLocation={setHandoverLocation}
          handoverTime={handoverTime}
          setHandoverTime={setHandoverTime}
          handoverNotes={handoverNotes}
          setHandoverNotes={setHandoverNotes}
          busyAction={busyAction}
          onArrangeHandover={handleArrangeHandover}
          onCompleteRecovery={handleCompleteRecovery}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-[20px] font-semibold text-[#151514]">Investigation History</h2>
          <div className="bg-white border border-[#E5E2D9] divide-y divide-[#E5E2D9]">
            {recoveryEvents.map((ev) => (
              <div key={ev.id} className="p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <StatusPill status={ev.stage} />
                  <span className="text-[11px] font-mono-code text-[#8C8A83]">
                    {formatExactTime(ev.createdAt)}
                  </span>
                </div>
                <p className="text-[14px] font-medium text-[#151514] pt-1">{ev.title}</p>
                <p className="text-[12px] text-[#5C5B57]">{ev.notes}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-[20px] font-semibold text-[#151514]">
            Multi-Agent Execution Timeline
          </h2>
          <AgentTimeline runs={agentRuns} />
        </div>
      </div>
    </div>
  );
}
