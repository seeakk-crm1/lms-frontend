import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type React from 'react';

/** Phones, in either orientation, keep the stage menu on the card instead. */
const DRAG_SCREEN_QUERY = '(min-width: 640px) and (min-height: 480px)';
const EDGE_SIZE = 72;
const MAX_SCROLL_PER_FRAME = 16;

const subscribeToScreen = (onChange: () => void) => {
  const query = window.matchMedia(DRAG_SCREEN_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** -1 … 1: how far into the left or right edge zone the pointer is. */
const getEdgePull = (board: HTMLElement, clientX: number): number => {
  const { left, right } = board.getBoundingClientRect();
  const intoLeft = EDGE_SIZE - (clientX - left);
  const intoRight = EDGE_SIZE - (right - clientX);
  if (intoLeft > 0) return -Math.min(1, intoLeft / EDGE_SIZE);
  if (intoRight > 0) return Math.min(1, intoRight / EDGE_SIZE);
  return 0;
};

interface UsePipelineDragOptions {
  canDrop: (leadId: string, stageId: string) => boolean;
  onDrop: (leadId: string, stageId: string) => void;
}

/**
 * Native drag and drop of cards between board columns. Columns are found by their `data-stage-id`.
 * The browser starts a drag only after the pointer is pressed and moved (long press on touch screens).
 */
export const usePipelineDrag = ({ canDrop, onDrop }: UsePipelineDragOptions) => {
  const isDragEnabled = useSyncExternalStore(subscribeToScreen, () => window.matchMedia(DRAG_SCREEN_QUERY).matches);
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [overStageId, setOverStageId] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const edgePullRef = useRef(0);

  const startDrag = useCallback((event: React.DragEvent<HTMLElement>, leadId: string) => {
    // Ignores text, links and menus inside the card that are dragged on their own.
    if (event.target !== event.currentTarget) return;
    event.dataTransfer.setData('application/x-seeakk-lead', leadId);
    event.dataTransfer.effectAllowed = 'move';
    setDraggedLeadId(leadId);
  }, []);

  const endDrag = useCallback(() => {
    edgePullRef.current = 0;
    setDraggedLeadId(null);
    setOverStageId(null);
  }, []);

  useEffect(() => {
    if (!draggedLeadId) return undefined;
    let frame = 0;
    const scroll = () => {
      if (boardRef.current && edgePullRef.current) {
        boardRef.current.scrollLeft += edgePullRef.current * MAX_SCROLL_PER_FRAME;
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    // `dragend` is lost when a refresh removes the dragged card. Pointer moves only resume after a drag has ended.
    window.addEventListener('pointermove', endDrag);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', endDrag);
    };
  }, [draggedLeadId, endDrag]);

  const findDropStage = (event: React.DragEvent): string | null => {
    const stageId = (event.target as Element).closest<HTMLElement>('[data-stage-id]')?.dataset.stageId;
    return draggedLeadId && stageId && canDrop(draggedLeadId, stageId) ? stageId : null;
  };

  const boardProps = {
    ref: boardRef,
    onDragOver: (event: React.DragEvent<HTMLDivElement>) => {
      if (!draggedLeadId) return;
      edgePullRef.current = getEdgePull(event.currentTarget, event.clientX);
      const stageId = findDropStage(event);
      if (stageId) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      }
      setOverStageId(stageId);
    },
    onDragLeave: (event: React.DragEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      edgePullRef.current = 0;
      setOverStageId(null);
    },
    onDrop: (event: React.DragEvent<HTMLDivElement>) => {
      const stageId = findDropStage(event);
      if (!draggedLeadId || !stageId) return;
      event.preventDefault();
      endDrag();
      onDrop(draggedLeadId, stageId);
    },
  };

  return { isDragEnabled, draggedLeadId, overStageId, boardProps, startDrag, endDrag };
};
