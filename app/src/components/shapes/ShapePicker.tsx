import { useLayoutEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { CatShape, CircleShape, ShapeNames, SquareShape, TriangleShape } from '../../game/types';
import type { ShapeId } from '../../game/types';
import { Shape } from './Shape';
import { pickerPosition } from './pickerPosition';
import '../deduction.css';

interface ShapePickerProps {
  position?: { x: number; y: number };
  cellRect?: { x: number; y: number; width: number; height: number };
  targetCellId: string;
  cellLabel?: string;
  notes?: boolean;
  marked?: ShapeId[];
  canRestoreCat?: boolean;
  onRestoreCat?: () => void;
  onToggleCatMark?: () => void;
  onSelect: (shape: Exclude<ShapeId, 0>) => void;
  onClose: () => void;
}

export const PICKER_WIDTH = 320;
export const PICKER_HEIGHT = 180;

export function ShapePicker({
  onSelect, onClose, cellLabel, targetCellId, notes = false, marked = [],
  canRestoreCat, onRestoreCat, onToggleCatMark,
}: ShapePickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const anchor = document.getElementById(targetCellId);
    const opener = anchor ?? document.activeElement;
    const viewport = window.visualViewport;
    element.show();
    function place() {
      if (!element) return;
      const rect = anchor?.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const right = left + (viewport?.width ?? window.innerWidth);
      const bottom = top + (viewport?.height ?? window.innerHeight);
      const bounds = { left, top, right, bottom };
      const pos = rect ? pickerPosition(rect, box, bounds, anchor?.closest('.ded-board-stage')?.getBoundingClientRect())
        : { x: (right + left - box.width) / 2, y: (bottom + top - box.height) / 2 };
      element.style.left = pos.x + 'px';
      element.style.top = pos.y + 'px';
    }
    function dismiss(event: Event) {
      if (event.target instanceof Node && !element?.contains(event.target) && !anchor?.contains(event.target)) close.current();
    }
    function escape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); close.current(); }
    }
    place();
    element.querySelector<HTMLElement>('.ded-options button')?.focus({ preventScroll: true });
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('focusin', dismiss);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    viewport?.addEventListener('resize', place);
    return () => {
      const restore = element.contains(document.activeElement) || document.activeElement === document.body;
      document.removeEventListener('pointerdown', dismiss, true);
      document.removeEventListener('focusin', dismiss);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      viewport?.removeEventListener('resize', place);
      element.close();
      if (restore && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [targetCellId]);

  return createPortal(
    <dialog ref={dialog} className="ded-picker" aria-labelledby={title}>
      <div className="ded-picker-heading">
        <h2 id={title}>{notes ? 'Pencil marks' : 'Choose a shape'} <small>{cellLabel}</small></h2>
        <button className="ded-icon" aria-label="Close shape picker" onClick={onClose}><XMarkIcon /></button>
      </div>
      <div className="ded-options" data-four={notes && !!onToggleCatMark || undefined}>
        {notes && onToggleCatMark && <button onClick={onToggleCatMark} aria-pressed={marked.includes(CatShape)}>
          <span aria-hidden="true"><Shape type={CatShape} /></span>Cat
        </button>}
        {([SquareShape, CircleShape, TriangleShape] as const).map(shape => (
          <button key={shape} onClick={() => onSelect(shape)} aria-pressed={notes ? marked.includes(shape) : undefined}>
            <span aria-hidden="true"><Shape type={shape} /></span>{ShapeNames[shape]}
          </button>
        ))}
      </div>
      {notes && <button className="ded-picker-done" onClick={onClose}>Done</button>}
      {canRestoreCat && !notes && <button className="ded-picker-done" onClick={onRestoreCat}>Restore cat</button>}
    </dialog>, document.body,
  );
}
