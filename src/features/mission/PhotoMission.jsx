import { Camera } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Notice from '../../components/common/Notice.jsx';
import OptionGroup from '../../components/common/OptionGroup.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { comparePhoto, readPhoto, savePhoto } from '../../services/mission/cameraService.js';
import { isSamePhoto, STRICTNESS } from '../../services/mission/photo.js';
import CameraBox from './CameraBox.jsx';
import CameraSetup from './CameraSetup.jsx';

/** The saved photo as an image address, or null while it loads. */
function useReference(photoId, onMissing) {
  const [image, setImage] = useState(null);
  const missing = useEffectEvent((error) => {
    console.error('Reading the photo failed', error);
    onMissing();
  });
  useEffect(() => {
    if (photoId === undefined) return undefined;
    let active = true;
    readPhoto(photoId).then((found) => active && setImage(found), (error) => active && missing(error));
    return () => {
      active = false;
    };
  }, [photoId]);
  return [image, setImage];
}

export default function PhotoMission({ config, onAnswer, onDone, onProblem }) {
  const { t } = useTranslation();
  const [image] = useReference(config.photoId, () => onProblem('PHOTO_GONE'));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [messageKey, setMessageKey] = useState('mission.photo.do');

  const take = async () => {
    setBusy(true);
    try {
      const right = isSamePhoto(await comparePhoto(config.photoId), config.strictness);
      onAnswer(right);
      if (right) onDone();
      else setMessageKey('mission.photo.wrong');
    } catch (error) {
      console.error('Comparing the photo failed', error);
      setMessageKey('mission.photo.failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        {image ? <img src={image} alt={t('mission.photo.reference')} className="h-28 rounded-2xl border border-line" /> : <div className="h-28 w-20 rounded-2xl bg-line" />}
        <p role="status" className="flex-1 font-medium">{t(messageKey)}</p>
      </div>
      <CameraBox onReady={() => setReady(true)} onProblem={onProblem} />
      <Button className="w-full" disabled={!ready || busy} onClick={take}>
        <Camera aria-hidden className="size-5" />
        {t(busy ? 'mission.photo.checking' : 'mission.photo.take')}
      </Button>
    </div>
  );
}

export function PhotoSettings({ config, onChange }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [image, setImage] = useReference(config.photoId, () => setFailed(true));

  const take = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const photo = await savePhoto();
      setImage(photo.image);
      onChange({ ...config, photoId: photo.photoId });
      setOpen(false);
    } catch (error) {
      console.error('Saving the photo failed', error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="space-y-4 card p-5">
        {image && !open && <img src={image} alt={t('mission.photo.reference')} className="mx-auto max-h-64 rounded-2xl" />}
        {failed && <Notice tone="danger">{t('mission.photo.failed')}</Notice>}
        <CameraSetup
          open={open}
          onOpen={() => {
            setReady(false);
            setOpen(true);
          }}
          onClose={() => setOpen(false)}
          explain={t('mission.photo.explain')}
          openLabel={t(image ? 'mission.photo.again' : 'mission.camera.open')}
        >
          {(onProblem) => (
            <>
              <CameraBox ask onReady={() => setReady(true)} onProblem={onProblem} />
              <Button className="w-full" disabled={!ready || busy} onClick={take}>
                <Camera aria-hidden className="size-5" />
                {t('mission.photo.take')}
              </Button>
            </>
          )}
        </CameraSetup>
      </section>
      <OptionGroup label={t('mission.photo.strictness')} value={config.strictness} onChange={(strictness) => onChange({ ...config, strictness })} options={STRICTNESS.map((value) => ({ value, label: t(`mission.photo.strictness.${value}`) }))} />
    </>
  );
}
