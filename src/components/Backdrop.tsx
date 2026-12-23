import { useEffect, useRef } from 'react';
import { GameEngine } from '../game/engine';
import { buildRules } from '../game/modes';
import { BoardRenderer, type RendererOptions } from '../game/renderer';

const FRAME = 1000 / 31;

/** The real board, quietly playing itself behind the menus. Half frame rate, to spare the battery. */
export function Backdrop({ look }: { look: RendererOptions }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<BoardRenderer | null>(null);

  useEffect(() => {
    const node = canvas.current!;
    const board = (renderer.current = new BoardRenderer(node, look));
    const engine = new GameEngine({ ...buildRules('zen', 'easy', Math.floor(Math.random() * 1e6)), speed: 1.25, maxSpeed: 1.25 });
    const step = (dt: number) => {
      const due = engine.tiles.find((t) => t.state === 'idle');
      if (due && due.row < engine.scroll + (engine.phase === 'ready' ? 2 : 1)) {
        for (const t of engine.tiles.filter((x) => x.state === 'idle' && x.row === due.row)) {
          engine.tapAt(t.lane, t.row + 0.5, t.id);
          board.strike(t, engine.scroll);
        }
      }
      engine.update(dt);
    };
    // Start mid-flow, or on a still picture if the player prefers less motion.
    for (let i = 0; i < 120; i++) step(0.04);
    board.render(engine, 0);

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (now - last < FRAME - 2) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      step(dt);
      board.render(engine, dt);
    };
    if (!look.reducedMotion) frame = requestAnimationFrame(loop);
    const observer = new ResizeObserver(() => {
      if (board.resize()) board.render(engine, 0);
    });
    observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.current = null;
    };
  }, [look]);

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
}
