import { memo, useRef, useState } from 'react';
import { AdjustmentsHorizontalIcon, BookmarkIcon, CheckIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { BookmarkIcon as SolidBookmark } from '@heroicons/react/24/solid';
import type { ConstraintDefinition, ConstraintState, GameBoard } from '../../game/types';
import { cellName, clueObservation, clueText, inClueScope } from './clueText';
import { ArrangeList } from './ArrangeList';
import { ScopeIcon } from './ScopeIcon';

const ClueScopeIcon = memo(ScopeIcon);

interface ClueDrawerProps {
  clues: ConstraintDefinition[];
  states: ConstraintState[];
  grid: GameBoard;
  order: number[];
  setOrder: (order: number[]) => void;
  pinned: number[];
  onPin: (index: number) => void;
  active: number | null;
  setActive: (index: number | null) => void;
  inspected: [number, number] | null;
  clearInspect: () => void;
}

export function ClueDrawer({ clues, states, grid, order, setOrder, pinned, onPin, active, setActive, inspected, clearInspect }: ClueDrawerProps) {
  const journal = useRef<HTMLElement>(null);
  const [arranging, setArranging] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const met = states.filter(state => state === 'satisfied').length;
  const indices = order.length === clues.length ? order : clues.map((_, i) => i);
  const visible = indices.filter(i => !pinned.includes(i) && (!inspected || inClueScope(clues[i], ...inspected)));
  const pinnedInOrder = indices.filter(i => pinned.includes(i));

  function item(index: number) {
    const clue = clues[index];
    const { scope, rule } = clueText(clue);
    const isPinned = pinned.includes(index);
    const isMet = states[index] === 'satisfied';
    const isExpanded = detail === index;
    const PinIcon = isPinned ? SolidBookmark : BookmarkIcon;
    return <li key={index} className="ded-clue" data-active={active === index || undefined} data-pinned={isPinned || undefined}>
      <div className="ded-clue-line">
        <button className="ded-clue-main" aria-expanded={isExpanded} aria-label={scope + ', ' + rule + ', ' + (isMet ? 'satisfied' : 'open')}
          onFocus={() => setActive(index)}
          onBlur={() => setActive(detail)}
          onClick={() => { setDetail(isExpanded ? null : index); setActive(isExpanded ? null : index); }}>
          <span className="ded-scope-icon" aria-hidden="true"><ClueScopeIcon constraint={clue} boardHeight={grid.length} boardWidth={grid[0].length} size="sm" /></span>
          <span className="ded-clue-copy"><small>{scope}</small><strong>{rule}</strong></span>
          <span className={'ded-state ' + (isMet ? 'ded-met' : '')} aria-hidden="true">{isMet ? <CheckIcon /> : <i />}</span>
        </button>
        <button className="ded-icon ded-pin" aria-label={(isPinned ? 'Unpin ' : 'Pin ') + scope + ', ' + rule}
          data-pin-index={index} disabled={!isPinned && pinned.length >= 2} aria-pressed={isPinned}
          onClick={event => {
            const refocus = document.activeElement === event.currentTarget;
            onPin(index);
            setActive(detail);
            if (refocus) requestAnimationFrame(() => {
              const target = journal.current?.querySelector<HTMLButtonElement>('button[data-pin-index="' + index + '"]') ?? journal.current?.querySelector<HTMLButtonElement>('.ded-panel-head button');
              target?.focus({ preventScroll: true });
            });
          }}>
          <PinIcon />
        </button>
      </div>
      {isExpanded && <p className="ded-clue-detail">{clueObservation(clue, grid)}</p>}
    </li>;
  }

  return <section ref={journal} className="ded-journal" aria-label="Clue journal">
    <header className="ded-panel-head"><h2>Clue journal</h2>
      <button className="ded-text-button" aria-label={arranging ? 'Finish arranging clues' : 'Arrange clues'}
        aria-pressed={arranging} onClick={() => setArranging(!arranging)}><AdjustmentsHorizontalIcon />{arranging ? 'Done' : 'Arrange'}</button>
    </header>
    <div className="ded-progress"><span><strong>{met}</strong> of {clues.length} satisfied</span>
      <progress aria-label="Clues satisfied" value={met} max={clues.length || 1} /></div>
    {pinnedInOrder.length > 0 && <div className="ded-pinned"><h3><SolidBookmark />Pinned <span>{pinnedInOrder.length === 2 ? 'Unpin one to switch' : '1 / 2'}</span></h3>
      <ul className="ded-clues">{pinnedInOrder.map(item)}</ul></div>}
    {arranging ? <div className="ded-arrange-wrap">
      <h3>Clue order</h3>
      <ArrangeList name="Clue order" order={indices} setOrder={setOrder} label={i => {
        const text = clueText(clues[i]); return text.scope + ' · ' + text.rule;
      }} /></div> : <>
      {inspected && <div className="ded-filter"><span>Clues for {cellName(...inspected)}</span>
        <button className="ded-icon" aria-label="Show all clues" onClick={clearInspect}><XMarkIcon /></button></div>}
      <ul className="ded-clues ded-clue-scroll" aria-label={inspected ? 'Clues for selected cell' : 'Clues'}>{visible.map(item)}</ul>
      {!visible.length && inspected && <p className="ded-empty">{pinnedInOrder.some(i => inClueScope(clues[i], ...inspected)) ? 'Relevant clues are pinned above.' : 'No clues cover this cell.'}</p>}
    </>}
  </section>;
}
