import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { OVERLAY_Z_INDEX } from '../../constants/overlayZIndex';

interface DialogFrameProps {
  /** Id of the heading that names the dialog. */
  labelledBy: string;
  zIndex?: number;
  /** Runs on a backdrop click and on Escape. Leave out for a dialog that needs an explicit choice. */
  onDismiss?: () => void;
  /** False when the dialog already handles Escape itself. */
  dismissOnEscape?: boolean;
  /** Keeps pointer events from listeners outside the dialog, such as an open menu behind it. */
  isolatePointer?: boolean;
  /** Width, height and layout of the panel. */
  className?: string;
  children: React.ReactNode;
}

const stopPropagation = (event: React.SyntheticEvent) => event.stopPropagation();

/** The frame of every dialog: portal, backdrop and panel (a bottom sheet on phones). */
const DialogFrame: React.FC<DialogFrameProps> = ({
  labelledBy,
  zIndex = OVERLAY_Z_INDEX.CHILD_MODAL,
  onDismiss,
  dismissOnEscape = true,
  isolatePointer = false,
  className = 'max-w-lg',
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    const panel = panelRef.current;
    if (!panel?.contains(opener)) panel?.focus({ preventScroll: true });

    return () => {
      // Another dialog may have taken the focus in the meantime.
      const isFocusLost = !document.activeElement || document.activeElement === document.body;
      if (isFocusLost && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const pointerProps = isolatePointer ? { onMouseDown: stopPropagation, onPointerDown: stopPropagation } : {};

  return createPortal(
    <div
      style={{ zIndex }}
      className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-4"
      onClick={stopPropagation}
      {...pointerProps}
    >
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onDismiss}
        className="absolute inset-0 bg-emerald-950/45 lg:backdrop-blur-[3px]"
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.18 }}
        onKeyDown={(event) => {
          const isOwnKey = panelRef.current?.contains(event.target as Node);
          if (event.key !== 'Escape' || !onDismiss || !dismissOnEscape || !isOwnKey || event.defaultPrevented) return;
          event.stopPropagation();
          onDismiss();
        }}
        className={`ui-modal ${className}`}
      >
        {children}
      </motion.div>
    </div>,
    document.body,
  );
};

export default DialogFrame;
