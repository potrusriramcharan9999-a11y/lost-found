import React from 'react';
import { Lock, MapPin } from 'lucide-react';
import { formatExactTime } from '../StatusPill.jsx';

/**
 * Side-by-side comparison cards for the lost and found item reports in an investigation.
 */
export function ComparisonCards({ lostReport, foundReport }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {[
        { label: 'LOST ITEM REPORT', tone: 'text-[#9F1239]', item: lostReport },
        { label: 'FOUND ITEM REPORT', tone: 'text-[#1D4ED8]', item: foundReport },
      ].map(({ label, tone, item }) => (
        <div key={item.id} className="bg-white border border-[#E5E2D9] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-mono-code uppercase tracking-wider ${tone}`}>
              {label} · {item.id}
            </span>
            <span className="text-[12px] text-[#5C5B57]">{formatExactTime(item.eventTime)}</span>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E5E2D9] p-4 flex items-center justify-center">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.title} className="max-h-56 object-contain" />
            ) : (
              <span className="py-16 text-xs font-mono-code text-[#8C8A83]">
                No Photograph Uploaded
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            <h2 className="text-[20px] font-semibold text-[#151514]">{item.title}</h2>
            <p className="text-[14px] text-[#5C5B57] leading-relaxed">{item.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#F1EFE9] text-[13px]">
            <div>
              <p className="text-[11px] font-mono-code text-[#8C8A83]">CATEGORY</p>
              <p className="font-medium text-[#151514]">{item.category}</p>
            </div>
            <div>
              <p className="text-[11px] font-mono-code text-[#8C8A83]">COLOR / BRAND</p>
              <p className="font-medium text-[#151514]">
                {item.primaryColor || '—'} {item.brand ? `· ${item.brand}` : ''}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-mono-code text-[#8C8A83]">LOCATION</p>
              <p className="font-medium text-[#151514] flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#8C8A83] shrink-0" />
                <span>{item.locationName}</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] font-mono-code text-[#8C8A83]">REPORTER</p>
              <p className="font-medium text-[#151514]">
                {item.reporterName}{' '}
                <span className="text-[11px] text-[#8C8A83]">({item.reporterContactMasked})</span>
              </p>
            </div>
          </div>

          {item.distinctiveFeatures?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.distinctiveFeatures.map((feat, i) => (
                <span
                  key={i}
                  className="px-2.5 py-1 text-[11px] bg-[#FAF9F6] border border-[#E5E2D9] text-[#353431]"
                >
                  {feat}
                </span>
              ))}
            </div>
          )}

          {item.type === 'found' && item.hasPrivateClues && (
            <div className="p-3 bg-[#EFF4FF] border border-[#C7D7FE] text-[12px] text-[#1D4ED8] flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {item.privateClueCount} confidential ownership clue(s) sealed by finder (hidden from
                public).
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
