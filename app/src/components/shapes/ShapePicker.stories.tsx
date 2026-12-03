import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { ShapePicker } from './ShapePicker';
import type { ShapeId } from '../../game/types';

const meta = {
  title: 'Components/Shapes/ShapePicker',
  component: ShapePicker,
  parameters: { layout: 'centered' },
  args: { targetCellId: 'cell-0-0', cellLabel: 'A1', onClose: fn(), onSelect: fn<(shape: Exclude<ShapeId, 0>) => void>() },
} satisfies Meta<typeof ShapePicker>;
export default meta;
type Story = StoryObj<typeof meta>;

const render: Story['render'] = function PickerStory(args) {
  const [open, setOpen] = useState(true);
  const [marks, setMarks] = useState<ShapeId[]>([]);
  return <><button onClick={() => setOpen(true)}>Open picker</button>
    {open && <ShapePicker {...args} marked={marks} onClose={() => { args.onClose(); setOpen(false); }}
      onSelect={shape => {
        args.onSelect(shape);
        if (args.notes) setMarks(old => old.includes(shape) ? old.filter(item => item !== shape) : [...old, shape]);
        else setOpen(false);
      }} />}</>;
};

export const Default: Story = { render };
export const PencilMarks: Story = { render, args: { notes: true } };
