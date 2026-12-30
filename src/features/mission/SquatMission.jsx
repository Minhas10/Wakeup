import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import OptionGroup from '../../components/common/OptionGroup.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { CAMERA_SIDES } from '../../services/mission/missionConfig.js';
import { formatNumber } from '../../utils/timeUtils.js';
import CameraBox from './CameraBox.jsx';
import CameraSetup from './CameraSetup.jsx';

const START = { state: 'hidden', count: 0 };

/** What to do next. Large, because the user stands two metres away. */
function Hint({ state }) {
  const { t } = useTranslation();
  return <p role="status" className="grid min-h-16 place-items-center text-center text-xl font-semibold">{t(`mission.squat.${state}`)}</p>;
}

/** The phone looks for the body and counts natively. This screen only shows the number. */
export default function SquatMission({ config, onAnswer, onProgress, onDone, onProblem }) {
  const { t, language } = useTranslation();
  const [squat, setSquat] = useState(START);
  const { target } = config;

  const onSquat = (now) => {
    if (squat.count >= target) return;
    setSquat(now);
    if (now.count > squat.count) onProgress();
    if (now.count < target) return;
    onAnswer(true);
    onDone();
  };

  return (
    <div className="space-y-3">
      <p className="text-center"><span className="text-7xl leading-none font-bold tabular-nums">{formatNumber(Math.max(0, target - squat.count), language)}</span> <span className="text-muted">{t('mission.squat.left')}</span></p>
      <Hint state={squat.state} />
      <CameraBox mode="squat" front={config.camera === 'front'} onSignal={onSquat} onProblem={onProblem} />
      <ProgressBar label={t('mission.progress')} value={Math.min(squat.count, target)} max={target} />
    </div>
  );
}

export function SquatSettings({ config, onChange }) {
  const { t, language } = useTranslation();
  const [open, setOpen] = useState(false);
  const [squat, setSquat] = useState(START);
  return (
    <>
      <section className="card p-5">
        <Select label={t('mission.squat.target')} options={[3, 5, 10, 15, 20, 30, 50]} format={(value) => formatNumber(value, language)} value={config.target} onChange={(event) => onChange({ ...config, target: Number(event.target.value) })} />
      </section>
      <OptionGroup label={t('mission.squat.camera')} value={config.camera} onChange={(camera) => onChange({ ...config, camera })} options={CAMERA_SIDES.map((value) => ({ value, label: t(`mission.squat.camera.${value}`) }))} />
      <section className="card space-y-4 p-5">
        <CameraSetup
          open={open}
          onOpen={() => {
            setSquat(START);
            setOpen(true);
          }}
          onClose={() => setOpen(false)}
          explain={t('mission.squat.explain')}
          openLabel={t('mission.squat.test')}
        >
          {(onProblem) => (
            <>
              <Hint state={squat.state} />
              <CameraBox ask mode="squat" front={config.camera === 'front'} onSignal={setSquat} onProblem={onProblem} />
              <p className="text-center font-medium">{t('mission.squat.count', { count: formatNumber(squat.count, language) })}</p>
              <Button variant="outline" className="w-full" onClick={() => setOpen(false)}>{t('mission.camera.close')}</Button>
            </>
          )}
        </CameraSetup>
      </section>
    </>
  );
}
