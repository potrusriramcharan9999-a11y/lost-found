import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
} from 'lucide-react';
import { DemoBadge, formatRelativeTime } from '../StatusPill.jsx';

const FALLBACK_SLIDES = [
  {
    id: 'MAT-201',
    score: 91.4,
    confidenceTier: 'High',
    lostTitle: 'Matte Black Canvas Commuter Backpack',
    lostZone: 'Library 2F',
    lostTime: '9h ago',
    lostImage: '/uploads/demo-backpack.svg',
    foundTitle: 'Black Woven Backpack with Blue Star Pin',
    foundZone: 'Library Desk',
    foundTime: '7h ago',
    foundImage: '/uploads/demo-backpack.svg',
    matchedHighlight: 'Cobalt star pin & canvas',
    clueHighlight: '2 sealed clues pending',
  },
  {
    id: 'MAT-202',
    score: 89.2,
    confidenceTier: 'High',
    lostTitle: 'Cobalt Blue Insulated Steel Water Bottle',
    lostZone: 'Gates 104',
    lostTime: '14h ago',
    lostImage: '/uploads/demo-bottle.svg',
    foundTitle: 'Blue Hydro Flask Bottle with Diamond Sticker',
    foundZone: 'Engineering Quad',
    foundTime: '12h ago',
    foundImage: '/uploads/demo-bottle.svg',
    matchedHighlight: 'Hydro Flask & white decal',
    clueHighlight: '1 sealed base mark clue',
  },
  {
    id: 'MAT-203',
    score: 92.6,
    confidenceTier: 'High',
    lostTitle: 'AirPods Pro in Cobalt Silicone Case',
    lostZone: 'Student Union',
    lostTime: '22h ago',
    lostImage: '/uploads/demo-earbuds.svg',
    foundTitle: 'Wireless Earbuds Case with Blue Sleeve',
    foundZone: 'Union Info Desk',
    foundTime: '20h ago',
    foundImage: '/uploads/demo-earbuds.svg',
    matchedHighlight: 'Blue sleeve & keyring loop',
    clueHighlight: 'Verified · Handover FND-749A',
  },
];

function normalizeMatchToSlide(match) {
  return {
    id: match.id,
    score: match.score,
    confidenceTier: match.confidenceTier,
    lostTitle: match.lostReport?.title || 'Lost Item',
    lostZone: match.lostReport?.locationZone || 'Campus',
    lostTime: formatRelativeTime(match.lostReport?.eventTime),
    lostImage: match.lostReport?.imageUrl || '/uploads/demo-backpack.svg',
    foundTitle: match.foundReport?.title || 'Found Item',
    foundZone: match.foundReport?.locationZone || 'Campus',
    foundTime: formatRelativeTime(match.foundReport?.eventTime),
    foundImage: match.foundReport?.imageUrl || '/uploads/demo-backpack.svg',
    matchedHighlight:
      match.matchingCharacteristics?.[0] || 'Category & visual descriptors match',
    clueHighlight: match.foundReport?.hasPrivateClues
      ? `${match.foundReport.privateClueCount} sealed clue(s) attached`
      : 'Verification required',
  };
}

/**
 * Auto-advancing interactive investigation dossier slideshow for the Landing Page hero.
 */
export function InvestigationSlideshow({ matches = [], onActiveMatchChange }) {
  const slides =
    matches.length > 0 ? matches.slice(0, 4).map(normalizeMatchToSlide) : FALLBACK_SLIDES;

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = index % slides.length;
  const activeSlide = slides[safeIndex];

  useEffect(() => {
    if (matches.length > 0 && onActiveMatchChange) {
      onActiveMatchChange(matches[safeIndex % matches.length]);
    }
  }, [safeIndex, matches, onActiveMatchChange]);

  useEffect(() => {
    if (paused || slides.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  function goPrev() {
    setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function goNext() {
    setIndex((prev) => (prev + 1) % slides.length);
  }

  return (
    <div
      className="border border-[#E5E2D9] bg-white p-5 sm:p-6 shadow-[0_24px_60px_-28px_rgba(21,21,20,0.12)] hover-lift"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Live investigation cases"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-[#E5E2D9]">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] animate-pulse" />
          <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#5C5B57]">
            LIVE INVESTIGATION DOSSIER
          </span>
          <DemoBadge />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono-code text-[#1D4ED8]">
            CASE {activeSlide.id}
          </span>
          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous investigation case"
              className="w-6 h-6 border border-[#E5E2D9] hover:border-[#151514] flex items-center justify-center text-[#5C5B57] hover:text-[#151514] rounded-sm transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next investigation case"
              className="w-6 h-6 border border-[#E5E2D9] hover:border-[#151514] flex items-center justify-center text-[#5C5B57] hover:text-[#151514] rounded-sm transition-colors cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Animated Slide Body */}
      <div key={activeSlide.id} className="mt-5 animate-slide-enter">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-3 group">
            <div className="overflow-hidden">
              <img
                src={activeSlide.lostImage}
                alt={activeSlide.lostTitle}
                className="w-full h-40 object-contain img-studio-zoom"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-1">
              <span className="text-[11px] font-mono-code uppercase text-[#9F1239] truncate">
                Lost · {activeSlide.lostZone}
              </span>
              <span className="text-[11px] text-[#5C5B57] shrink-0">
                {activeSlide.lostTime}
              </span>
            </div>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-3 group">
            <div className="overflow-hidden">
              <img
                src={activeSlide.foundImage}
                alt={activeSlide.foundTitle}
                className="w-full h-40 object-contain img-studio-zoom"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-1">
              <span className="text-[11px] font-mono-code uppercase text-[#1D4ED8] truncate">
                Found · {activeSlide.foundZone}
              </span>
              <span className="text-[11px] text-[#5C5B57] shrink-0">
                {activeSlide.foundTime}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 border-t border-[#E5E2D9] pt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-medium text-[#151514] truncate">
              {activeSlide.lostTitle}
            </span>
            <span className="text-[13px] font-mono-code font-medium text-[#1D4ED8] shrink-0">
              {activeSlide.score}% Match
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="px-3 py-2 bg-[#FAF9F6] border border-[#E5E2D9] flex items-center gap-2 text-[#151514]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] shrink-0" />
              <span className="truncate">{activeSlide.matchedHighlight}</span>
            </div>
            <div className="px-3 py-2 bg-[#FAF9F6] border border-[#E5E2D9] flex items-center gap-2 text-[#151514]">
              <Lock className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
              <span className="truncate">{activeSlide.clueHighlight}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Slide Progress Dots & Case Link */}
      <div className="mt-4 pt-3.5 border-t border-[#F1EFE9] flex items-center justify-between gap-4">
        <div className="flex items-center gap-1.5" role="tablist" aria-label="Select case slide">
          {slides.map((s, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Show case ${s.id}`}
                onClick={() => setIndex(idx)}
                className="relative h-1.5 w-8 bg-[#E5E2D9] overflow-hidden rounded-full cursor-pointer"
              >
                {isActive && (
                  <span
                    key={`${s.id}-${paused ? 'paused' : 'play'}`}
                    className={`absolute inset-0 bg-[#1D4ED8] ${
                      paused ? '' : 'animate-slide-progress'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        <Link
          to={`/investigations/${activeSlide.id}`}
          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1D4ED8] hover:underline"
        >
          Inspect Case <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
