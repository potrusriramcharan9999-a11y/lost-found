import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, PackageCheck, ShieldCheck } from 'lucide-react';

/**
 * Displays the weighted match scoring breakdown, matching traits, and conflicting signals.
 */
export function MatchBreakdownPanel({ match }) {
  return (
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
  );
}

/**
 * Renders the contextual workflow action card for the active stage of an investigation.
 */
export function WorkflowActionPanel({
  match,
  effectiveStage,
  latestVer,
  recoveryEvents,
  claimantName,
  setClaimantName,
  claimantContact,
  setClaimantContact,
  startingVer,
  onStartVerification,
  handoverLocation,
  setHandoverLocation,
  handoverTime,
  setHandoverTime,
  handoverNotes,
  setHandoverNotes,
  busyAction,
  onArrangeHandover,
  onCompleteRecovery,
}) {
  return (
    <div className="lg:col-span-5 bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-6">
      <div>
        <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8]">
          RECOVERY WORKFLOW ACTION
        </span>
        <h2 className="mt-1.5 text-[22px] font-semibold text-[#151514]">
          Next Step in Investigation
        </h2>
      </div>

      {effectiveStage === 'matched' && (
        <form onSubmit={onStartVerification} className="space-y-4">
          <div className="p-3.5 bg-[#FEF6EC] border border-[#FDE6BA] text-[12px] text-[#92400E]">
            A {match.score}% match score is never proof of ownership. Initiate blind verification so
            the claimant answers sealed clues.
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

      {effectiveStage === 'verification_pending' && (
        <div className="space-y-4">
          <div className="p-4 bg-[#FEF6EC] border border-[#FDE6BA] text-[13px] text-[#92400E]">
            Verification check {latestVer?.id || ''} is currently{' '}
            <strong>{latestVer?.status || 'pending'}</strong>. Complete the verification Q&amp;A or
            manual review on the Verification page.
          </div>
          <Link
            to="/verification"
            className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm"
          >
            <ShieldCheck className="w-4 h-4" /> Go to Ownership Verification
          </Link>
        </div>
      )}

      {effectiveStage === 'verified' && (
        <form onSubmit={onArrangeHandover} className="space-y-4">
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

      {effectiveStage === 'handover_arranged' && (
        <div className="space-y-4">
          {recoveryEvents
            .filter((e) => e.stage === 'handover_arranged')
            .slice(-1)
            .map((e) => (
              <div key={e.id} className="p-4 bg-[#EEF2FF] border border-[#C7D2FE] space-y-2">
                <p className="text-[11px] font-mono-code uppercase text-[#3730A3]">
                  CONFIRMED HANDOVER DETAILS
                </p>
                <p className="text-[14px] font-semibold text-[#151514]">{e.handoverLocation}</p>
                <p className="text-[13px] text-[#3730A3]">
                  {e.handoverTime} · Pickup Code:{' '}
                  <span className="font-mono-code font-bold">{e.handoverCode}</span>
                </p>
              </div>
            ))}
          <button
            type="button"
            onClick={onCompleteRecovery}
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
  );
}
