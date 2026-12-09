import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { StatusPill, DemoBadge, formatRelativeTime } from '../StatusPill.jsx';

/**
 * Renders a single ownership verification challenge session (awaiting answers, evaluated, or manual review).
 */
export function VerificationSessionCard({
  ver,
  answerDraft,
  onSetAnswer,
  reviewerNote,
  onSetReviewerNote,
  busyId,
  onSubmitAnswers,
  onManualReview,
}) {
  const evalData = ver.evaluation || {};
  const isBusy = busyId === ver.id;

  return (
    <div className="bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1EFE9]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[12px] font-mono-code font-medium text-[#151514]">{ver.id}</span>
          <StatusPill status={ver.status} />
          {ver.isDemo && <DemoBadge />}
          <span className="text-[12px] text-[#5C5B57]">
            Claimant: <strong className="text-[#151514]">{ver.claimantName}</strong>
          </span>
        </div>

        <div className="flex items-center gap-3 text-[12px]">
          <span className="font-mono-code text-[#8C8A83]">
            {formatRelativeTime(ver.updatedAt)}
          </span>
          {ver.match && (
            <Link
              to={`/investigations/${ver.match.id}`}
              className="text-[#1D4ED8] font-medium hover:underline inline-flex items-center gap-1"
            >
              Case {ver.match.id} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {ver.match && (
        <p className="text-[15px] font-medium text-[#151514]">
          {ver.match.lostReport?.title} ↔ {ver.match.foundReport?.title}{' '}
          <span className="text-[12px] font-mono-code text-[#5C5B57]">
            (Match Similarity: {ver.match.score}%)
          </span>
        </p>
      )}

      {ver.status === 'awaiting_claimant' ? (
        <div className="space-y-4">
          {ver.questions.map((q, idx) => (
            <div key={q.id} className="p-4 bg-[#FAF9F6] border border-[#E5E2D9] space-y-2">
              <label className="block text-[13px] font-medium text-[#151514]">
                Q{idx + 1}. {q.question}
              </label>
              <input
                type="text"
                value={answerDraft?.[q.id] || ''}
                onChange={(e) => onSetAnswer(ver.id, q.id, e.target.value)}
                placeholder="Enter claimant's answer (evaluated privately without revealing finder's answer)"
                className="w-full px-3.5 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => onSubmitAnswers(ver)}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {isBusy ? 'Evaluating Evidence...' : 'Submit & Evaluate Ownership'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`p-4 border text-[13px] space-y-1 ${
              ver.status === 'verified'
                ? 'bg-[#ECFDF5] border-[#B7F0D6] text-[#047857]'
                : ver.status === 'needs_review'
                  ? 'bg-[#FEF6EC] border-[#FDE6BA] text-[#92400E]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold flex items-center gap-1.5">
                {ver.status === 'verified' ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <ShieldAlert className="w-4 h-4" />
                )}
                Evidence Score: {evalData.score ?? 0}% ({evalData.evaluationSource || 'reviewed'})
              </span>
            </div>
            <p>{evalData.summary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ver.questions.map((q, idx) => {
              const ans = ver.claimantAnswers?.find((a) => a.id === q.id);
              const res = evalData.perQuestionResults?.find((r) => r.id === q.id);
              return (
                <div key={q.id} className="p-3.5 bg-[#FAF9F6] border border-[#E5E2D9] space-y-1.5">
                  <p className="text-[12px] font-medium text-[#151514]">
                    Q{idx + 1}. {q.question}
                  </p>
                  <p className="text-[12px] text-[#5C5B57]">
                    Claimant Answer: <span className="text-[#151514]">{ans?.answer || '—'}</span>
                  </p>
                  {res && (
                    <p className="text-[11px] font-mono-code text-[#1D4ED8]">
                      [{res.matchLevel}] {res.note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {ver.status === 'needs_review' && (
            <div className="pt-3 border-t border-[#E5E2D9] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
              <input
                type="text"
                value={reviewerNote || ''}
                onChange={(e) => onSetReviewerNote(ver.id, e.target.value)}
                placeholder="Optional coordinator review note..."
                className="flex-1 px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
              />
              <button
                type="button"
                onClick={() => onManualReview(ver.id, 'verified')}
                disabled={isBusy}
                className="px-4 py-2 bg-[#047857] text-white text-[13px] font-medium rounded-sm cursor-pointer"
              >
                Approve Ownership
              </button>
              <button
                type="button"
                onClick={() => onManualReview(ver.id, 'rejected')}
                disabled={isBusy}
                className="px-4 py-2 bg-white border border-[#FECACA] text-[#B91C1C] text-[13px] font-medium rounded-sm cursor-pointer"
              >
                Decline Claim
              </button>
            </div>
          )}

          {ver.status === 'verified' && ver.match && (
            <div className="pt-2">
              <Link
                to={`/investigations/${ver.match.id}`}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#1D4ED8] text-white text-[13px] font-medium rounded-sm"
              >
                Proceed to Handover Coordination <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
