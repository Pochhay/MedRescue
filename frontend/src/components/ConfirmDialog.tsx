'use client';

import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Keep',
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!loading) onCancel();
      }}
      className="m-auto w-[92vw] max-w-sm rounded-2xl bg-white border border-[#E1E7E3] shadow-2xl p-6 text-[#0F2438] outline-none"
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            destructive ? 'bg-red-50 text-red-700' : 'bg-[#ECF7F1] text-[#0B5D3B]'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-bold text-[#0F2438] leading-snug">
            {title}
          </h2>
          <p id={descId} className="text-xs sm:text-sm text-[#5A6B7C] mt-1.5 leading-relaxed">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2.5">
        {/* Safe action receives initial autofocus per accessible modal guidelines */}
        <button
          type="button"
          autoFocus
          disabled={loading}
          onClick={onCancel}
          className="px-4 py-2.5 rounded-xl bg-[#F2F5F2] hover:bg-[#E5ECE7] text-[#0F2438] text-xs sm:text-sm font-semibold min-h-[44px] transition-colors disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white min-h-[44px] transition-colors disabled:opacity-50 ${
            destructive
              ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
              : 'bg-[#0B5D3B] hover:bg-[#08482D]'
          }`}
        >
          {loading ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
