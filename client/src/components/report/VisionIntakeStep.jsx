import React from 'react';
import { ArrowRight, Eye, Sparkles, Upload } from 'lucide-react';
import { ITEM_CATEGORIES } from '../../constants/catalog.js';

/**
 * Step 1: Photograph upload, Vision Agent analysis preview, and structured item attributes.
 */
export function VisionIntakeStep({
  isFound,
  imagePreview,
  analyzing,
  visionResult,
  form,
  updateField,
  onFileUpload,
  onApplyDemoSample,
  onNext,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white border border-[#E5E2D9] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#151514] flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Vision Detective Upload
            </span>
            {isFound && (
              <button
                type="button"
                onClick={() => onApplyDemoSample('notebook')}
                className="text-[11px] font-mono-code text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Prefill Demo Notebook
              </button>
            )}
          </div>

          <label className="block border border-dashed border-[#C9C5B8] bg-[#FAF9F6] hover:border-[#1D4ED8] transition-colors p-6 text-center cursor-pointer">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onFileUpload}
              className="hidden"
            />
            {imagePreview ? (
              <img
                src={imagePreview}
                alt="Uploaded item preview"
                className="mx-auto max-h-56 object-contain"
              />
            ) : (
              <div className="space-y-2 py-6">
                <Upload className="w-6 h-6 mx-auto text-[#5C5B57]" />
                <p className="text-[13px] font-medium text-[#151514]">
                  Click to upload photograph
                </p>
                <p className="text-[11px] text-[#8C8A83]">JPEG, PNG, or WebP up to 5 MB</p>
              </div>
            )}
          </label>

          {analyzing && (
            <p className="text-[12px] font-mono-code text-[#1D4ED8]">
              Running Vision Agent inspection...
            </p>
          )}

          {visionResult && (
            <div
              className={`p-3.5 border text-[12px] space-y-1 ${
                visionResult.aiAvailable
                  ? 'bg-[#ECFDF5] border-[#B7F0D6] text-[#047857]'
                  : 'bg-[#FEF6EC] border-[#FDE6BA] text-[#92400E]'
              }`}
            >
              <p className="font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {visionResult.aiAvailable
                  ? `Gemini Vision (${visionResult.modelUsed}) Extracted Traits`
                  : 'Manual Fallback Mode (Gemini Key Not Configured)'}
              </p>
              <p className="leading-relaxed">{visionResult.extracted?.confidenceNote}</p>
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-[#E5E2D9] p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Item Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., Navy Moleskine Hardcover Notebook"
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Category *
            </label>
            <select
              value={form.category}
              onChange={(e) => updateField('category', e.target.value)}
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            >
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Primary Color
            </label>
            <input
              type="text"
              value={form.primaryColor}
              onChange={(e) => updateField('primaryColor', e.target.value)}
              placeholder="e.g., Cobalt Blue, Black, Navy"
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Brand (if visible)
            </label>
            <input
              type="text"
              value={form.brand}
              onChange={(e) => updateField('brand', e.target.value)}
              placeholder="e.g., Hydro Flask, Apple, Moleskine"
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Material &amp; Finish
            </label>
            <input
              type="text"
              value={form.material}
              onChange={(e) => updateField('material', e.target.value)}
              placeholder="e.g., Woven canvas, Stainless steel"
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Distinctive Characteristics (comma separated)
            </label>
            <input
              type="text"
              value={form.distinctiveFeatures}
              onChange={(e) => updateField('distinctiveFeatures', e.target.value)}
              placeholder="e.g., Cobalt elastic strap, tilted diamond sticker, silver zipper"
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Detailed Description *
            </label>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Describe visible wear, stickers, accessories, or context..."
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onNext}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
          >
            Continue to Location <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
