import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { ITEM_CATEGORIES } from '../constants/catalog.js';
import { AlertBanner } from '../components/FeedbackBanner.jsx';
import {
  CluesContactStep,
  LocationStep,
  ReportSuccessView,
  VisionIntakeStep,
} from '../components/report/ReportSteps.jsx';

/**
 * Guided 3-step lost or found item reporting flow with Vision Agent inspection.
 */
export function ReportPage({ mode = 'lost', onCreated }) {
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
    reporterName: '',
    reporterContact: '',
  });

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
    setImagePreview(URL.createObjectURL(file));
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
        category: ITEM_CATEGORIES.includes(ext.category) ? ext.category : prev.category,
        description: prev.description || ext.suggestedDescription || '',
        primaryColor: prev.primaryColor || ext.primaryColor || '',
        secondaryColors: prev.secondaryColors || (ext.secondaryColors || []).join(', '),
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
    if (sampleKey !== 'notebook') return;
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

  function addClueRow() {
    if (privateClues.length >= 4) return;
    setPrivateClues((prev) => [...prev, { prompt: '', answer: '', category: 'identifying_detail' }]);
  }

  function updateClue(index, field, val) {
    setPrivateClues((prev) => prev.map((c, i) => (i === index ? { ...c, [field]: val } : c)));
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
    if (targetStep >= 3 && form.locationName.trim().length < 2) {
      setError('Please enter the specific building, room, or landmark.');
      setStep(2);
      return false;
    }
    return true;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validateStep(3)) return;
    setError('');
    setSubmitting(true);

    try {
      const splitCsv = (val) =>
        val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

      const outcome = await api.createReport({
        type: mode,
        title: form.title,
        category: form.category,
        description: form.description,
        primaryColor: form.primaryColor,
        secondaryColors: splitCsv(form.secondaryColors),
        brand: form.brand,
        shape: form.shape,
        material: form.material,
        distinctiveFeatures: splitCsv(form.distinctiveFeatures),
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
      });
      setSubmissionOutcome(outcome);
      onCreated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (submissionOutcome) {
    return <ReportSuccessView outcome={submissionOutcome} />;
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

      <AlertBanner tone="error" message={error} className="mt-6" />

      <form onSubmit={handleSubmit} className="mt-8 space-y-8">
        {step === 1 && (
          <VisionIntakeStep
            isFound={isFound}
            imagePreview={imagePreview}
            analyzing={analyzing}
            visionResult={visionResult}
            form={form}
            updateField={updateField}
            onFileUpload={handleFileUpload}
            onApplyDemoSample={applyDemoSample}
            onNext={() => {
              if (validateStep(2)) setStep(2);
            }}
          />
        )}

        {step === 2 && (
          <LocationStep
            isFound={isFound}
            form={form}
            updateField={updateField}
            onBack={() => setStep(1)}
            onNext={() => {
              if (validateStep(3)) setStep(3);
            }}
          />
        )}

        {step === 3 && (
          <CluesContactStep
            isFound={isFound}
            form={form}
            updateField={updateField}
            privateClues={privateClues}
            onAddClue={addClueRow}
            onUpdateClue={updateClue}
            onRemoveClue={removeClue}
            submitting={submitting}
            onBack={() => setStep(2)}
          />
        )}
      </form>
    </div>
  );
}
