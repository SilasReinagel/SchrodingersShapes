import { Link } from 'react-router-dom';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { Shape } from '../components/shapes/Shape';
import { CatShape, CircleShape, SquareShape, TriangleShape } from '../game/types';

export function HowToPlay() {
  return (
    <main id="main-content" className="lab-width lab-manual">
      <Link className="lab-back" to="/">← Back to the lab</Link>
      <h1>How to play</h1>
      <p className="manual-lead">Make every clue true. Some cats may already be exactly where they belong.</p>
      <ol className="manual-steps">
        <li><div className="manual-token"><Shape type={CatShape} /></div><div><h2>Read a clue</h2><p>Tap a clue to light up its cells. A cat counts toward shapes while it stays in superposition. A clue that forbids a shape rules out a cat there, too.</p></div></li>
        <li><div className="manual-token"><Shape type={CircleShape} /></div><div><h2>Try a shape</h2><p>Tap an editable cell and choose its shape. Undo is always available while solving. Pencil Marks lets you keep track of possibilities.</p></div></li>
        <li><div className="manual-token"><Shape type={SquareShape} /></div><div><h2>Combine the clues</h2><p>Pin two clues to see where they cross. If a cell needs to count as two different shapes, try leaving its cat there.</p></div></li>
        <li><div className="manual-token"><Shape type={TriangleShape} /></div><div><h2>Compare discoveries</h2><p>Finish a board to share the same puzzle with a friend. The Daily Experiment gives everyone the same board for the day.</p></div></li>
      </ol>
      <Link className="lab-primary" to="/game">Play campaign <ArrowRightIcon /></Link>
    </main>
  );
}
