import { useEffect, useEffectEvent, useState } from 'react';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { watchSteps } from '../../services/mission/sensorService.js';
import { formatNumber } from '../../utils/timeUtils.js';
import StepSetup from './StepSetup.jsx';

/** The phone counts the steps natively. This screen only shows the number. */
export default function StepMission({ config, onAnswer, onProgress, onDone, onProblem }) {
  const { t, language } = useTranslation();
  const [count, setCount] = useState(0);
  const { target } = config;

  const onStep = useEffectEvent((step) => {
    // Several steps can arrive in one moment, also after the last one.
    if (count >= target) return;
    setCount(Math.min(step.count, target));
    onProgress();
    if (step.count < target) return;
    onAnswer(true);
    onDone();
  });
  const onError = useEffectEvent((error) => onProblem(error.code ?? 'NO_STEPS'));
  useEffect(() => watchSteps((step) => onStep(step), (error) => onError(error)), []);

  return (
    <div className="space-y-6 text-center">
      <p className="text-lg font-medium">{t('mission.step.do')}</p>
      <p className="text-8xl font-bold tabular-nums">{formatNumber(target - count, language)}</p>
      <p role="status" className="text-muted">{t('mission.step.left')}</p>
      <ProgressBar label={t('mission.progress')} value={count} max={target} />
      <p className="text-sm text-muted">{t('mission.step.first')}</p>
    </div>
  );
}

export function StepSettings({ config, onChange }) {
  const { t, language } = useTranslation();
  return (
    <>
      <section className="card p-5">
        <Select label={t('mission.step.target')} options={[10, 20, 30, 50, 100, 200, 300, 500, 1000]} format={(value) => formatNumber(value, language)} value={config.target} onChange={(event) => onChange({ ...config, target: Number(event.target.value) })} />
      </section>
      <StepSetup />
    </>
  );
}
