import { Fragment, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { LockClosedIcon } from '@heroicons/react/24/solid';
import { CatShape, ShapeNames } from '../../game/types';
import type { ConstraintDefinition, GameBoard, ShapeId } from '../../game/types';
import { cellName, inClueScope } from '../constraints/clueText';
import { Shape } from '../shapes/Shape';
import { ShapePicker } from '../shapes/ShapePicker';
import '../deduction.css';

export type BoardTool = 'place' | 'inspect' | 'notes';

interface GridProps {
  grid: GameBoard;
  onCellClick: (row: number, col: number) => void;
  onShapeSelect: (row: number, col: number, shape: ShapeId) => void;
  flipXY?: boolean;
  tool?: BoardTool;
  pinnedScopes?: ConstraintDefinition[];
  activeScope?: ConstraintDefinition;
  inspected?: [number, number] | null;
  onInspect?: (row: number, col: number) => void;
  marks?: Record<string, ShapeId[]>;
  toggleMark?: (row: number, col: number, shape: ShapeId) => void;
  solved?: boolean;
}

const noteSymbols = ['✧', '■', '●', '▲'];

export function Grid({
  grid, onCellClick, onShapeSelect, flipXY = false, tool = 'place', pinnedScopes = [],
  activeScope, inspected, onInspect, marks = {}, toggleMark, solved = false,
}: GridProps) {
  const [picker, setPicker] = useState<[number, number] | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const width = flipXY ? grid.length : (grid[0]?.length ?? 0);
  const height = flipXY ? (grid[0]?.length ?? 0) : grid.length;

  function openCell(row: number, col: number) {
    if (solved) return;
    if (tool === 'inspect' || grid[row][col].locked) onInspect?.(row, col);
    if (grid[row][col].locked) { setPicker(null); return; }
    if (tool === 'place' && grid[row][col].shape === CatShape) onCellClick(row, col);
    setPicker([row, col]);
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, row: number, col: number) {
    const keys: Record<string, [number, number]> = {
      ArrowUp: [row - 1, col], ArrowDown: [row + 1, col], ArrowLeft: [row, col - 1], ArrowRight: [row, col + 1],
      Home: [row, 0], End: [row, width - 1],
    };
    const dest = keys[event.key];
    if (!dest) return;
    event.preventDefault();
    gridRef.current?.querySelector<HTMLButtonElement>('[data-spot="' + dest.join('-') + '"]')?.focus();
  }

  return (
    <div className="ded-grid-wrap" style={{ '--cols': width, '--rows': height } as CSSProperties}>
      <div className="ded-grid" ref={gridRef} role="group" aria-label="Puzzle board">
        <span />
        {Array.from({ length: width }, (_, col) => <span aria-hidden="true" className="ded-axis" key={col}>{col + 1}</span>)}
        {Array.from({ length: height }, (_, visualRow) => (
          <Fragment key={visualRow}>
            <span className="ded-axis" aria-hidden="true">{String.fromCharCode(65 + visualRow)}</span>
            {Array.from({ length: width }, (_, visualCol) => {
              const row = flipXY ? visualCol : visualRow;
              const col = flipXY ? visualRow : visualCol;
              const cell = grid[row][col];
              const notes = marks[[row, col].join(',')] ?? [];
              const pinCount = pinnedScopes.filter(clue => inClueScope(clue, row, col)).length;
              const active = activeScope && inClueScope(activeScope, row, col);
              const selected = inspected?.[0] === row && inspected[1] === col;
              const choosing = picker?.[0] === row && picker[1] === col;
              const location = cellName(visualRow, visualCol);
              const label = [location, ShapeNames[cell.shape], cell.locked ? 'fixed' : '', notes.length ? 'notes ' + notes.map(x => ShapeNames[x]).join(', ') : ''].filter(Boolean).join(', ');
              return (
                <button key={col + '-' + row} type="button" className="ded-cell" aria-label={label}
                  id={'cell-' + row + '-' + col} data-shape={cell.shape} data-spot={visualRow + '-' + visualCol} data-pin-count={pinCount} data-active={active || undefined}
                  data-selected={selected || choosing || undefined} data-fixed={cell.locked || undefined}
                  onKeyDown={event => moveFocus(event, visualRow, visualCol)} onClick={() => openCell(row, col)}>
                  <span className="ded-face" aria-hidden="true" key={cell.shape}><Shape type={cell.shape} isLocked={cell.locked} /></span>
                  {choosing && <span className="selection-lens" aria-hidden="true"><i /><i /><i /></span>}
                  {cell.locked && <LockClosedIcon className="ded-lock" aria-hidden="true" />}
                  {notes.length > 0 && <span className="ded-marks" aria-hidden="true">{notes.map(shape => <b key={shape} data-shape={shape}>{noteSymbols[shape]}</b>)}</span>}
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
      {picker && !solved && <ShapePicker targetCellId={'cell-' + picker.join('-')}
        cellLabel={flipXY ? cellName(picker[1], picker[0]) : cellName(...picker)} notes={tool === 'notes'}
        marked={marks[picker.join(',')]} canRestoreCat={grid[picker[0]][picker[1]].shape !== CatShape}
        onToggleCatMark={() => toggleMark?.(...picker, CatShape)}
        onRestoreCat={() => { onShapeSelect(...picker, CatShape); setPicker(null); }}
        onClose={() => setPicker(null)} onSelect={shape => {
          if (tool === 'notes') toggleMark?.(...picker, shape);
          else { onShapeSelect(...picker, shape); setPicker(null); }
        }} key={picker.join('-')} />}
    </div>
  );
}
