import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useInViewReveal } from '../../hooks/useReveal.js';

const DEFAULT_BREAKDOWN = [
  { label: 'Category', weightPercent: 25, scorePercent: 100 },
  { label: 'Description & Features', weightPercent: 25, scorePercent: 86 },
  { label: 'Color', weightPercent: 15, scorePercent: 100 },
  { label: 'Location Proximity', weightPercent: 15, scorePercent: 95 },
  { label: 'Time Proximity', weightPercent: 10, scorePercent: 100 },
  { label: 'Brand & Attributes', weightPercent: 10, scorePercent: 100 },
];

/**
 * Interactive Landing Page section illustrating transparent weighted scoring across 6 signals.
 */
export function ScoringShowcaseSection({ featuredMatch }) {
  const scoringReveal = useInViewReveal(0.15);
  const breakdown = featuredMatch?.breakdown || DEFAULT_BREAKDOWN;

  return (
    <section ref={scoringReveal.ref} className="border-t border-[#E5E2D9]">
      <div
        className={`max-w-[1280px] mx-auto px-6 py-20 lg:py-24 transition-all duration-700 ${
          scoringReveal.visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
        }`}
      >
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

          <div className="lg:col-span-7 border border-[#E5E2D9] bg-white p-6 sm:p-8 hover-lift">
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
                {featuredMatch
                  ? `${featuredMatch.score}% · ${featuredMatch.confidenceTier}`
                  : 'High Confidence'}
              </span>
            </div>

            <div className="mt-6 space-y-3.5">
              {breakdown.map((item) => (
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
                      className="h-full bg-[#1D4ED8] progress-bar-fill"
                      style={{
                        width: scoringReveal.visible
                          ? `${Math.min(100, item.scorePercent)}%`
                          : '0%',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
