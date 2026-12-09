import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { AgentTimeline } from '../components/AgentTimeline.jsx';

const CATEGORIES = [
  'Backpack & Bags',
  'Drinkware',
  'Wallets & Cards',
  'Audio & Tech',
  'Notebooks & Stationery',
  'ID & Badges',
  'Keys',
  'Clothing & Eyewear',
  'Other',
];

const CAMPUS_ZONES = [
  'Library & Commons',
  'Engineering Quad',
  'Student Union',
  'Science Center',
  'Athletics & Rec',
  'Dining & Cafes',
  'Residence Halls',
  'Transit & Parking',
];

export function ReportPage({ mode = 'lost', onCreated }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isFound = mode === 'found';

  const [step, setStep] = useState(1);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [imagePreview, setImagePreview] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageMime, setImageMime] = useState('');
  const [visionResult, setVisionResult] = useState(null);
  const [visionTrace, setVisionTrace] = useState(null);

  const [form, setForm] = useState({
    title: '',
    category: 'Notebooks & Stationery',
    description: '',
    primaryColor: '',
    secondaryColors: '',
    brand: '',
    shape: '',
    material: '',
    distinctiveFeatures: '',
    locationName: '',
    locationZone: 'Engineering Quad',
    eventTime: new Date().toISOString().slice(0, 16),
    reporterName: user?.name || '',
    reporterContact: user?.email || '',
  });

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        reporterName: prev.reporterName || user.name,
        reporterContact: prev.reporterContact || user.email,
      }));
    }
  }, [user]);

  const [privateClues, setPrivateClues] = useState([
    { prompt: '', answer: '', category: 'unique_mark' },
  ]);

  const [submissionOutcome, setSubmissionOutcome] = useState(null);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    const localPreview = URL.createObjectURL(file);
    setImagePreview(localPreview);
    setAnalyzing(true);

    try {
      const res = await api.analyzeImage(file, {
        title: form.title,
        category: form.category,
        primaryColor: form.primaryColor,
      });
      setImageUrl(res.imageUrl);
      setImageMime(res.imageMime);
      setVisionResult(res);
      setVisionTrace(res.visionTrace);

      const ext = res.extracted || {};
      setForm((prev) => ({
        ...prev,
        title: prev.title || ext.suggestedTitle || ext.itemType || '',
        category: CATEGORIES.includes(ext.category) ? ext.category : prev.category,
        description: prev.description || ext.suggestedDescription || '',
        primaryColor: prev.primaryColor || ext.primaryColor || '',
        secondaryColors:
          prev.secondaryColors || (ext.secondaryColors || []).join(', '),
        brand: prev.brand || ext.brand || '',
        shape: prev.shape || ext.shape || '',
        material: prev.material || ext.material || '',
        distinctiveFeatures:
          prev.distinctiveFeatures || (ext.distinctiveFeatures || []).join(', '),
      }));
    } catch (err) {
      setError(err.message || 'Image upload failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  function applyDemoSample(sampleKey) {
    if (sampleKey === 'notebook') {
      setImagePreview('/uploads/demo-notebook.svg');
      setImageUrl('/uploads/demo-notebook.svg');
      setImageMime('image/svg+xml');
      setForm((prev) => ({
        ...prev,
        title: 'Found Navy Hardcover Notebook with Cobalt Strap',
        category: 'Notebooks & Stationery',
        description:
          'Found on drafting desk in Architecture Studio North Annex. Navy hardcover Moleskine-style notebook with cobalt blue elastic closure, ivory cover label, and blue ribbon bookmark.',
        primaryColor: 'Navy',
        secondaryColors: 'Cobalt Blue, Ivory',
        brand: 'Moleskine',
        shape: 'A5 Hardcover',
        material: 'Hardcover paperboard',
        distinctiveFeatures: 'Cobalt elastic strap, Ivory front label, Blue bookmark ribbon',
        locationName: 'Architecture Studio — Desk 4B',
        locationZone: 'Engineering Quad',
      }));
      if (isFound) {
        setPrivateClues([
          {
            prompt: 'What project title or name is handwritten on the inside title page?',
            answer: 'Civic Timber Pavilion Studio III',
            category: 'specific_contents',
          },
        ]);
      }
    }
  }

  function addClueRow() {
    if (privateClues.length >= 4) return;
    setPrivateClues((prev) => [...prev, { prompt: '', answer: '', category: 'identifying_detail' }]);
  }

  function updateClue(index, field, val) {
    setPrivateClues((prev) =>
      prev.map((c, i) => (i === index ? { ...c, [field]: val } : c))
    );
  }

  function removeClue(index) {
    setPrivateClues((prev) => prev.filter((_, i) => i !== index));
  }

  function validateStep(targetStep) {
    setError('');
    if (targetStep >= 2) {
      if (form.title.trim().length < 3) {
        setError('Please enter an item title (at least 3 characters) before continuing.');
        setStep(1);
        return false;
      }
      if (form.description.trim().length < 8) {
        setError('Please add a detailed description (at least 8 characters) before continuing.');
        setStep(1);
        return false;
      }
    }
    if (targetStep >= 3) {
      if (form.locationName.trim().length < 2) {
        setError('Please enter the specific building, room, or landmark.');
        setStep(2);
        return false;
      }
    }
    return true;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validateStep(3)) return;
    setError('');
    setSubmitting(true);

    try {
      const payload = {
        type: mode,
        title: form.title,
        category: form.category,
        description: form.description,
        primaryColor: form.primaryColor,
        secondaryColors: form.secondaryColors
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        brand: form.brand,
        shape: form.shape,
        material: form.material,
        distinctiveFeatures: form.distinctiveFeatures
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        locationName: form.locationName,
        locationZone: form.locationZone,
        eventTime: new Date(form.eventTime).toISOString(),
        reporterName: form.reporterName,
        reporterContact: form.reporterContact,
        imageUrl,
        imageMime,
        imageAnalysis: visionResult || {},
        analysisSource: visionResult?.analysisSource || 'manual_fallback',
        visionTrace,
        privateClues: isFound
          ? privateClues.filter((c) => c.prompt.trim() && c.answer.trim())
          : [],
      };

      const outcome = await api.createReport(payload);
      setSubmissionOutcome(outcome);
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (submissionOutcome) {
    const { report, discoveredMatches, agentEvents } = submissionOutcome;
    return (
      <div className="max-w-[960px] mx-auto px-6 py-12 space-y-8 animate-reveal">
        <div className="bg-white border border-[#E5E2D9] p-8">
          <div className="flex items-center gap-2 text-[#047857] text-[12px] font-mono-code uppercase tracking-wider">
            <CheckCircle2 className="w-4 h-4" />
            REPORT REGISTERED · {report.id}
          </div>
          <h1 className="mt-3 text-[32px] font-semibold text-[#151514]">
            {report.title}
          </h1>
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
                        · {m.discoveredDirection === 'found_to_lost' ? 'Reverse Discovery' : 'Proactive Scan'}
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
          <h2 className="text-[18px] font-semibold text-[#151514]">
            Orchestrator Execution Trace
          </h2>
          <AgentTimeline runs={agentEvents} />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[980px] mx-auto px-6 py-10 lg:py-14 animate-reveal">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E5E2D9]">
        <div>
          <span className="text-[11px] font-mono-code uppercase tracking-[0.16em] text-[#1D4ED8]">
            {isFound ? 'FOUND ITEM INTAKE' : 'LOST ITEM INTAKE'}
          </span>
          <h1 className="mt-2 text-[34px] font-semibold tracking-[-0.025em] text-[#151514]">
            {isFound ? 'Report a Found Item' : 'Report a Lost Belonging'}
          </h1>
          <p className="mt-1.5 text-[15px] text-[#5C5B57]">
            {isFound
              ? 'Upload a photo and seal private identifying clues so only the rightful owner can verify.'
              : 'Describe your item and upload any reference photo so our Matching Agent can scan campus finds.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-[12px] font-mono-code">
          <Link
            to={isFound ? '/report/lost' : '/report/found'}
            className="px-3 py-1.5 border border-[#D8D4C9] bg-white text-[#5C5B57] hover:text-[#151514] rounded-sm"
          >
            Switch to {isFound ? 'Lost Report' : 'Found Report'}
          </Link>
        </div>
      </div>

      {/* Stepper indicator */}
      <div className="mt-8 grid grid-cols-3 gap-3">
        {[
          { n: 1, label: '1. Visual Intake & Traits' },
          { n: 2, label: '2. Location & Timeline' },
          { n: 3, label: isFound ? '3. Private Clues & Submit' : '3. Contact & Submit' },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStep(s.n)}
            className={`py-2.5 px-3 text-left text-[12px] font-medium border transition-colors cursor-pointer ${
              step === s.n
                ? 'bg-[#151514] text-[#FAF9F6] border-[#151514]'
                : step > s.n
                  ? 'bg-white text-[#151514] border-[#151514]'
                  : 'bg-white text-[#8C8A83] border-[#E5E2D9]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-6 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 space-y-8">
        {step === 1 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Image Upload & Vision Analysis */}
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
                      onClick={() => applyDemoSample('notebook')}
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
                    onChange={handleFileUpload}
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
                      <p className="text-[11px] text-[#8C8A83]">
                        JPEG, PNG, or WebP up to 5 MB
                      </p>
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
                    <p className="leading-relaxed">
                      {visionResult.extracted?.confidenceNote}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Structured Attributes */}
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
                    {CATEGORIES.map((c) => (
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
                  onClick={() => {
                    if (validateStep(2)) setStep(2);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
                >
                  Continue to Location <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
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
                onClick={() => setStep(1)}
                className="px-4 py-2 text-[13px] border border-[#D8D4C9] bg-white text-[#5C5B57] rounded-sm cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep(3)) setStep(3);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#151514] text-[#FAF9F6] text-[13px] font-medium hover:bg-[#1D4ED8] rounded-sm cursor-pointer"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 max-w-[760px]">
            {isFound && (
              <div className="bg-white border border-[#E5E2D9] p-6 sm:p-8 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      SEALED OWNERSHIP VERIFICATION CLUES
                    </span>
                    <h2 className="mt-1.5 text-[18px] font-semibold text-[#151514]">
                      Private Identifying Evidence (Hidden from Public)
                    </h2>
                    <p className="mt-1 text-[13px] text-[#5C5B57]">
                      Record details not visible in the public listing (e.g., inside contents,
                      underneath initials, hidden keychain). Only Verification Agent reads the
                      answers.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {privateClues.map((clue, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-[#FAF9F6] border border-[#E5E2D9] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono-code uppercase text-[#5C5B57]">
                          Private Clue #{idx + 1}
                        </span>
                        {privateClues.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeClue(idx)}
                            className="text-[#8C8A83] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={clue.prompt}
                        onChange={(e) => updateClue(idx, 'prompt', e.target.value)}
                        placeholder="Question for claimant (e.g., What initials are written under the cap?)"
                        className="w-full px-3 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
                      />
                      <input
                        type="text"
                        value={clue.answer}
                        onChange={(e) => updateClue(idx, 'answer', e.target.value)}
                        placeholder="Expected confidential answer (sealed from public view)"
                        className="w-full px-3 py-2 text-[13px] bg-white border border-[#D8D4C9] focus:outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  ))}
                </div>

                {privateClues.length < 4 && (
                  <button
                    type="button"
                    onClick={addClueRow}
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
                  onClick={() => setStep(2)}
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
        )}
      </form>
    </div>
  );
}
