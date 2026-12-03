import { memo } from 'react';
import { ShapeNames, type ShapeId } from '../../game/types';

interface ShapeProps {
  type: ShapeId;
  className?: string;
  isLocked?: boolean;
  layoutId?: string;
}
const positions = ['0%', '33.333333%', '66.666667%', '100%'];

export const Shape = memo(function Shape({ type, className = '' }: ShapeProps) {
  return <span role="img" aria-label={ShapeNames[type]} className={'lab-token ' + className}
    style={{ backgroundPositionX: positions[type] }} />;
});
