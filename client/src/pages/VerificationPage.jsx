import React, { useCallback, useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { api } from '../api/client.js';
import { AlertBanner } from '../components/FeedbackBanner.jsx';
import { VerificationSessionCard } from '../components/verification/VerificationSessionCard.jsx';

/**
 * Ownership verification console where claimants answer sealed questions and uncertain cases can be reviewed.
 */
export function VerificationPage({ onRefreshNotifications }) {
  const [verifications, setVerifications] = useState([]);
  const [eligibleMatches, setEligibleMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  const [answerDrafts, setAnswerDrafts] = useState({});
  const [reviewerNotes, setReviewerNotes] = useState({});
  const [busyId, setBusyId] = useState('');

  const [selectedMatchId, setSelectedMatchId] = useState('');
  const [claimantName, setClaimantName] = useState('');
  const [claimantContact, setClaimantContact] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [verRes, matRes] = await Promise.all([api.getVerifications(), api.getMatches()]);
      setVerifications(verRes.verifications || []);
      const openMatches = (matRes.matches || []).filter(
        (m) => m.status === 'active' || m.status === 'matched'
      );
      setEligibleMatches(openMatches);
      if (openMatches.length > 0) {
        setSelectedMatchId((prev) => prev || openMatches[0].id);
        setClaimantName((prev) => prev || openMatches[0].lostReport?.reporterName || '');
      }
      onRefreshNotifications?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [onRefreshNotifications]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
      const answers = ver.questions.map((q) => ({ id: q.id, answer: draft[q.id] || '' }));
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

      <AlertBanner tone="info" message={banner} onDismiss={() => setBanner('')} />
      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />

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
          {verifications.map((ver) => (
            <VerificationSessionCard
              key={ver.id}
              ver={ver}
              answerDraft={answerDrafts[ver.id]}
              onSetAnswer={setAnswer}
              reviewerNote={reviewerNotes[ver.id]}
              onSetReviewerNote={(id, val) => setReviewerNotes((p) => ({ ...p, [id]: val }))}
              busyId={busyId}
              onSubmitAnswers={handleSubmitAnswers}
              onManualReview={handleManualReview}
            />
          ))}
        </div>
      )}
    </div>
  );
}
