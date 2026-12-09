import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { AgentTimeline } from '../AgentTimeline.jsx';

/**
 * Post-submission view summarizing the registered report, discovered matches, and agent trace.
 */
export function ReportSuccessView({ outcome }) {
  const { report, discoveredMatches, agentEvents } = outcome;
  return (
    <div className="max-w-[960px] mx-auto px-6 py-12 space-y-8 animate-reveal">
      <div className="bg-white border border-[#E5E2D9] p-8">
        <div className="flex items-center gap-2 text-[#047857] text-[12px] font-mono-code uppercase tracking-wider">
          <CheckCircle2 className="w-4 h-4" />
          REPORT REGISTERED · {report.id}
        </div>
        <h1 className="mt-3 text-[32px] font-semibold text-[#151514]">{report.title}</h1>
        <p className="mt-2 text-[15px] text-[#5C5B57]">
          The Central Orchestrator executed {agentEvents.length} agent step(s) and discovered{' '}
          <strong className="text-[#151514]">{discoveredMatches.length}</strong> candidate
          match(es).
        </p>

        {discoveredMatches.length > 0 && (
          <div className="mt-6 space-y-3">
            <p className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8]">
              AUTOMATICALLY DISCOVERED MATCHES
            </p>
            {discoveredMatches.map((m) => (
              <div
                key={m.id}
                className="p-4 bg-[#FAF9F6] border border-[#E5E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-[13px] font-mono-code font-semibold text-[#1D4ED8]">
                      {m.score}% ({m.confidenceTier})
                    </span>
                    <span className="text-[12px] text-[#5C5B57]">
                      ·{' '}
                      {m.discoveredDirection === 'found_to_lost'
                        ? 'Reverse Discovery'
                        : 'Proactive Scan'}
                    </span>
                  </div>
                  <p className="mt-1 text-[14px] font-medium text-[#151514]">
                    {m.lostReportTitle} ↔ {m.foundReportTitle}
                  </p>
                  <p className="mt-1 text-[12px] text-[#5C5B57]">{m.explanation}</p>
                </div>
                <Link
                  to={`/investigations/${m.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm shrink-0"
                >
                  Inspect Match <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            to="/workspace"
            className="px-5 py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium rounded-sm hover:bg-[#1D4ED8]"
          >
            Return to Workspace
          </Link>
          <Link
            to="/browse"
            className="px-5 py-2.5 bg-white border border-[#D8D4C9] text-[13px] font-medium rounded-sm hover:border-[#151514]"
          >
            Browse All Reports
          </Link>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-[18px] font-semibold text-[#151514]">Orchestrator Execution Trace</h2>
        <AgentTimeline runs={agentEvents} />
      </div>
    </div>
  );
}
