import { Camera } from 'lucide-react';
import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { findItems } from '../../services/mission/cameraService.js';
import { chooseItems, ITEMS, seenItems } from '../../services/mission/items.js';
import { MOST_ITEMS } from '../../services/mission/missionConfig.js';
import { formatNumber } from '../../utils/timeUtils.js';
import CameraBox from './CameraBox.jsx';
import CameraSetup from './CameraSetup.jsx';

/** Camera with a button. onSeen gets the names of the things in the photo. */
function Look({ ask, message, onSeen, onProblem }) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const take = async () => {
    setBusy(true);
    setFailed(false);
    try {
      onSeen(seenItems(await findItems()));
    } catch (error) {
      console.error('Looking for the thing failed', error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3">
      <CameraBox ask={ask} onReady={() => setReady(true)} onProblem={onProblem} />
      <p role="status" className="min-h-12 text-center font-medium">{failed ? t('mission.photo.failed') : message}</p>
      <Button className="w-full" disabled={!ready || busy} onClick={take}>
        <Camera aria-hidden className="size-5" />
        {t(busy ? 'mission.photo.checking' : 'mission.photo.take')}
      </Button>
    </div>
  );
}

/** The model in the app looks at the photo. No photo is kept or sent. */
export default function ItemHuntMission({ config, onAnswer, onProgress, onDone, onProblem }) {
  const { t } = useTranslation();
  const [wanted] = useState(() => chooseItems(config.items, config.count));
  const [found, setFound] = useState(0);
  const [message, setMessage] = useState(() => t('mission.aiItemHunt.do'));
  const item = wanted[Math.min(found, wanted.length - 1)];

  const onSeen = (names) => {
    const right = names.includes(item);
    onAnswer(right);
    if (!right) {
      const items = names.map((name) => t(`item.${name}`)).join(', ');
      setMessage(items ? t('mission.aiItemHunt.other', { items }) : t('mission.aiItemHunt.wrong'));
      return;
    }
    setFound(found + 1);
    onProgress();
    if (found + 1 === wanted.length) onDone();
    else setMessage(t('mission.aiItemHunt.next'));
  };

  return (
    <div className="space-y-3">
      <p className="text-center text-3xl font-bold">{t('mission.aiItemHunt.find', { item: t(`item.${item}`) })}</p>
      {wanted.length > 1 && <ProgressBar label={t('mission.progress')} value={found} max={wanted.length} />}
      <Look message={message} onSeen={onSeen} onProblem={onProblem} />
    </div>
  );
}

export function ItemHuntSettings({ config, onChange }) {
  const { t, language } = useTranslation();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const toggle = (item) => {
    const items = ITEMS.filter((one) => (one === item) !== config.items.includes(one));
    // At least one thing must stay, and nobody can find more things than are chosen.
    if (items.length > 0) onChange({ items, count: Math.min(config.count, items.length) });
  };
  const counts = Array.from({ length: Math.min(MOST_ITEMS, config.items.length) }, (_, index) => index + 1);
  return (
    <>
      <fieldset className="card p-5">
        <legend className="sr-only">{t('mission.aiItemHunt.items')}</legend>
        <p aria-hidden className="mb-3 font-semibold">{t('mission.aiItemHunt.items')}</p>
        <div className="grid grid-cols-2 gap-2">
          {ITEMS.map((item) => (
            <label key={item} className="grid min-h-12 place-items-center rounded-2xl border border-line px-2 text-center font-medium text-muted has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
              <input type="checkbox" className="sr-only" checked={config.items.includes(item)} onChange={() => toggle(item)} />
              <span>{t(`item.${item}`)}</span>
            </label>
          ))}
        </div>
        <Select label={t('mission.aiItemHunt.count')} options={counts} format={(value) => formatNumber(value, language)} value={config.count} onChange={(event) => onChange({ ...config, count: Number(event.target.value) })} />
      </fieldset>
      <section className="card space-y-4 p-5">
        <CameraSetup
          open={open}
          onOpen={() => {
            setMessage(t('mission.aiItemHunt.do'));
            setOpen(true);
          }}
          onClose={() => setOpen(false)}
          explain={`${t('mission.aiItemHunt.explain')} ${t('mission.aiItemHunt.limits')}`}
          openLabel={t('mission.aiItemHunt.test')}
        >
          {(onProblem) => (
            <>
              <Look
                ask
                message={message}
                onProblem={onProblem}
                onSeen={(names) => setMessage(names.length > 0 ? t('mission.aiItemHunt.see', { items: names.map((name) => t(`item.${name}`)).join(', ') }) : t('mission.aiItemHunt.wrong'))}
              />
              <Button variant="outline" className="w-full" onClick={() => setOpen(false)}>{t('mission.camera.close')}</Button>
            </>
          )}
        </CameraSetup>
      </section>
    </>
  );
}
