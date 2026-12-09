import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldAlert, ShieldCheck, ArrowRight } from 'lucide-react';
import { api } from '../api/client.js';
import { DemoBadge, StatusPill, formatRelativeTime } from '../components/StatusPill.jsx';

export function VerificationPage({ onRefreshNotifications }) {
  const [verifications, setVerifications] = useState([]);
  const [eligibleMatches, setEligibleMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // Answers state keyed by verificationId -> { questionId: answerText }
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [reviewerNotes, setReviewerNotes] = useState({});
  const [busyId, setBusyId] = useState('');

  // Quick start verification form
  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [claimantName, setClaimantName] = useState('');
  const [claimantContact, setClaimantContact] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [verRes, matRes] = await Promise.all([api.getVerifications(), api.getMatches()]);
      setVerifications(verRes.verifications || []);
      const openMatches = (matRes.matches || []).filter(
        (m) => m.status === 'active' || m.status === 'matched'
      );
      setEligibleMatches(openMatches);
      if (openMatches.length > 0 && !selectedMatchId) {
        setSelectedMatchId(openMatches[0].id);
        setClaimantName(openMatches[0].lostReport?.reporterName || '');
      }
      onRefreshNotifications?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function setAnswer(verId, qId, value) {
    setAnswerDrafts((prev) => ({
      ...prev,
      [verId]: {
        ...(prev[verId] || {}),
        [qId]: value,
      },
    }));
  }

  async function handleStart(e) {
    e.preventDefault();
    setError('');
    try {
      setBusyId('start');
      await api.startVerification({
        matchId: selectedMatchId,
        claimantName,
        claimantContact,
      });
      setBanner('Verification session initiated. Sealed questions issued below.');
      setClaimantContact('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleSubmitAnswers(ver) {
    setError('');
    setBusyId(ver.id);
    try {
      const draft = answerDrafts[ver.id] || {};
      const answers = ver.questions.map((q) => ({
        id: q.id,
        answer: draft[q.id] || '',
      }));
      const res = await api.submitVerification(ver.id, answers);
      setBanner(
        `Verification Agent evaluated ${ver.id}: ${res.status.toUpperCase()} (${res.evaluation.score}% alignment).`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleManualReview(verId, decision) {
    setError('');
    setBusyId(verId);
    try {
      await api.reviewVerification(
        verId,
        decision,
        reviewerNotes[verId] || `Coordinator decision: ${decision}`
      );
      setBanner(`Verification ${verId} updated to ${decision.toUpperCase()}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 lg:py-14 space-y-10 animate-reveal">
      <div className="pb-8 border-b border-[#E5E2D9] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
            SECRET OWNERSHIP VERIFICATION
          </span>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.025em] text-[#151514]">
            Blind Evidence{' '}
            <span className="font-editorial italic font-normal">Verification Desk</span>
          </h1>
          <p className="mt-1.5 text-[15px] text-[#5C5B57] max-w-[660px]">
            Finder clues remain strictly confidential. Claimants answer tailored prompts, and
            Verification Agent evaluates alignment without ever exposing private evidence.
          </p>
        </div>
        <div className="px-3.5 py-2 bg-[#EFF4FF] border border-[#C7D7FE] text-[12px] text-[#1D4ED8] flex items-center gap-2 shrink-0">
          <Lock className="w-3.5 h-3.5" />
          Private Answers Sealed Server-Side
        </div>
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

      {/* Initiate Verification for Eligible Match */}
      {eligibleMatches.length > 0 && (
        <form
          onSubmit={handleStart}
          className="bg-white border border-[#E5E2D9] p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-5">
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Select Matched Case to Claim
            </label>
            <select
              value={selectedMatchId}
              onChange={(e) => {
                setSelectedMatchId(e.target.value);
                const found = eligibleMatches.find((m) => m.id === e.target.value);
                if (found?.lostReport?.reporterName) {
                  setClaimantName(found.lostReport.reporterName);
                }
              }}
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            >
              {eligibleMatches.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} ({m.score}%) — {m.lostReport?.title}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Claimant Name *
            </label>
            <input
              type="text"
              required
              value={claimantName}
              onChange={(e) => setClaimantName(e.target.value)}
              placeholder="Maya Lin"
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Contact *
            </label>
            <input
              type="text"
              required
              value={claimantContact}
              onChange={(e) => setClaimantContact(e.target.value)}
              placeholder="email@campus.edu"
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={busyId === 'start'}
              className="w-full py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
            >
              {busyId === 'start' ? 'Starting...' : 'Issue Challenge'}
            </button>
          </div>
        </form>
      )}

      {/* Verification Sessions */}
      {loading ? (
        <div className="h-48 bg-white border border-[#E5E2D9] animate-pulse" />
      ) : verifications.length === 0 ? (
        <div className="bg-white border border-[#E5E2D9] p-12 text-center">
          <p className="text-[15px] text-[#5C5B57]">
            No verification checks initiated yet. Select a matched case above to begin.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {verifications.map((ver) => {
            const evalData = ver.evaluation || {};
            return (
              <div key={ver.id} className="bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1EFE9]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[12px] font-mono-code font-medium text-[#151514]">
                      {ver.id}
                    </span>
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

                {/* Questions */}
                {ver.status === 'awaiting_claimant' ? (
                  <div className="space-y-4">
                    {ver.questions.map((q, idx) => (
                      <div key={q.id} className="p-4 bg-[#FAF9F6] border border-[#E5E2D9] space-y-2">
                        <label className="block text-[13px] font-medium text-[#151514]">
                          Q{idx + 1}. {q.question}
                        </label>
                        <input
                          type="text"
                          value={answerDrafts[ver.id]?.[q.id] || ''}
                          onChange={(e) => setAnswer(ver.id, q.id, e.target.value)}
                          placeholder="Enter claimant's answer (evaluated privately without revealing finder's answer)"
                          className="w-full px-3.5 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSubmitAnswers(ver)}
                      disabled={busyId === ver.id}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      {busyId === ver.id
                        ? 'Evaluating Evidence...'
                        : 'Submit & Evaluate Ownership'}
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
                          value={reviewerNotes[ver.id] || ''}
                          onChange={(e) =>
                            setReviewerNotes((p) => ({ ...p, [ver.id]: e.target.value }))
                          }
                          placeholder="Optional coordinator review note..."
                          className="flex-1 px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
                        />
                        <button
                          type="button"
                          onClick={() => handleManualReview(ver.id, 'verified')}
                          disabled={busyId === ver.id}
                          className="px-4 py-2 bg-[#047857] text-white text-[13px] font-medium rounded-sm cursor-pointer"
                        >
                          Approve Ownership
                        </button>
                        <button
                          type="button"
                          onClick={() => handleManualReview(ver.id, 'rejected')}
                          disabled={busyId === ver.id}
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
          })}
        </div>
      )}
    </div>
  );
}
