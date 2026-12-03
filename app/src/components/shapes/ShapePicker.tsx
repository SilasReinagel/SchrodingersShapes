import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import { CatShape, CircleShape, ShapeNames, SquareShape, TriangleShape } from '../../game/types';
import type { ShapeId } from '../../game/types';
import { Shape } from './Shape';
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
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <dialog ref={dialog} className="ded-picker" aria-labelledby={title}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <div className="ded-picker-heading">
        <div>
          <small>{cellLabel ? 'Cell ' + cellLabel : targetCellId}</small>
          <h2 id={title}>{notes ? 'Pencil in possibilities' : 'Choose a shape'}</h2>
        </div>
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
