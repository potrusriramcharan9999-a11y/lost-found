import React from 'react';
import { AlertCircle } from 'lucide-react';

const TONE_CLASSES = {
  info: 'bg-[#EFF4FF] border-[#C7D7FE] text-[#1D4ED8]',
  success: 'bg-[#ECFDF5] border-[#B7F0D6] text-[#047857]',
  error: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
};

/**
 * Renders dismissible or static alert banners across workspace, investigation, and report views.
 */
export function AlertBanner({ tone = 'info', message, onDismiss, className = '' }) {
  if (!message) return null;
  const style = TONE_CLASSES[tone] || TONE_CLASSES.info;
  return (
    <div
      className={`px-4 py-3 border text-[13px] flex items-center justify-between gap-4 ${style} ${className}`}
    >
      <span className="flex items-center gap-2">
        {tone === 'error' && <AlertCircle className="w-4 h-4 shrink-0" />}
        <span>{message}</span>
      </span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-mono-code underline cursor-pointer shrink-0"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
