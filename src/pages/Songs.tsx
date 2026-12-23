import { CircleCheck, Circle, FileMusic, Play, Shuffle, Square, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audio } from '../audio/audio';
import { OWN, RANDOM } from '../audio/choice';
import { ownTrackStore, removeOwnTrack, saveOwnTrack } from '../audio/ownTrack';
import { SONGS, type Song } from '../audio/songs';
import { GhostButton } from '../components/buttons';
import { Page, Section } from '../components/Page';
import { toast } from '../components/toast';
import { settingsStore, updateSettings } from '../utils/settings';
import { useStore } from '../utils/store';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function SongRow({ title, detail, chosen, playing, onChoose, onPreview, extra }: {
  title: string; detail: string; chosen: boolean; playing?: boolean; onChoose: () => void; onPreview?: () => void; extra?: ReactNode;
}) {
  return (
    <li className="flex items-center">
      <button type="button" className="row ghost min-w-0 flex-1" aria-pressed={chosen} onClick={onChoose}>
        {chosen ? <CircleCheck size={24} className="shrink-0 text-accent-ink" /> : <Circle size={24} className="shrink-0 text-soft/60" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{title}</span>
          <span className="block text-sm text-soft">{detail}</span>
        </span>
      </button>
      {extra}
      {onPreview && (
        <button type="button" className="ghost mr-2.5 grid size-12 shrink-0 place-items-center rounded-full border border-line" onClick={onPreview} aria-label={playing ? `Stop ${title}` : `Listen to ${title}`}>
          {playing ? <Square size={16} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
      )}
    </li>
  );
}

export function Songs() {
  const { songId, music, sound } = useStore(settingsStore);
  const own = useStore(ownTrackStore);
  const picker = useRef<HTMLInputElement>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const current = songId === OWN ? (own ? OWN : RANDOM) : SONGS.some((s) => s.id === songId) ? songId : RANDOM;

  useEffect(() => () => audio.stopPreview(), []);

  const choose = (id: string) => {
    updateSettings({ songId: id });
    audio.button(4);
  };
  const preview = (id: string, song: Song | 'own') => {
    audio.unlock();
    if (playing === id) {
      audio.stopPreview();
      return;
    }
    audio.preview(song, () => setPlaying(null));
    setPlaying(id);
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    audio.stopPreview();
    setLoading(true);
    try {
      await saveOwnTrack(file);
      updateSettings({ songId: OWN });
      toast('Your song is ready');
    } catch (e) {
      const reason = e instanceof Error ? e.message : '';
      toast(reason === 'large' ? 'That file is over 80 MB. Choose a smaller one.' : reason === 'unplayable' ? 'This file will not play here. Try an MP3.' : 'The song could not be saved. Free some space and try again.');
    } finally {
      setLoading(false);
    }
  };

  const list = (kind: Song['kind']) => (
    <ul className="rows">
      {SONGS.filter((s) => s.kind === kind).map((s) => (
        <SongRow
          key={s.id}
          title={s.title}
          detail={kind === 'classic' ? `${s.composer}. ${s.mood}` : s.mood}
          chosen={current === s.id}
          playing={playing === s.id}
          onChoose={() => choose(s.id)}
          onPreview={() => preview(s.id, s)}
        />
      ))}
    </ul>
  );

  return (
    <Page tab title="Songs" intro="Choose what your tiles play.">
      {!sound && <p className="panel mb-5 px-4 py-3">Sound is off, so songs are silent. Turn it on in Settings, Sound and music.</p>}

      <ul className="rows mb-7">
        <li>
          <button type="button" className="row ghost" aria-pressed={current === RANDOM} onClick={() => choose(RANDOM)}>
            {current === RANDOM ? <CircleCheck size={24} className="shrink-0 text-accent-ink" /> : <Circle size={24} className="shrink-0 text-soft/60" />}
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Surprise me</span>
              <span className="block text-sm text-soft">A different song every run</span>
            </span>
            <Shuffle size={20} className="mr-1.5 text-soft" />
          </button>
        </li>
      </ul>

      <Section title="Your own music">
        <input
          ref={picker}
          type="file"
          accept="audio/*,video/mp4"
          className="hidden"
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {own ? (
          <>
            <ul className="rows">
              <SongRow
                title={own.name}
                detail={own.seconds ? clock(own.seconds) : 'Your file'}
                chosen={current === OWN}
                playing={playing === OWN}
                onChoose={() => choose(OWN)}
                onPreview={() => preview(OWN, 'own')}
                extra={
                  <button
                    type="button"
                    className="ghost mr-1 grid size-12 shrink-0 place-items-center rounded-full text-soft"
                    aria-label={`Remove ${own.name}`}
                    onClick={() => {
                      audio.stopPreview();
                      void removeOwnTrack();
                      if (songId === OWN) updateSettings({ songId: RANDOM });
                    }}
                  >
                    <Trash2 size={19} />
                  </button>
                }
              />
            </ul>
            {!music && current === OWN && <p className="mt-2 font-semibold">Music is off, so your song is silent. Turn it on in Settings, Sound and music.</p>}
          </>
        ) : null}
        <GhostButton className={`w-full bg-panel ${own ? 'mt-2.5' : 'min-h-16!'}`} disabled={loading} onClick={() => picker.current?.click()} note={3}>
          <FileMusic size={20} />
          {loading ? 'Adding your song' : own ? 'Choose a different file' : 'Add a song from this device'}
        </GhostButton>
        <p className="mt-2 text-sm text-soft">It plays from the start of each run, while the piano stays quiet. The file never leaves this device.</p>
      </Section>

      <Section title="Originals">{list('original')}</Section>
      <Section title="Classics">{list('classic')}</Section>
    </Page>
  );
}
