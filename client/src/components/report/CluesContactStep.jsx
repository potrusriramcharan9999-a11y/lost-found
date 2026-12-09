import React from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';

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
