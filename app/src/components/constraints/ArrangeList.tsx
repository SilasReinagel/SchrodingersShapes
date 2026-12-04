import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { ChevronUpIcon, ChevronDownIcon, Bars3Icon } from '@heroicons/react/24/outline';

function move<T>(order: T[], from: number, to: number) {
  const next = [...order];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

interface ArrangeListProps<T extends string | number> {
  name: string;
  order: T[];
  setOrder: (next: T[]) => void;
  label: (item: T) => string;
}

export function ArrangeList<T extends string | number>({ name, order, setOrder, label }: ArrangeListProps<T>) {
  const group = useRef<HTMLOListElement>(null);
  const dragRef = useRef<{ item: T; pointerId: number } | null>(null);
  const [dragging, setDragging] = useState<T | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const change = (item: T, index: number) => {
    const origin = order.indexOf(item);
    if (index === origin || index < 0 || index >= order.length) return;
    setOrder(move(order, origin, index));
    setAnnouncement(label(item) + ' moved to position ' + (index + 1) + ' of ' + order.length + '.');
  };

  function drag(event: PointerEvent<HTMLOListElement>) {
    if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) return;
    const { item } = dragRef.current;
    const list = group.current;
    if (!list) return;
    const scroller = list.closest('.journal-pages') ?? list;
    const bounds = scroller.getBoundingClientRect();
    if (event.clientY < bounds.top + 25) scroller.scrollBy(0, -12);
    if (event.clientY > bounds.bottom - 25) scroller.scrollBy(0, 12);
    const hovered = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-arrange-index]');
    if (!hovered || !list.contains(hovered)) return;
    const index = Number(hovered.dataset.arrangeIndex);
    const rect = hovered.getBoundingClientRect();
    const middle = rect.top + rect.height / 2;
    if (index > order.indexOf(item) ? event.clientY >= middle : event.clientY <= middle) change(item, index);
  }

  function stop(event: PointerEvent<HTMLOListElement>) {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragging(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return <ol className="ded-arrange-list" ref={group} aria-label={name}
    onPointerMove={drag} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
    {order.map((item, index) => <li key={item} data-arrange-index={index} data-dragging={dragging === item || undefined}>
      <button className="ded-icon ded-grab" aria-label={'Drag or use arrow keys to move ' + label(item)}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          dragRef.current = { item, pointerId: event.pointerId };
          group.current?.setPointerCapture(event.pointerId);
          setDragging(item);
        }} onKeyDown={event => {
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault(); change(item, index + (event.key === 'ArrowUp' ? -1 : 1));
          }
        }}><Bars3Icon /></button>
      <span>{label(item)}</span>
      <button className="ded-icon" disabled={index === 0} aria-label={'Move ' + label(item) + ' up'} onClick={() => change(item, index - 1)}><ChevronUpIcon /></button>
      <button className="ded-icon" disabled={index === order.length - 1} aria-label={'Move ' + label(item) + ' down'} onClick={() => change(item, index + 1)}><ChevronDownIcon /></button>
    </li>)}
    <li className="ded-sr" aria-live="polite" aria-atomic="true">{announcement}</li>
  </ol>;
}
