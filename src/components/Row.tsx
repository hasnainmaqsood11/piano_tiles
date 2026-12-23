import { ChevronRight, type LucideIcon } from 'lucide-react';
import { audio } from '../audio/audio';

/** A row that opens another page, showing the current value so there is often no need to. */
export function LinkRow({ icon: Icon, title, detail, note = 0, onClick }: {
  icon: LucideIcon; title: string; detail: string; note?: number; onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="row ghost"
      onClick={() => {
        audio.unlock();
        audio.button(note);
        onClick();
      }}
    >
      <span className="row-icon"><Icon size={21} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block truncate text-sm text-soft">{detail}</span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-soft" />
    </button>
  );
}
