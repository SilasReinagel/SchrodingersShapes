import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ConstraintDefinition, 
  ConstraintState,
  GameBoard,
  isCountConstraint, 
  isCellConstraint, 
  CatShape,
  ShapeId 
} from '../../game/types';
import { ScopeIcon } from './ScopeIcon';
import { OperatorDisplay } from './OperatorDisplay';
import { ShapeIcon } from './ShapeIcon';
import { ConstraintHover } from './ConstraintHover';
import { CheckIcon, QuestionMarkCircleIcon, XMarkIcon } from '@heroicons/react/24/solid';

// Re-export for backwards compatibility
export type { ConstraintState };

interface ConstraintRowProps {
  constraint: ConstraintDefinition;
  status: ConstraintState;
  index: number;
  boardWidth: number;
  boardHeight: number;
  grid: GameBoard;
  flipXY?: boolean;
}

/**
 * Get the operator from a constraint
 * When count is 0, display as "≠" instead of "= 0×"
 */
const getOperator = (constraint: ConstraintDefinition): 'exactly' | 'at_least' | 'at_most' | 'none' | 'is' | 'is_not' => {
  if (isCountConstraint(constraint)) {
    // If count is 0, treat it as 'none' to display "≠" instead of "= 0×"
    if (constraint.rule.count === 0) {
      return 'none';
    }
    return constraint.rule.operator;
  }
  if (isCellConstraint(constraint)) {
    return constraint.rule.operator;
  }
  return 'exactly';
};

/**
 * Get the shape from a constraint
 */
const getShape = (constraint: ConstraintDefinition): ShapeId => {
  if (isCountConstraint(constraint)) {
    return constraint.rule.shape ?? CatShape;
  }
  if (isCellConstraint(constraint)) {
    return constraint.rule.shape;
  }
  return CatShape;
};

/**
 * Get the count display for a constraint
 */
const getCountDisplay = (constraint: ConstraintDefinition): string | null => {
  if (isCountConstraint(constraint)) {
    const { operator, count } = constraint.rule;
    
    // When count is 0, we display "≠" instead of "= 0×" or "0×"
    if (count === 0 || operator === 'none') {
      return null;
    }
    
    return `${count}×`;
  }
  
  // Cell constraints don't show count
  return null;
};

/**
 * Check if shape should show forbidden overlay
 */
const isForbidden = (): boolean => {
  // Don't show forbidden overlay when operator displays "≠" symbol
  // The ≠ symbol itself is sufficient to indicate the constraint
  return false;
};

/**
 * ConstraintRow renders a single constraint with:
 * [ScopeIcon] [OperatorDisplay] [Count?] [ShapeIcon] [StatusIcon]
 */
export const ConstraintRow: React.FC<ConstraintRowProps> = ({ 
  constraint, 
  status, 
  index,
  boardWidth,
  boardHeight,
  grid,
  flipXY = false
}) => {
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  
  const operator = getOperator(constraint);
  const shapeId = getShape(constraint);
  const countDisplay = getCountDisplay(constraint);
  const forbidden = isForbidden();

  useEffect(() => {
    if (!isHelpOpen) return;

    const closeHelp = (event: PointerEvent) => {
      if (rowRef.current?.contains(event.target as Node)) return;
      setIsHelpOpen(false);
      setAnchorRect(null);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsHelpOpen(false);
        setAnchorRect(null);
      }
    };

    document.addEventListener('pointerdown', closeHelp);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeHelp);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isHelpOpen]);

  const toggleHelp = () => {
    if (isHelpOpen) {
      setIsHelpOpen(false);
      setAnchorRect(null);
      return;
    }

    if (rowRef.current) {
      setAnchorRect(rowRef.current.getBoundingClientRect());
      setIsHelpOpen(true);
    }
  };

  // Background tint based on status
  const statusBgClass = status === 'satisfied'
    ? 'bg-green-500/10'
    : status === 'violated'
      ? 'bg-rose-500/10'
      : 'bg-transparent';

  return (
    <motion.div
      ref={rowRef}
      initial={{ x: 20, opacity: 0 }}
      animate={{ 
        x: 0, 
        opacity: 1,
        ...(status === 'violated' && {
          x: [0, -4, 4, -2, 2, 0]
        })
      }}
      transition={{ 
        duration: 0.3,
        delay: index * 0.1,
        ...(status === 'violated' && {
          x: { duration: 0.4, ease: 'easeInOut' }
        })
      }}
      className={`
        relative flex items-center gap-3 pl-2 pr-5 py-1.5 rounded-lg
        transition-colors duration-200
        ${statusBgClass}
      `}
    >
      <AnimatePresence>
        {isHelpOpen && (
          <ConstraintHover
            constraint={constraint}
            grid={grid}
            status={status}
            boardWidth={boardWidth}
            boardHeight={boardHeight}
            anchorRect={anchorRect}
            flipXY={flipXY}
          />
        )}
      </AnimatePresence>
      <button
        type="button"
        aria-label="Explain clue"
        aria-expanded={isHelpOpen}
        className={`
          absolute right-0.5 top-0.5 z-10 flex h-4 w-4 items-center justify-center rounded-full
          text-cyan-100/70 transition-colors hover:text-cyan-100 focus:outline-none focus:ring-1 focus:ring-cyan-300/70
          ${isHelpOpen ? 'text-cyan-100' : ''}
        `}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
        onClick={(event) => {
          event.stopPropagation();
          toggleHelp();
        }}
      >
        <QuestionMarkCircleIcon className="h-4 w-4 drop-shadow-[0_0_4px_rgba(79,195,247,0.65)]" />
      </button>
      {/* Scope indicator (grid matching board size) */}
      <div className="flex-shrink-0">
        <ScopeIcon constraint={constraint} boardWidth={boardWidth} boardHeight={boardHeight} size="md" flipXY={flipXY} />
      </div>
      
      {/* Operator and count */}
      <div className="flex items-center gap-2 text-2xl md:text-3xl font-nunito font-bold flex-1" style={{ color: '#88c9f0' }}>
        <OperatorDisplay operator={operator} className="text-2xl md:text-3xl" />
        {countDisplay && (
          <span className="tabular-nums text-2xl md:text-3xl">{countDisplay}</span>
        )}
        <ShapeIcon shapeId={shapeId} forbidden={forbidden} size="lg" />
      </div>
      
      {/* Status indicator - larger, bolder checkmarks */}
      <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
        {status === 'satisfied' && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          >
            <CheckIcon className="w-8 h-8 text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.6)]" strokeWidth={3} />
          </motion.div>
        )}
        {status === 'violated' && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 25 }}
          >
            <XMarkIcon className="w-8 h-8 text-rose-400 drop-shadow-[0_0_6px_rgba(251,113,133,0.6)]" strokeWidth={3} />
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};
