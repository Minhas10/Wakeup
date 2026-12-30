import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation.js';
import { HINT_MAX } from '../../services/mission/missionConfig.js';
import CameraBox from './CameraBox.jsx';
import CameraSetup from './CameraSetup.jsx';

export default function BarcodeMission({ config, onAnswer, onDone, onProblem }) {
  const { t } = useTranslation();
  const [wrong, setWrong] = useState(false);
  const [done, setDone] = useState(false);

  const onCode = (value) => {
    if (done) return;
    const right = value === config.value;
    onAnswer(right);
    setWrong(!right);
    if (!right) return;
    setDone(true);
    onDone();
  };

  return (
    <div className="space-y-3">
      <p className="text-center text-lg font-medium">{config.hint ? t('mission.barcode.doHint', { hint: config.hint }) : t('mission.barcode.do')}</p>
      <CameraBox mode="barcode" onSignal={onCode} onProblem={onProblem} />
      <p role="status" className="min-h-12 text-center font-medium">{wrong && t('mission.barcode.wrong')}</p>
    </div>
  );
}

export function BarcodeSettings({ config, onChange }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-4 card p-5">
      {config.value && !open && (
        <p>
          <span className="block font-semibold">{t('mission.barcode.saved')}</span>
          <span className="block truncate text-muted">{config.value}</span>
        </p>
      )}
      <CameraSetup open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)} explain={t('mission.barcode.explain')} openLabel={t(config.value ? 'mission.barcode.again' : 'mission.camera.open')}>
        {(onProblem) => (
          <>
            <p className="text-center font-medium">{t('mission.barcode.show')}</p>
            <CameraBox
              ask
              mode="barcode"
              onProblem={onProblem}
              onSignal={(value) => {
                onChange({ ...config, value });
                setOpen(false);
              }}
            />
          </>
        )}
      </CameraSetup>
      <label className="block">
        <span className="font-semibold">{t('mission.barcode.hint')}</span>
        <input
          type="text"
          maxLength={HINT_MAX}
          placeholder={t('mission.barcode.hint.example')}
          value={config.hint}
          onChange={(event) => onChange({ ...config, hint: event.target.value })}
          className="mt-2 min-h-12 w-full rounded-2xl border border-line bg-canvas px-4 placeholder:text-muted"
        />
      </label>
    </section>
  );
}
