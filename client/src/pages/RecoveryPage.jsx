import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, PackageCheck } from 'lucide-react';
import { api } from '../api/client.js';
import { RecoveryStepper } from '../components/RecoveryStepper.jsx';
import { DemoBadge, StatusPill, formatExactTime } from '../components/StatusPill.jsx';

export function RecoveryPage() {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api
      .getRecovery()
      .then((res) => setCases(res.cases || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered = cases.filter((c) => {
    if (filter === 'all') return true;
    const stage = c.status === 'active' ? 'matched' : c.status;
    return stage === filter;
  });

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 lg:py-14 space-y-8 animate-reveal">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E2D9]">
        <div>
          <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
            RECOVERY COORDINATOR LEDGER
          </span>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.025em] text-[#151514]">
            Recovery Tracking &amp;{' '}
            <span className="font-editorial italic font-normal">Handover Timeline</span>
          </h1>
          <p className="mt-1.5 text-[15px] text-[#5C5B57] max-w-[650px]">
            End-to-end status tracking across Report, Match Discovery, Confidential Verification,
            Campus Handover, and Verified Recovery.
          </p>
        </div>

        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="px-3.5 py-2 text-[13px] bg-white border border-[#D8D4C9]"
        >
          <option value="all">All Stages</option>
          <option value="matched">Match Discovered</option>
          <option value="verification_pending">Verification Pending</option>
          <option value="verified">Ownership Verified</option>
          <option value="handover_arranged">Handover Arranged</option>
          <option value="recovered">Recovered</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-48 bg-white border border-[#E5E2D9] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E5E2D9] p-12 text-center">
          <PackageCheck className="w-6 h-6 mx-auto text-[#8C8A83]" />
          <p className="mt-3 text-[15px] text-[#5C5B57]">No cases in this stage.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((c) => {
            const handoverEvt = [...(c.events || [])]
              .reverse()
              .find((e) => e.handoverLocation || e.handoverCode);
            return (
              <div key={c.id} className="bg-white border border-[#E5E2D9] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1EFE9]">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[12px] font-mono-code font-medium text-[#151514]">
                      {c.id}
                    </span>
                    <StatusPill status={c.status} />
                    {c.isDemo && <DemoBadge />}
                  </div>

                  <Link
                    to={`/investigations/${c.id}`}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1D4ED8] hover:underline"
                  >
                    Manage Case <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-[18px] font-semibold text-[#151514]">
                      {c.lostReport?.title}
                    </h3>
                    <p className="text-[13px] text-[#5C5B57] mt-0.5">
                      Lost at {c.lostReport?.locationName} ↔ Found at {c.foundReport?.locationName}
                    </p>
                  </div>
                  {handoverEvt && (
                    <div className="px-4 py-2.5 bg-[#EEF2FF] border border-[#C7D2FE] text-[12px] text-[#3730A3]">
                      <span className="font-semibold flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        {handoverEvt.handoverLocation}
                      </span>
                      <span className="block font-mono-code mt-0.5">
                        {handoverEvt.handoverTime} · Code: {handoverEvt.handoverCode}
                      </span>
                    </div>
                  )}
                </div>

                <RecoveryStepper currentStatus={c.status} />

                {c.events?.length > 0 && (
                  <div className="pt-3 border-t border-[#F1EFE9] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {c.events.slice(-3).map((ev) => (
                      <div key={ev.id} className="p-3 bg-[#FAF9F6] border border-[#E5E2D9] text-[12px]">
                        <div className="flex items-center justify-between text-[10px] font-mono-code text-[#8C8A83]">
                          <span>{ev.actor}</span>
                          <span>{formatExactTime(ev.createdAt)}</span>
                        </div>
                        <p className="mt-1 font-medium text-[#151514]">{ev.title}</p>
                      </div>
                    ))}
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
