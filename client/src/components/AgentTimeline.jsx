import React from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  Eye,
  GitCompareArrows,
  PackageCheck,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { formatRelativeTime } from './StatusPill.jsx';

const AGENT_ICONS = {
  'Vision Agent': Eye,
  'Matching Agent': GitCompareArrows,
  'Verification Agent': ShieldCheck,
  'Notification Agent': Bell,
  'Recovery Coordinator': PackageCheck,
};

export function AgentTimeline({ runs = [], compact = false }) {
  if (!runs || runs.length === 0) {
    return (
      <div className="border border-[#E5E2D9] bg-white p-8 text-center">
        <p className="text-sm text-[#5C5B57]">
          No agent executions recorded for this scope yet.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-[#E5E2D9] border border-[#E5E2D9] bg-white">
      {runs.map((run) => {
        const Icon = AGENT_ICONS[run.agentName] || Clock;
        const isFallback = run.status === 'fallback';
        const isFailed = run.status === 'failed';
        return (
          <div
            key={run.id}
            className={`${compact ? 'px-4 py-3.5' : 'px-6 py-4'} flex items-start gap-4 hover:bg-[#FAF9F6] transition-colors`}
          >
            <div
              className={`mt-0.5 w-8 h-8 rounded-sm flex items-center justify-center shrink-0 border ${
                isFailed
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : isFallback
                    ? 'bg-[#FEF6EC] border-[#FDE6BA] text-[#B45309]'
                    : 'bg-[#EFF4FF] border-[#C7D7FE] text-[#1D4ED8]'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.75} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-semibold text-[#151514]">
                    {run.agentName}
                  </span>
                  <span className="text-[12px] text-[#5C5B57]">· {run.taskTitle}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-mono-code text-[#8C8A83]">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border ${
                      isFailed
                        ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                        : isFallback
                          ? 'bg-[#FEF6EC] text-[#B45309] border-[#FDE6BA]'
                          : 'bg-[#ECFDF5] text-[#047857] border-[#B7F0D6]'
                    }`}
                  >
                    {isFallback ? (
                      <AlertTriangle className="w-3 h-3" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    {run.status}
                  </span>
                  <span>{run.durationMs}ms</span>
                  <span>{formatRelativeTime(run.createdAt)}</span>
                </div>
              </div>

              {!compact && (
                <p className="mt-1 text-[12px] text-[#8C8A83] font-mono-code truncate">
                  IN: {run.inputSummary}
                </p>
              )}
              <p className="mt-1 text-[13px] text-[#353431] leading-relaxed">
                {run.outputSummary}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
