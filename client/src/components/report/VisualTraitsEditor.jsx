import React from 'react';
import { RefreshCw, Save, Sparkles } from 'lucide-react';
import { ITEM_CATEGORIES } from '../../constants/catalog.js';

/**
 * Displays and allows editing or Gemini re-analysis of a report's structured visual attributes.
 */
export function VisualTraitsEditor({
  report,
  editForm,
  setEditForm,
  saving,
  reanalyzing,
  onSaveTraits,
  onReanalyze,
}) {
  return (
    <div className="bg-white border border-[#E5E2D9] p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[18px] font-semibold text-[#151514] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#1D4ED8]" /> Structured Visual Traits
        </h2>
        {report.imageUrl && (
          <button
            type="button"
            onClick={onReanalyze}
            disabled={reanalyzing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium border border-[#D8D4C9] bg-[#FAF9F6] hover:border-[#151514] rounded-sm cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reanalyzing ? 'animate-spin' : ''}`} />
            {reanalyzing ? 'Analyzing...' : 'Re-run Vision AI'}
          </button>
        )}
      </div>

      <form onSubmit={onSaveTraits} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">Category</label>
            <select
              value={editForm.category}
              onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            >
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">
              Primary Color
            </label>
            <input
              type="text"
              value={editForm.primaryColor}
              onChange={(e) => setEditForm((p) => ({ ...p, primaryColor: e.target.value }))}
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">Brand</label>
            <input
              type="text"
              value={editForm.brand}
              onChange={(e) => setEditForm((p) => ({ ...p, brand: e.target.value }))}
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">Material</label>
            <input
              type="text"
              value={editForm.material}
              onChange={(e) => setEditForm((p) => ({ ...p, material: e.target.value }))}
              className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-[#5C5B57] mb-1">
            Distinctive Features (comma separated)
          </label>
          <input
            type="text"
            value={editForm.distinctiveFeatures}
            onChange={(e) => setEditForm((p) => ({ ...p, distinctiveFeatures: e.target.value }))}
            className="w-full px-3 py-2 text-[13px] bg-[#FAF9F6] border border-[#D8D4C9]"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Updating & Re-Scanning...' : 'Save Corrections & Re-Scan Matches'}
        </button>
      </form>
    </div>
  );
}
