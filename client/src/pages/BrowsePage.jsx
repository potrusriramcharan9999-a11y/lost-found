import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Search, Shield } from 'lucide-react';
import { api } from '../api/client.js';
import { ITEM_CATEGORIES } from '../constants/catalog.js';
import { DemoBadge, StatusPill, formatRelativeTime } from '../components/StatusPill.jsx';

const CATEGORIES = ['all', ...ITEM_CATEGORIES.slice(0, 6)];

export function BrowsePage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [query, setQuery] = useState('');

  const loadReports = useCallback(async (nextType, nextCat, nextQ) => {
    setLoading(true);
    try {
      const res = await api.getReports({
        type: nextType,
        category: nextCat,
        q: nextQ,
      });
      setReports(res.reports || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports(typeFilter, categoryFilter, '');
  }, [typeFilter, categoryFilter, loadReports]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    loadReports(typeFilter, categoryFilter, query);
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 lg:py-14 space-y-8 animate-reveal">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E5E2D9]">
        <div>
          <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
            CAMPUS ITEM CATALOG
          </span>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.025em] text-[#151514]">
            Browse Lost &amp; Found Reports
          </h1>
          <p className="mt-1.5 text-[15px] text-[#5C5B57]">
            Private identifying clues and full reporter contact details remain sealed from public
            listings.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-[#8C8A83] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search brand, color, building..."
              className="w-full pl-9 pr-3 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-[13px] font-medium bg-[#151514] text-[#FAF9F6] hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          {[
            { key: 'all', label: 'All Reports' },
            { key: 'lost', label: 'Lost Items' },
            { key: 'found', label: 'Found Items' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={`px-3.5 py-1.5 text-[13px] font-medium border rounded-sm transition-colors cursor-pointer ${
                typeFilter === tab.key
                  ? 'bg-[#151514] text-[#FAF9F6] border-[#151514]'
                  : 'bg-white text-[#5C5B57] border-[#D8D4C9] hover:text-[#151514]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-[12px] text-[#5C5B57]">Category:</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'All Categories' : c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Item Gallery */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 bg-white border border-[#E5E2D9] animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white border border-[#E5E2D9] p-12 text-center">
          <p className="text-[15px] text-[#5C5B57]">No reports match the current filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reports.map((item) => (
            <Link
              key={item.id}
              to={`/reports/${item.id}`}
              className="bg-white border border-[#E5E2D9] hover:border-[#151514] hover-lift flex flex-col justify-between group"
            >
              <div>
                <div className="bg-[#FAF9F6] border-b border-[#E5E2D9] p-4 relative overflow-hidden">
                  <div className="flex items-center justify-between mb-3">
                    <StatusPill status={item.type} />
                    {item.isDemo && <DemoBadge />}
                  </div>
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-44 object-contain img-studio-zoom"
                    />
                  ) : (
                    <div className="w-full h-44 flex items-center justify-center text-xs font-mono-code text-[#8C8A83]">
                      No Photo Provided
                    </div>
                  )}
                </div>

                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-code text-[#8C8A83]">
                    <span>{item.id}</span>
                    <span>{formatRelativeTime(item.eventTime)}</span>
                  </div>
                  <h3 className="text-[17px] font-semibold text-[#151514] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-[13px] text-[#5C5B57] line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <span className="px-2 py-0.5 text-[11px] bg-[#F3F1EB] text-[#4B4A45]">
                      {item.category}
                    </span>
                    {item.primaryColor && (
                      <span className="px-2 py-0.5 text-[11px] bg-[#F3F1EB] text-[#4B4A45]">
                        {item.primaryColor}
                      </span>
                    )}
                    {item.brand && (
                      <span className="px-2 py-0.5 text-[11px] bg-[#F3F1EB] text-[#4B4A45]">
                        {item.brand}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-[#F1EFE9] flex items-center justify-between gap-2 bg-[#FAF9F6]/60">
                <span className="text-[12px] text-[#5C5B57] flex items-center gap-1.5 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#8C8A83] shrink-0" />
                  <span className="truncate">{item.locationZone}</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {item.hasPrivateClues && (
                    <span
                      title="Finder attached sealed private clues"
                      className="text-[11px] font-mono-code text-[#1D4ED8] flex items-center gap-1"
                    >
                      <Shield className="w-3 h-3" />
                      Sealed
                    </span>
                  )}
                  <StatusPill status={item.status} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
