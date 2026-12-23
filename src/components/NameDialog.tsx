import { useState } from 'react';
import { cleanName, MAX_NAME, settingsStore, updateSettings } from '../utils/settings';
import { GhostButton, TileButton } from './buttons';
import { Dialog } from './Dialog';

export function NameDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState(() => {
    const saved = settingsStore.get().playerName;
    return saved === 'Player' ? '' : saved;
  });
  const save = () => {
    updateSettings({ playerName: cleanName(name) });
    onClose();
  };
  return (
    <Dialog title="Your name" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label htmlFor="player-name" className="mt-2 block text-soft">Shown next to your scores on this device.</label>
        <input
          id="player-name"
          data-autofocus
          value={name}
          maxLength={MAX_NAME}
          autoComplete="nickname"
          placeholder="Player"
          onChange={(e) => setName(e.target.value)}
          className="mt-3 h-13 w-full rounded-xl border border-line bg-transparent px-4 text-lg font-semibold placeholder:text-soft/70"
        />
        <div className="mt-5 grid grid-cols-2 items-start gap-3">
          <GhostButton onClick={onClose}>Cancel</GhostButton>
          <TileButton type="submit" note={4} className="min-h-12" onClick={(e) => { e.preventDefault(); save(); }}>Save name</TileButton>
        </div>
      </form>
    </Dialog>
  );
}
