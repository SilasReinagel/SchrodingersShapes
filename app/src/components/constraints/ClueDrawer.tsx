import { memo, useState, type ReactNode } from 'react';
import { AdjustmentsHorizontalIcon, BookmarkIcon, CheckIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { BookmarkIcon as SolidBookmark } from '@heroicons/react/24/solid';
import type { ConstraintDefinition, ConstraintState, GameBoard } from '../../game/types';
import { cellName, clueObservation, clueText, inClueScope } from './clueText';
import { ArrangeList } from './ArrangeList';
import { ScopeIcon } from './ScopeIcon';

const ClueScopeIcon = memo(ScopeIcon);

interface ClueDrawerProps {
  introduction?: string;
  message?: string;
  toolsEditor?: ReactNode;
  resultButton?: ReactNode;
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

export function ClueDrawer({ introduction, message, toolsEditor, resultButton, clues, states, grid, order, setOrder, pinned, onPin, active, setActive, inspected, clearInspect }: ClueDrawerProps) {
  const [arranging, setArranging] = useState(false);
  const [detail, setDetail] = useState<number | null>(null);
  const met = states.filter(state => state === 'satisfied').length;
  const indices = order.length === clues.length ? order : clues.map((_, i) => i);
  const visible = indices.filter(i => !inspected || inClueScope(clues[i], ...inspected));

  function item(index: number) {
    const clue = clues[index];
    const { scope, rule } = clueText(clue);
    const isPinned = pinned.includes(index);
    const isMet = states[index] === 'satisfied';
    const isExpanded = detail === index;
    const PinIcon = isPinned ? SolidBookmark : BookmarkIcon;
    return <li key={index} className="ded-clue" data-satisfied={isMet || undefined} data-active={active === index || undefined} data-pinned={isPinned || undefined}>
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
          onClick={() => onPin(index)}>
          <PinIcon />
        </button>
      </div>
      {isExpanded && <p className="ded-clue-detail">{clueObservation(clue, grid)}</p>}
    </li>;
  }

  return <section className="ded-journal" aria-label="Clue journal">
    <header className="ded-panel-head"><h2>Clues</h2>
      <span className="journal-count" aria-label={met + ' of ' + clues.length + ' satisfied'}>{met} / {clues.length}</span>
      <button className="ded-text-button" aria-label={arranging ? 'Finish arranging' : 'Arrange clues and tools'}
        aria-expanded={arranging} onClick={() => setArranging(!arranging)}>{arranging ? 'Done' : <AdjustmentsHorizontalIcon />}</button>
    </header>
    {!!pinned.length && !arranging && <div className="journal-ribbons" aria-label="Pinned clues">
      {indices.filter(i => pinned.includes(i)).map(i => {
        const { scope, rule } = clueText(clues[i]);
        return <button key={i} aria-label={'Highlight pinned clue ' + scope + ', ' + rule} aria-pressed={active === i}
          onClick={() => { clearInspect(); setDetail(active === i ? null : i); setActive(active === i ? null : i); }}>
          <SolidBookmark aria-hidden="true" /><span><b>{scope}</b> {rule}</span></button>;
      })}
    </div>}
    {resultButton}
    <div className="journal-pages">
    {introduction && !arranging && <p className="journal-prompt">{introduction}</p>}
    {arranging ? <div className="ded-arrange-wrap">{toolsEditor}
      <h3>Clue order</h3>
      <ArrangeList name="Clue order" order={indices} setOrder={setOrder} label={i => {
        const text = clueText(clues[i]); return text.scope + ' · ' + text.rule;
      }} /></div> : <>
      {inspected && <div className="ded-filter"><span>Clues for {cellName(...inspected)}</span>
        <button className="ded-icon" aria-label="Show all clues" onClick={clearInspect}><XMarkIcon /></button></div>}
      <ul className="ded-clues ded-clue-scroll" aria-label={inspected ? 'Clues for selected cell' : 'Clues'}>{visible.map(item)}</ul>
      {!visible.length && inspected && <p className="ded-empty">No clues cover this cell.</p>}
      {message && <p className="journal-message">{message}</p>}
    </>}
    </div>
    {!arranging && <div className="journal-endpaper" aria-hidden="true" />}
  </section>;
}
