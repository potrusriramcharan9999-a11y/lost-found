import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { CAMPUS_ZONES, ITEM_CATEGORIES } from '../../constants/catalog.js';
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

/**
 * Step 3: Sealed finder ownership clues and protected reporter contact fields.
 */
export function CluesContactStep({
  isFound,
  form,
  updateField,
  privateClues,
  onAddClue,
  onUpdateClue,
  onRemoveClue,
  submitting,
  onBack,
}) {
  return (
    <div className="space-y-6 max-w-[760px]">
      {isFound && (
        <div className="bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-5">
          <div>
            <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              SEALED OWNERSHIP VERIFICATION CLUES
            </span>
            <h2 className="mt-1.5 text-[18px] font-semibold text-[#151514]">
              Private Identifying Evidence (Hidden from Public)
            </h2>
            <p className="mt-1 text-[13px] text-[#5C5B57]">
              Record details not visible in the public listing (e.g., inside contents, underneath
              initials, hidden keychain). Only Verification Agent reads the answers.
            </p>
          </div>

          <div className="space-y-4">
            {privateClues.map((clue, idx) => (
              <div key={idx} className="p-4 bg-[#FAF9F6] border border-[#E5E2D9] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono-code uppercase text-[#5C5B57]">
                    Private Clue #{idx + 1}
                  </span>
                  {privateClues.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveClue(idx)}
                      className="text-[#8C8A83] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={clue.prompt}
                  onChange={(e) => onUpdateClue(idx, 'prompt', e.target.value)}
                  placeholder="Question for claimant (e.g., What initials are written under the cap?)"
                  className="w-full px-3 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
                />
                <input
                  type="text"
                  value={clue.answer}
                  onChange={(e) => onUpdateClue(idx, 'answer', e.target.value)}
                  placeholder="Expected confidential answer (sealed from public view)"
                  className="w-full px-3 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
            ))}
          </div>

          {privateClues.length < 4 && (
            <button
              type="button"
              onClick={onAddClue}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Another Private Clue
            </button>
          )}
        </div>
      )}

      <div className="bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-5">
        <h2 className="text-[18px] font-semibold text-[#151514]">
          Reporter Contact (Protected)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Your Name or Desk *
            </label>
            <input
              type="text"
              required
              value={form.reporterName}
              onChange={(e) => updateField('reporterName', e.target.value)}
              placeholder="e.g., Alex Rivera"
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[#151514] mb-1.5">
              Campus Email or Phone *
            </label>
            <input
              type="text"
              required
              value={form.reporterContact}
              onChange={(e) => updateField('reporterContact', e.target.value)}
              placeholder="e.g., arivera@campus.edu"
              className="w-full px-3.5 py-2.5 text-[14px] bg-[#FAF9F6] border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        <div className="flex justify-between pt-3">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2 text-[13px] border border-[#D8D4C9] bg-white text-[#5C5B57] rounded-sm cursor-pointer"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#151514] text-[#FAF9F6] text-[14px] font-medium hover:bg-[#1D4ED8] disabled:opacity-60 rounded-sm cursor-pointer"
          >
            {submitting
              ? 'Submitting & Running Agents...'
              : `Submit ${isFound ? 'Found' : 'Lost'} Report & Run Discovery`}
          </button>
        </div>
      </div>
    </div>
  );
}
