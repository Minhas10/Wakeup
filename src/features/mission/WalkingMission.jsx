import { useEffect, useEffectEvent, useState } from 'react';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { watchSteps } from '../../services/mission/sensorService.js';
import { formatNumber, formatSeconds } from '../../utils/timeUtils.js';
import StepSetup from './StepSetup.jsx';

/** The phone measures natively how long the user walks. The time stands still while the user stands still. */
export default function WalkingMission({ config, onAnswer, onProgress, onDone, onProblem }) {
  const { t, language } = useTranslation();
  const [walk, setWalk] = useState({ count: 0, seconds: 0 });
  const target = config.seconds;

  const onStep = useEffectEvent(({ count, walkedMillis }) => {
    if (walk.seconds >= target) return;
    const seconds = Math.min(Math.floor(walkedMillis / 1000), target);
    setWalk({ count, seconds });
    onProgress();
    if (seconds < target) return;
    onAnswer(true);
    onDone();
  });
  const onError = useEffectEvent((error) => onProblem(error.code ?? 'NO_STEPS'));
  useEffect(() => watchSteps((step) => onStep(step), (error) => onError(error)), []);

  const left = target - walk.seconds;
  const two = (value) => formatNumber(value, language, { minimumIntegerDigits: 2 });
  return (
    <div className="space-y-6 text-center">
      <p className="text-lg font-medium">{t('mission.walking.do')}</p>
      <p className="text-8xl font-bold tabular-nums">{formatNumber(Math.floor(left / 60), language)}:{two(left % 60)}</p>
      <p role="status" className="text-muted">{t('mission.walking.left')} · {t('mission.walking.steps', { count: formatNumber(walk.count, language) })}</p>
      <ProgressBar label={t('mission.progress')} value={walk.seconds} max={target} />
      <p className="text-sm text-muted">{t('mission.walking.help')}</p>
    </div>
  );
}

export function WalkingSettings({ config, onChange }) {
  const { t, language } = useTranslation();
  return (
    <>
      <section className="card p-5">
        <Select label={t('mission.walking.time')} options={[15, 30, 60, 120, 180, 300, 600]} format={(value) => formatSeconds(value, language)} value={config.seconds} onChange={(event) => onChange({ ...config, seconds: Number(event.target.value) })} />
        <p className="text-sm text-muted">{t('mission.walking.help')}</p>
      </section>
      <StepSetup />
    </>
  );
}
