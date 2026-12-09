import React from 'react';
import { ArrowRight } from 'lucide-react';
import { CAMPUS_ZONES } from '../../constants/catalog.js';

/**
 * Step 2: Campus zone, exact building/room, and incident timestamp.
 */
export function LocationStep({ isFound, form, updateField, onBack, onNext }) {
  return (
    <div className="bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-6 max-w-[720px]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
            Campus Zone *
          </label>
          <select
            value={form.locationZone}
            onChange={(e) => updateField('locationZone', e.target.value)}
            className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
          >
            {CAMPUS_ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
            Date &amp; Time {isFound ? 'Found' : 'Last Seen'} *
          </label>
          <input
            type="datetime-local"
            required
            value={form.eventTime}
            onChange={(e) => updateField('eventTime', e.target.value)}
            className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
            Exact Building, Room, or Landmark *
          </label>
          <input
            type="text"
            required
            value={form.locationName}
            onChange={(e) => updateField('locationName', e.target.value)}
            placeholder="e.g., Main Library — 2nd Floor Study Table 14"
            className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      <div className="flex justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-[13px] border border-[#D8D4C9] bg-white text-[#5C5B57] rounded-sm cursor-pointer"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
        >
          Continue <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
