'use client';

import type { RefObject } from 'react';
import { useMountEffect } from '@/hooks';

interface ModalFocusProps {
  /** The dialog. Everything outside it is switched off while this is mounted. */
  dialogRef: RefObject<HTMLElement | null>;
  /** Receives focus on open. */
  initialFocusRef: RefObject<HTMLElement | null>;
}

const TABBABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * Keeps focus in the Guide for as long as it is mounted, then hands it back to
 * whatever opened it.
 *
 * `inert` rather than a native modal `<dialog>`: the top layer would cover the
 * toasts, which sit outside the Guide and have to stay on top of it.
 */
const ModalFocus: React.FC<ModalFocusProps> = ({ dialogRef, initialFocusRef }) => {
  useMountEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;

    // Toasts hold nothing to tab to, so they are left alone and stay announced.
    const outside = [...document.body.children].filter(
      (element): element is HTMLElement =>
        element instanceof HTMLElement &&
        !element.inert &&
        !element.contains(dialog) &&
        element.querySelector(TABBABLE) !== null,
    );

    for (const element of outside) element.inert = true;
    if (dialog) dialog.inert = false;
    initialFocusRef.current?.focus({ preventScroll: true });

    return () => {
      // The Guide is still on screen, fading out.
      if (dialog) dialog.inert = true;
      for (const element of outside) element.inert = false;
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
    };
  });

  return null;
};

export default ModalFocus;
