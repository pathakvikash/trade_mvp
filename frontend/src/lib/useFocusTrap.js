import { useEffect } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])';

// While `open`: move focus into `ref`, keep Tab inside it, and give focus back to the opener on close.
const useFocusTrap = (open, ref) => {
  useEffect(() => {
    const node = ref.current;
    if (!open || !node) return undefined;
    const prev = document.activeElement;
    (node.querySelector('[data-autofocus]') || node.querySelector(FOCUSABLE) || node).focus?.({ preventScroll: true });
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const els = [...node.querySelectorAll(FOCUSABLE)];
      if (!els.length) { e.preventDefault(); return; }
      const [first, last] = [els[0], els[els.length - 1]];
      if (e.shiftKey && (document.activeElement === first || !node.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !node.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (prev?.isConnected) prev.focus?.({ preventScroll: true });
    };
  }, [open, ref]);
};

export default useFocusTrap;
