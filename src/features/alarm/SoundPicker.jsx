import { Play, Plus, Square, Trash2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing } from '../../services/alarm/ringService.js';
import { deleteSound, importSound, listSounds, playPreview, soundErrorKey, stopPreview } from '../../services/alarm/soundService.js';

const DEFAULT = 'default';

/** Choose, hear, add and remove alarm sounds. */
export default function SoundPicker({ value, volume, onChange }) {
  const { t } = useTranslation();
  const name = useId();
  const [own, setOwn] = useState([]);
  const [playing, setPlaying] = useState(null);
  const [errorKey, setErrorKey] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const fail = (error) => {
    console.error('The sound action failed', error);
    setErrorKey(soundErrorKey(error));
  };

  useEffect(() => {
    let active = true;
    listSounds().then((sounds) => active && setOwn(sounds), (error) => active && fail(error));
    // Android stops the sound when the app leaves the screen.
    const onHidden = () => document.visibilityState === 'hidden' && setPlaying(null);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onHidden);
      stopPreview().catch((error) => console.error('Stopping the sound failed', error));
    };
  }, []);

  const attempt = async (action) => {
    setErrorKey(null);
    setBusy(true);
    try {
      await action();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const listen = (ref) => attempt(async () => {
    if (playing === ref) {
      setPlaying(null);
      await stopPreview();
    } else {
      await playPreview(ref, volume);
      setPlaying(ref);
    }
  });

  const add = () => attempt(async () => {
    setPlaying(null);
    await stopPreview();
    const sound = await importSound();
    if (!sound) return;
    setOwn(await listSounds());
    onChange(sound.ref);
  });

  const remove = () => attempt(async () => {
    const sound = deleting;
    try {
      await deleteSound(sound.id);
      setPlaying(null);
      setOwn(await listSounds());
      if (value === sound.ref) onChange(DEFAULT);
    } finally {
      setDeleting(null);
    }
  });

  const rows = [{ ref: DEFAULT, name: t('sound.default') }, { ref: 'builtin', name: t('sound.builtin') }, ...own];
  return (
    <fieldset>
      <legend className="sr-only">{t('sound.choose')}</legend>
      <ul className="divide-y divide-line">
        {rows.map((sound) => (
          <li key={sound.ref} className="flex items-center">
            <label className="flex min-h-14 min-w-0 flex-1 items-center gap-3">
              <input type="radio" name={name} className="size-5 shrink-0 accent-primary" checked={value === sound.ref} onChange={() => onChange(sound.ref)} />
              <span className="truncate font-medium">{sound.name}</span>
            </label>
            {canRing() && (
              <button type="button" disabled={busy} aria-label={t(playing === sound.ref ? 'sound.stop' : 'sound.play', { name: sound.name })} onClick={() => listen(sound.ref)} className="grid size-12 shrink-0 place-items-center text-accent">
                {playing === sound.ref ? <Square aria-hidden className="size-5" /> : <Play aria-hidden className="size-5" />}
              </button>
            )}
            {sound.id !== undefined && (
              <button type="button" disabled={busy} aria-label={t('sound.delete', { name: sound.name })} onClick={() => setDeleting(sound)} className="grid size-12 shrink-0 place-items-center text-muted">
                <Trash2 aria-hidden className="size-5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      {canRing() && (
        <Button variant="outline" disabled={busy} onClick={add} className="mt-2 w-full">
          <Plus aria-hidden className="size-5" />
          {t('sound.add')}
        </Button>
      )}
      {errorKey && <div className="mt-3"><Notice tone="danger">{t(errorKey)}</Notice></div>}
      {deleting && (
        <ConfirmDialog
          title={t('sound.delete.title')}
          body={t('sound.delete.body', { name: deleting.name })}
          confirmLabel={t('alarm.delete')}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={remove}
        />
      )}
    </fieldset>
  );
}
