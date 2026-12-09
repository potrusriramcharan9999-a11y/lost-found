import React from 'react';
import { Check } from 'lucide-react';

const STAGES = [
  { key: 'reported', label: 'Reported' },
  { key: 'matched', label: 'Match Found' },
  { key: 'verification_pending', label: 'Verification' },
  { key: 'verified', label: 'Verified' },
  { key: 'handover_arranged', label: 'Handover' },
  { key: 'recovered', label: 'Recovered' },
];

export function RecoveryStepper({ currentStatus }) {
  const normalized = currentStatus === 'active' ? 'matched' : currentStatus;
  const currentIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.key === normalized)
  );

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="min-w-[540px] flex items-center">
        {STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx || normalized === 'recovered';
          const isCurrent = idx === currentIdx && normalized !== 'recovered';
          return (
            <React.Fragment key={stage.key}>
              <div className="flex items-center gap-2.5 shrink-0">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono-code border transition-colors ${
                    isCompleted
                      ? 'bg-[#151514] border-[#151514] text-[#FAF9F6]'
                      : isCurrent
                        ? 'bg-[#EFF4FF] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                        : 'bg-white border-[#D8D4C9] text-[#8C8A83]'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" strokeWidth={2.25} /> : idx + 1}
                </span>
                <span
                  className={`text-[12px] font-medium whitespace-nowrap ${
                    isCompleted || isCurrent ? 'text-[#151514]' : 'text-[#8C8A83]'
                  }`}
                >
                  {stage.label}
                </span>
              </div>
              {idx < STAGES.length - 1 && (
                <div
                  className={`flex-1 h-px mx-3 ${
                    idx < currentIdx ? 'bg-[#151514]' : 'bg-[#E5E2D9]'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
