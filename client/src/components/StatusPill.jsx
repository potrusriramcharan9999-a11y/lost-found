import React from 'react';

const STAGE_STYLES = {
  reported: 'bg-[#F3F1EB] text-[#4B4A45] border-[#E0DDD3]',
  matched: 'bg-[#EFF4FF] text-[#1D4ED8] border-[#C7D7FE]',
  active: 'bg-[#EFF4FF] text-[#1D4ED8] border-[#C7D7FE]',
  verification_pending: 'bg-[#FEF6EC] text-[#B45309] border-[#FDE6BA]',
  awaiting_claimant: 'bg-[#FEF6EC] text-[#B45309] border-[#FDE6BA]',
  needs_review: 'bg-[#FEF6EC] text-[#B45309] border-[#FDE6BA]',
  verified: 'bg-[#ECFDF5] text-[#047857] border-[#B7F0D6]',
  handover_arranged: 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE]',
  recovered: 'bg-[#151514] text-[#FAF9F6] border-[#151514]',
  rejected: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
  lost: 'bg-[#FFF5F5] text-[#9F1239] border-[#FECDD3]',
  found: 'bg-[#EFF4FF] text-[#1D4ED8] border-[#BFDBFE]',
};

const STAGE_LABELS = {
  reported: 'Reported',
  matched: 'Match Discovered',
  active: 'Potential Match',
  verification_pending: 'Verification Pending',
  awaiting_claimant: 'Awaiting Claimant',
  needs_review: 'Manual Review',
  verified: 'Ownership Verified',
  handover_arranged: 'Handover Arranged',
  recovered: 'Recovered',
  rejected: 'Declined',
  lost: 'Lost Report',
  found: 'Found Report',
};

export function StatusPill({ status, label }) {
  const style = STAGE_STYLES[status] || 'bg-[#F3F1EB] text-[#4B4A45] border-[#E0DDD3]';
  const text = label || STAGE_LABELS[status] || status;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-medium tracking-wide uppercase border rounded-full ${style}`}
    >
      {text}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono-code tracking-wider uppercase bg-[#F3F1EB] text-[#5C5B57] border border-[#DFDDD4] rounded-sm">
      DEMO DATA
    </span>
  );
}

export function formatRelativeTime(iso) {
  if (!iso) return '—';
  const ms = Date.now() - Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  const mins = Math.round(ms / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export function formatExactTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
