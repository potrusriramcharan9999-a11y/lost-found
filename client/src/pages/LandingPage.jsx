import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Eye,
  GitCompareArrows,
  Lock,
  MapPin,
  PackageCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client.js';
import { DemoBadge } from '../components/StatusPill.jsx';

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Visual Intake',
    desc: 'Upload a photograph. Vision Agent extracts object type, colors, brand, materials, and distinguishing wear marks into structured records.',
  },
  {
    num: '02',
    title: 'Reverse Discovery',
    desc: 'Every new lost or found report automatically scans unresolved counterparts across six weighted dimensions with clear match explanations.',
  },
  {
    num: '03',
    title: 'Blind Verification',
    desc: 'Finder-supplied private clues stay sealed from public view. Claimants answer tailored questions before ownership is ever approved.',
  },
  {
    num: '04',
    title: 'Coordinated Recovery',
    desc: 'Recovery Coordinator schedules a verified campus pickup with a confirmation code and tracks the item home.',
  },
];

const AGENTS = [
  {
    icon: Eye,
    name: 'Vision Agent',
    role: 'Analyzes uploaded photographs into structured physical traits.',
  },
  {
    icon: GitCompareArrows,
    name: 'Matching Agent',
    role: 'Computes transparent similarity scores & bidirectional discovery.',
  },
  {
    icon: ShieldCheck,
    name: 'Verification Agent',
    role: 'Evaluates claimant answers against sealed finder evidence.',
  },
  {
    icon: Bell,
    name: 'Notification Agent',
    role: 'Dispatches real-time in-app alerts tied to verified case events.',
  },
  {
    icon: PackageCheck,
    name: 'Recovery Coordinator',
    role: 'Enforces stage transitions, handover codes, and case closure.',
  },
];

