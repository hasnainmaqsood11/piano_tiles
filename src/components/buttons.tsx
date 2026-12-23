import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { audio } from '../audio/audio';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { note?: number; children: ReactNode };

function withNote({ note = 0, onClick, ...rest }: Props) {
  return {
    type: 'button' as const,
    ...rest,
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      audio.unlock();
      audio.button(note);
      onClick?.(e);
    },
  };
}

/** The dark piano tile. Used for the one main action on a screen, and for choices. */
export function TileButton({ className = '', ...props }: Props) {
  return <button {...withNote(props)} className={`key px-5 font-semibold disabled:opacity-45 ${className}`} />;
}

/** A white piano key. */
export function IvoryButton({ className = '', ...props }: Props) {
  return <button {...withNote(props)} className={`ivory ${className}`} />;
}

/** Quiet secondary action. */
export function GhostButton({ className = '', ...props }: Props) {
  return (
    <button
      {...withNote(props)}
      className={`ghost flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line px-4 font-semibold text-ink transition-colors disabled:opacity-45 ${className}`}
    />
  );
}

export function IconButton({ label, className = '', ...props }: Props & { label: string }) {
  return (
    <button
      {...withNote(props)}
      aria-label={label}
      title={label}
      className={`ghost grid size-12 shrink-0 place-items-center rounded-full border border-line bg-panel text-ink transition-colors ${className}`}
    />
  );
}
