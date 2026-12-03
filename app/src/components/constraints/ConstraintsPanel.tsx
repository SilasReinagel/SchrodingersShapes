import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ConstraintDefinition, GameBoard } from '../../game/types';
import { getConstraintStates } from './constraintStatus';
import { ConstraintRow } from './ConstraintRow';
import { ConstraintProgress } from './ConstraintProgress';
import { createGlowFilter } from '../../constants/glowColors';

interface ConstraintsPanelProps {
  constraints: ConstraintDefinition[];
  grid: GameBoard;
  boardWidth: number;
  boardHeight: number;
  flipXY?: boolean;
}

const reorderKeys = (
  keys: string[],
  draggedKey: string,
  targetKey: string,
  placement: 'before' | 'after'
): string[] => {
  if (draggedKey === targetKey) return keys;

  const withoutDragged = keys.filter((key) => key !== draggedKey);
  const targetIndex = withoutDragged.indexOf(targetKey);
  if (targetIndex === -1) return keys;

  const insertIndex = placement === 'after' ? targetIndex + 1 : targetIndex;
  const nextKeys = [...withoutDragged];
  nextKeys.splice(insertIndex, 0, draggedKey);
  return nextKeys;
};

/**
 * ConstraintsPanel displays all puzzle constraints with:
 * - Scope indicators (3×3 grid icons showing row/column/global/cell)
 * - Operator symbols (=, ≥, ≤, ≠)
 * - Shape icons with forbidden overlays when needed
 * - Status indicators (checkmark, X, or empty)
 */
export const ConstraintsPanel: React.FC<ConstraintsPanelProps> = ({ 
  constraints, 
  grid,
  boardWidth,
  boardHeight,
  flipXY = false
}) => {
  const constraintStates = getConstraintStates(grid, constraints);
  const constraintKeys = useMemo(
    () => constraints.map((constraint, index) => `${index}:${JSON.stringify(constraint)}`),
    [constraints]
  );
  const constraintSignature = useMemo(() => constraintKeys.join('|'), [constraintKeys]);
  const [orderedKeys, setOrderedKeys] = useState<string[]>(constraintKeys);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const activeDragRef = useRef<{ key: string; pointerId: number; startY: number } | null>(null);
  
  // Swap dimensions if flipXY is true
  const displayWidth = flipXY ? boardHeight : boardWidth;
  const displayHeight = flipXY ? boardWidth : boardHeight;

  useEffect(() => {
    setOrderedKeys(constraintKeys);
    setDraggingKey(null);
  }, [constraintKeys, constraintSignature]);

  const orderedConstraints = orderedKeys
    .map((key) => {
      const originalIndex = constraintKeys.indexOf(key);
      if (originalIndex === -1) return null;

      return {
        key,
        constraint: constraints[originalIndex],
        originalIndex,
      };
    })
    .filter((item): item is { key: string; constraint: ConstraintDefinition; originalIndex: number } => item !== null);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const activeDrag = activeDragRef.current;
    if (!activeDrag) return;

    if (Math.abs(event.clientY - activeDrag.startY) < 6) return;

    event.preventDefault();
    setDraggingKey(activeDrag.key);

    const rowElements = Array.from(document.querySelectorAll<HTMLElement>('[data-constraint-key]'));
    const targetElement = rowElements.find((element) => {
      const rect = element.getBoundingClientRect();
      return event.clientY >= rect.top && event.clientY <= rect.bottom;
    });

    if (targetElement) {
      const targetKey = targetElement.dataset.constraintKey;
      if (!targetKey || targetKey === activeDrag.key) return;

      const rect = targetElement.getBoundingClientRect();
      const placement = event.clientY > rect.top + rect.height / 2 ? 'after' : 'before';
      setOrderedKeys((currentKeys) => reorderKeys(currentKeys, activeDrag.key, targetKey, placement));
      return;
    }

    const firstElement = rowElements[0];
    const lastElement = rowElements[rowElements.length - 1];

    if (firstElement && event.clientY < firstElement.getBoundingClientRect().top) {
      const targetKey = firstElement.dataset.constraintKey;
      if (targetKey) {
        setOrderedKeys((currentKeys) => reorderKeys(currentKeys, activeDrag.key, targetKey, 'before'));
      }
    }

    if (lastElement && event.clientY > lastElement.getBoundingClientRect().bottom) {
      const targetKey = lastElement.dataset.constraintKey;
      if (targetKey) {
        setOrderedKeys((currentKeys) => reorderKeys(currentKeys, activeDrag.key, targetKey, 'after'));
      }
    }
  };

  const endPointerDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activeDragRef.current?.pointerId === event.pointerId) {
      activeDragRef.current = null;
      setDraggingKey(null);
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <motion.div
      className="w-full h-full min-h-0 flex flex-col items-center"
      initial={{ x: 20, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.2 }}
    >
      {/* Outer wrapper with padding for glow effect visibility */}
      <div className="px-0 py-8 flex-1 min-h-0 flex flex-col justify-center w-full">
        <div 
          className="p-4 md:p-5 space-y-2 overflow-y-auto overflow-x-hidden"
          style={{
            borderImageSource: 'url(/art/panel_constraint_01.png)',
            borderImageSlice: '64 fill',
            borderImageWidth: '0.5',
            borderImageRepeat: 'stretch',
            borderStyle: 'solid',
            borderWidth: '55px',
            // Use filter drop-shadow for consistent glow that works with border-image
            filter: createGlowFilter(),
          }}
        >
          {/* Progress Indicator */}
          <ConstraintProgress constraintStates={constraintStates} />
          
          {/* Constraint Rows */}
          <div className="flex flex-col gap-2">
            {orderedConstraints.map(({ key, constraint, originalIndex }) => (
              <motion.div
                key={key}
                data-constraint-index={originalIndex}
                data-constraint-key={key}
                layout
                className="cursor-grab touch-none select-none active:cursor-grabbing"
                animate={{
                  opacity: draggingKey === key ? 0.45 : 1,
                  scale: draggingKey === key ? 0.98 : 1,
                }}
                transition={{ duration: 0.15 }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  event.preventDefault();
                  activeDragRef.current = { key, pointerId: event.pointerId, startY: event.clientY };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={handlePointerMove}
                onPointerUp={endPointerDrag}
                onPointerCancel={endPointerDrag}
              >
                <ConstraintRow
                  constraint={constraint}
                  status={constraintStates[originalIndex]}
                  index={originalIndex}
                  boardWidth={displayWidth}
                  boardHeight={displayHeight}
                  grid={grid}
                  flipXY={flipXY}
                />
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