export function LandingPage() {
  const [featuredMatch, setFeaturedMatch] = useState(null);
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    api
      .dashboard()
      .then((data) => {
        setMetrics(data.metrics);
        if (data.recentMatches?.length > 0) {
          setFeaturedMatch(data.recentMatches[0]);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="animate-reveal">
      {/* Hero Section */}
      <section className="max-w-[1280px] mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-8">
            <div className="inline-flex items-center gap-2.5 px-3 py-1 border border-[#E5E2D9] bg-white rounded-full text-[12px] text-[#5C5B57]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8]" />
              <span>Multi-Agent Investigation &amp; Recovery System</span>
            </div>

            <h1 className="text-[48px] sm:text-[60px] lg:text-[68px] leading-[1.03] tracking-[-0.03em] font-semibold text-[#151514]">
              Lost something?
              <br />
              <span className="font-editorial italic font-normal text-[#1D4ED8]">
                Let&apos;s find its way home.
              </span>
            </h1>

            <p className="text-[18px] sm:text-[20px] leading-[1.55] text-[#5C5B57] max-w-[540px]">
              An intelligent recovery system that connects lost belongings with the people
              searching for them.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/report/lost"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#151514] text-[#FAF9F6] text-[14px] font-medium hover:bg-[#1D4ED8] transition-colors rounded-sm"
              >
                Report a Lost Item
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/report/found"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-white border border-[#D8D4C9] text-[#151514] text-[14px] font-medium hover:border-[#151514] transition-colors rounded-sm"
              >
                I Found Something
              </Link>
              <Link
                to="/workspace"
                className="inline-flex items-center gap-1.5 px-4 py-3.5 text-[14px] font-medium text-[#1D4ED8] hover:underline"
              >
                Open Workspace
              </Link>
            </div>

            {metrics && (
              <div className="pt-6 border-t border-[#E5E2D9] grid grid-cols-3 gap-6 max-w-[460px]">
                <div>
                  <p className="text-[24px] font-semibold tabular-nums text-[#151514]">
                    {metrics.lostCount + metrics.foundCount}
                  </p>
                  <p className="text-[12px] text-[#5C5B57]">Active Case Reports</p>
                </div>
                <div>
                  <p className="text-[24px] font-semibold tabular-nums text-[#1D4ED8]">
                    {metrics.matchesCount}
                  </p>
                  <p className="text-[12px] text-[#5C5B57]">Discovered Matches</p>
                </div>
                <div>
                  <p className="text-[24px] font-semibold tabular-nums text-[#151514]">
                    {metrics.recoveredCount}
                  </p>
                  <p className="text-[12px] text-[#5C5B57]">Items Recovered</p>
                </div>
              </div>
            )}
          </div>

          {/* Cinematic Visual Object Showcase */}
          <div className="lg:col-span-6">
            <div className="border border-[#E5E2D9] bg-white p-5 sm:p-6 shadow-[0_24px_60px_-28px_rgba(21,21,20,0.12)]">
              <div className="flex items-center justify-between pb-4 border-b border-[#E5E2D9]">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#5C5B57]">
                    LIVE INVESTIGATION DOSSIER
                  </span>
                  <DemoBadge />
                </div>
                <span className="text-[11px] font-mono-code text-[#1D4ED8]">
                  CASE MAT-201
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4">
                <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-3">
                  <img
                    src="/uploads/demo-backpack.svg"
                    alt="Matte Black Canvas Commuter Backpack"
                    className="w-full h-40 object-contain"
                  />
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-mono-code uppercase text-[#9F1239]">
                      Lost · Library 2F
                    </span>
                    <span className="text-[11px] text-[#5C5B57]">9h ago</span>
                  </div>
                </div>
                <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-3">
                  <img
                    src="/uploads/demo-bottle.svg"
                    alt="Cobalt Blue Insulated Water Bottle"
                    className="w-full h-40 object-contain"
                  />
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-mono-code uppercase text-[#1D4ED8]">
                      Found · Gates 104
                    </span>
                    <span className="text-[11px] text-[#5C5B57]">12h ago</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-[#E5E2D9] pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-[#151514]">
                    Explainable Match Evaluation
                  </span>
                  <span className="text-[13px] font-mono-code font-medium text-[#1D4ED8]">
                    {featuredMatch ? `${featuredMatch.score}% Match` : '91.4% Match'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[12px]">
                  <div className="px-3 py-2 bg-[#FAF9F6] border border-[#E5E2D9] flex items-center gap-2 text-[#151514]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] shrink-0" />
                    <span className="truncate">Cobalt star pin &amp; canvas</span>
                  </div>
                  <div className="px-3 py-2 bg-[#FAF9F6] border border-[#E5E2D9] flex items-center gap-2 text-[#151514]">
                    <Lock className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                    <span className="truncate">2 sealed clues pending</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Investigation Process */}
      <section className="border-t border-[#E5E2D9] bg-[#F4F2EC]/60">
        <div className="max-w-[1280px] mx-auto px-6 py-20 lg:py-24">
          <div className="max-w-[640px]">
            <p className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
              HOW FINDORA INVESTIGATES
            </p>
            <h2 className="mt-3 text-[34px] sm:text-[42px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#151514]">
              Not a static bulletin board.
              <span className="font-editorial italic font-normal"> An active detective pipeline.</span>
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-[#E5E2D9] border border-[#E5E2D9]">
            {PROCESS_STEPS.map((step) => (
              <div key={step.num} className="bg-[#FAF9F6] p-7 flex flex-col justify-between">
                <div>
                  <span className="text-[12px] font-mono-code text-[#1D4ED8]">{step.num}</span>
                  <h3 className="mt-4 text-[18px] font-semibold text-[#151514]">{step.title}</h3>
                  <p className="mt-2.5 text-[14px] leading-[1.6] text-[#5C5B57]">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Explainable AI Matching Showcase */}
      <section className="border-t border-[#E5E2D9]">
        <div className="max-w-[1280px] mx-auto px-6 py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
                TRANSPARENT WEIGHTED SCORING
              </p>
              <h2 className="text-[34px] leading-[1.14] font-semibold tracking-[-0.025em] text-[#151514]">
                Every match explains why — and what conflicts.
              </h2>
              <p className="text-[15px] leading-[1.65] text-[#5C5B57]">
                FINDORA scores unresolved lost and found reports across six weighted signals and
                normalizes missing attributes cleanly. High similarity triggers an investigation —
                never an automatic handover without secret ownership verification.
              </p>
              <div className="pt-2">
                <Link
                  to={featuredMatch ? `/investigations/${featuredMatch.id}` : '/matches'}
                  className="inline-flex items-center gap-2 text-[14px] font-medium text-[#1D4ED8] hover:underline"
                >
                  Inspect Live Match Investigation
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 border border-[#E5E2D9] bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5E2D9]">
                <div>
                  <span className="text-[11px] font-mono-code uppercase text-[#8C8A83]">
                    WEIGHTED SCORING BREAKDOWN
                  </span>
                  <h3 className="mt-1 text-[18px] font-semibold text-[#151514]">
                    {featuredMatch
                      ? `${featuredMatch.lostReport?.title}`
                      : 'Matte Black Canvas Commuter Backpack'}
                  </h3>
                </div>
                <span className="px-3 py-1 bg-[#EFF4FF] text-[#1D4ED8] border border-[#C7D7FE] text-[13px] font-mono-code font-medium rounded-sm">
                  {featuredMatch ? `${featuredMatch.score}% · ${featuredMatch.confidenceTier}` : 'High Confidence'}
                </span>
              </div>

              <div className="mt-6 space-y-3.5">
                {(featuredMatch?.breakdown || [
                  { label: 'Category', weightPercent: 25, scorePercent: 100 },
                  { label: 'Description & Features', weightPercent: 25, scorePercent: 86 },
                  { label: 'Color', weightPercent: 15, scorePercent: 100 },
                  { label: 'Location Proximity', weightPercent: 15, scorePercent: 95 },
                  { label: 'Time Proximity', weightPercent: 10, scorePercent: 100 },
                  { label: 'Brand & Attributes', weightPercent: 10, scorePercent: 100 },
                ]).map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#151514]">
                        {item.label}{' '}
                        <span className="text-[#8C8A83] font-mono-code text-[11px]">
                          ({item.weightPercent}% weight)
                        </span>
                      </span>
                      <span className="font-mono-code text-[#151514] tabular-nums">
                        {item.scorePercent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#F3F1EB] overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8] transition-all duration-500"
                        style={{ width: `${Math.min(100, item.scorePercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Agent System */}
      <section className="border-t border-[#E5E2D9] bg-[#F4F2EC]/60">
        <div className="max-w-[1280px] mx-auto px-6 py-20 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <p className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
                FIVE SPECIALIZED AGENTS · ONE ORCHESTRATOR
              </p>
              <h2 className="mt-3 text-[34px] leading-[1.12] font-semibold tracking-[-0.025em] text-[#151514]">
                Real agent execution, recorded step by step.
              </h2>
            </div>
            <Link
              to="/workspace"
              className="inline-flex items-center gap-2 text-[14px] font-medium text-[#151514] hover:text-[#1D4ED8]"
            >
              View Live Agent Activity
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.name}
                  className="bg-white border border-[#E5E2D9] p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="w-8 h-8 rounded-sm bg-[#EFF4FF] border border-[#C7D7FE] text-[#1D4ED8] flex items-center justify-center">
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                    <h3 className="mt-4 text-[15px] font-semibold text-[#151514]">{agent.name}</h3>
                    <p className="mt-1.5 text-[13px] leading-[1.55] text-[#5C5B57]">{agent.role}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="border-t border-[#E5E2D9]">
        <div className="max-w-[1280px] mx-auto px-6 py-20 lg:py-24 text-center">
          <h2 className="text-[36px] sm:text-[44px] leading-[1.1] font-semibold tracking-[-0.025em] text-[#151514]">
            Ready to investigate a case?
          </h2>
          <p className="mt-4 text-[16px] text-[#5C5B57] max-w-[520px] mx-auto">
            Try the complete campus demonstration workflow — from reporting and reverse discovery to
            privacy-safe verification and handover.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/workspace"
              className="px-6 py-3.5 bg-[#151514] text-[#FAF9F6] text-[14px] font-medium hover:bg-[#1D4ED8] transition-colors rounded-sm"
            >
              Enter Investigation Workspace
            </Link>
            <Link
              to="/browse"
              className="px-6 py-3.5 bg-white border border-[#D8D4C9] text-[#151514] text-[14px] font-medium hover:border-[#151514] transition-colors rounded-sm"
            >
              Browse Campus Items
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
