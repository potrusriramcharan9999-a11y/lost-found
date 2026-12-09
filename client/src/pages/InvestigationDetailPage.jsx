import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { AgentTimeline } from '../components/AgentTimeline.jsx';
import { RecoveryStepper } from '../components/RecoveryStepper.jsx';
import { DemoBadge, StatusPill, formatExactTime } from '../components/StatusPill.jsx';

export function InvestigationDetailPage({ onRefreshNotifications }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Inline start verification state
  const [claimantName, setClaimantName] = useState('');
  const [claimantContact, setClaimantContact] = useState('');
  const [startingVer, setStartingVer] = useState(false);

  // Handover form state
  const [handoverLocation, setHandoverLocation] = useState('Main Library Circulation Desk');
  const [handoverTime, setHandoverTime] = useState('Tomorrow, 2:00 PM');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  async function loadDetail() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getMatch(id);
      setDetail(res);
      if (res.match?.lostReport?.reporterName && !claimantName) {
        setClaimantName(res.match.lostReport.reporterName);
      }
      if (user?.email && !claimantContact) {
        setClaimantContact(user.email);
      }
      onRefreshNotifications?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
  }, [id]);

  async function handleStartVerification(e) {
    e.preventDefault();
    setStartingVer(true);
    setError('');
    try {
      await api.startVerification({
        matchId: id,
        claimantName,
        claimantContact,
      });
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
      {/* Top Breadcrumb & Title */}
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

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-[11px] font-mono-code uppercase text-[#8C8A83]">Match Score</p>
              <p className="text-[28px] font-mono-code font-semibold text-[#1D4ED8] tabular-nums">
                {match.score}%
              </p>
            </div>
          </div>
        </div>

        <div className="pt-3">
          <RecoveryStepper currentStatus={match.status} />
        </div>
      </div>

      {actionMsg && (
        <div className="px-4 py-3 bg-[#ECFDF5] border border-[#B7F0D6] text-[13px] text-[#047857]">
          {actionMsg}
        </div>
      )}

      {error && (
        <div className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      {/* Side-by-Side Object Comparison */}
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
              <span className="text-[12px] text-[#5C5B57]">
                {formatExactTime(item.eventTime)}
              </span>
            </div>

            <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-4 flex items-center justify-center">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="max-h-56 object-contain"
                />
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

      {/* Match Explanation & Action Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Weighted Scoring Breakdown */}
        <div className="lg:col-span-7 bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-6">
          <div>
            <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8]">
              EXPLAINABLE MATCH ANALYSIS
            </span>
            <h2 className="mt-1.5 text-[22px] font-semibold text-[#151514]">
              Scoring Breakdown &amp; Evidence Signals
            </h2>
            <p className="mt-2 text-[14px] text-[#5C5B57] leading-relaxed">{match.explanation}</p>
          </div>

          <div className="space-y-3">
            {match.breakdown?.map((b) => (
              <div key={b.key} className="space-y-1">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-medium text-[#151514]">
                    {b.label}{' '}
                    <span className="text-[11px] font-mono-code text-[#8C8A83]">
                      ({b.weightPercent}% base
                      {b.available ? `, ${b.normalizedWeightPercent}% normalized` : ' · N/A'})
                    </span>
                  </span>
                  <span className="font-mono-code tabular-nums text-[#151514]">
                    {b.available ? `${b.scorePercent}%` : 'Missing'}
                  </span>
                </div>
                <div className="h-1.5 bg-[#F3F1EB] w-full">
                  <div
                    className="h-full bg-[#1D4ED8]"
                    style={{ width: b.available ? `${b.scorePercent}%` : '0%' }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E5E2D9]">
            <div className="space-y-2">
              <p className="text-[11px] font-mono-code uppercase text-[#047857]">
                Matching Characteristics
              </p>
              {match.matchingCharacteristics?.length === 0 ? (
                <p className="text-[12px] text-[#8C8A83]">None recorded.</p>
              ) : (
                match.matchingCharacteristics.map((c, idx) => (
                  <p key={idx} className="text-[13px] text-[#151514] flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#047857] mt-0.5 shrink-0" />
                    <span>{c}</span>
                  </p>
                ))
              )}
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-mono-code uppercase text-[#B45309]">
                Conflicting / Unverified Signals
              </p>
              {match.conflictingCharacteristics?.length === 0 ? (
                <p className="text-[12px] text-[#8C8A83]">No conflicts detected.</p>
              ) : (
                match.conflictingCharacteristics.map((c, idx) => (
                  <p key={idx} className="text-[13px] text-[#151514] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#B45309] mt-0.5 shrink-0" />
                    <span>{c}</span>
                  </p>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Recovery & Verification Workflow Action Card */}
        <div className="lg:col-span-5 bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-6">
          <div>
            <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8]">
              RECOVERY WORKFLOW ACTION
            </span>
            <h2 className="mt-1.5 text-[22px] font-semibold text-[#151514]">
              Next Step in Investigation
            </h2>
          </div>

          {!user && effectiveStage !== 'recovered' && (
            <div className="p-4 bg-[#FAF9F6] border border-[#E5E2D9] space-y-3">
              <p className="text-[13px] text-[#5C5B57]">
                Sign in to initiate ownership verification, schedule campus handover, or close
                this case.
              </p>
              <Link
                to="/auth"
                state={{ from: `/investigations/${id}` }}
                className="inline-flex items-center justify-center w-full py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm"
              >
                Sign In to Continue
              </Link>
            </div>
          )}

          {user && effectiveStage === 'matched' && (
            <form onSubmit={handleStartVerification} className="space-y-4">
              <div className="p-3.5 bg-[#FEF6EC] border border-[#FDE6BA] text-[12px] text-[#92400E]">
                A {match.score}% match score is never proof of ownership. Initiate blind
                verification so the claimant answers sealed clues.
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#151514] mb-1">
                  Claimant Name *
                </label>
                <input
                  type="text"
                  required
                  value={claimantName}
                  onChange={(e) => setClaimantName(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#151514] mb-1">
                  Claimant Contact *
                </label>
                <input
                  type="text"
                  required
                  value={claimantContact}
                  onChange={(e) => setClaimantContact(e.target.value)}
                  placeholder="maya.lin@campus.edu"
                  className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                />
              </div>
              <button
                type="submit"
                disabled={startingVer}
                className="w-full py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
              >
                {startingVer ? 'Initiating Verification...' : 'Start Ownership Verification'}
              </button>
            </form>
          )}

          {user && effectiveStage === 'verification_pending' && (
            <div className="space-y-4">
              <div className="p-4 bg-[#FEF6EC] border border-[#FDE6BA] text-[13px] text-[#92400E]">
                Verification check {latestVer?.id || ''} is currently{' '}
                <strong>{latestVer?.status || 'pending'}</strong>. Complete the verification Q&amp;A
                or manual review on the Verification page.
              </div>
              <Link
                to="/verification"
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm"
              >
                <ShieldCheck className="w-4 h-4" /> Go to Ownership Verification
              </Link>
            </div>
          )}

          {user && effectiveStage === 'verified' && (
            <form onSubmit={handleArrangeHandover} className="space-y-4">
              <div className="p-3.5 bg-[#ECFDF5] border border-[#B7F0D6] text-[12px] text-[#047857]">
                Ownership verified! Schedule a safe campus handover location and time slot.
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#151514] mb-1">
                  Campus Pickup Location *
                </label>
                <input
                  type="text"
                  required
                  value={handoverLocation}
                  onChange={(e) => setHandoverLocation(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#151514] mb-1">
                  Pickup Time Window *
                </label>
                <input
                  type="text"
                  required
                  value={handoverTime}
                  onChange={(e) => setHandoverTime(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#151514] mb-1">
                  Coordinator Note
                </label>
                <input
                  type="text"
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  placeholder="Bring student ID to desk"
                  className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction}
                className="w-full py-2.5 bg-[#1D4ED8] text-white text-[13px] font-medium hover:bg-[#151514] rounded-sm cursor-pointer"
              >
                {busyAction ? 'Scheduling...' : 'Arrange Campus Handover'}
              </button>
            </form>
          )}

          {user && effectiveStage === 'handover_arranged' && (
            <div className="space-y-4">
              {recoveryEvents
                .filter((e) => e.stage === 'handover_arranged')
                .slice(-1)
                .map((e) => (
                  <div key={e.id} className="p-4 bg-[#EEF2FF] border border-[#C7D2FE] space-y-2">
                    <p className="text-[11px] font-mono-code uppercase text-[#3730A3]">
                      CONFIRMED HANDOVER DETAILS
                    </p>
                    <p className="text-[14px] font-semibold text-[#151514]">
                      {e.handoverLocation}
                    </p>
                    <p className="text-[13px] text-[#3730A3]">
                      {e.handoverTime} · Pickup Code:{' '}
                      <span className="font-mono-code font-bold">{e.handoverCode}</span>
                    </p>
                  </div>
                ))}
              <button
                type="button"
                onClick={handleCompleteRecovery}
                disabled={busyAction}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#047857] rounded-sm cursor-pointer"
              >
                <PackageCheck className="w-4 h-4" />
                {busyAction ? 'Finalizing...' : 'Confirm Handover & Mark Recovered'}
              </button>
            </div>
          )}

          {effectiveStage === 'recovered' && (
            <div className="p-5 bg-[#FAF9F6] border border-[#151514] space-y-2">
              <p className="text-[12px] font-mono-code uppercase text-[#047857] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> CASE RESOLVED · RECOVERED
              </p>
              <p className="text-[13px] text-[#5C5B57]">
                This item has been verified, handed over, and returned to its rightful owner.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Recovery Timeline & Agent Execution History */}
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
