import React, { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon, ICONS } from '../shell/nav';
import { useEscLayer } from './escLayers';
import useFocusTrap from '../../lib/useFocusTrap';

// Phone bottom sheet: backdrop tap, Esc and the close button dismiss it; focus is trapped and restored.
// Portalled to <body> so no overflow container clips it; the backdrop blocks touch scroll of the page behind.
const BottomSheet = ({ open, onClose, title, children, className = '' }) => {
  const ref = useRef(null);
  useEscLayer(open, onClose);
  useFocusTrap(open, ref);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="absolute inset-0 touch-none bg-black/70" onClick={onClose} data-testid="sheet-backdrop" aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-2xl border border-b-0 border-slate-700 bg-[#070b14] shadow-2xl ${className}`}
      >
        <div className="flex shrink-0 items-center justify-between px-4 pt-3">
          <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
          <button type="button" data-autofocus onClick={onClose} aria-label={`Close ${title}`} className="focus-ring -mr-2 inline-flex h-11 w-11 items-center justify-center rounded-md text-slate-400 hover:text-slate-100">
            <Icon d={ICONS.close} className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    document.body,
  );
};

export default BottomSheet;
