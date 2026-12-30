import { useEffect, useEffectEvent, useState } from 'react';
import OptionGroup from '../../components/common/OptionGroup.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { SHAKE_STRENGTHS } from '../../services/mission/missionConfig.js';
import { watchShakes } from '../../services/mission/sensorService.js';
import { formatNumber } from '../../utils/timeUtils.js';

/** The phone counts the shakes natively. This screen only shows the number. */
export default function ShakeMission({ config, onAnswer, onProgress, onDone, onProblem }) {
  const { t, language } = useTranslation();
  const [count, setCount] = useState(0);
  const { strength, target } = config;

  const onCount = useEffectEvent((value) => {
    if (value > target) return;
    setCount(value);
    onProgress();
    if (value < target) return;
    onAnswer(true);
    onDone();
  });
  const onError = useEffectEvent((error) => onProblem(error.code ?? 'NO_SENSOR'));
  useEffect(() => watchShakes(strength, (value) => onCount(value), (error) => onError(error)), [strength]);

  return (
    <div className="space-y-6 text-center">
      <p className="text-lg font-medium">{t('mission.shake.do')}</p>
      <p className="text-8xl font-bold tabular-nums">{formatNumber(target - count, language)}</p>
      <p role="status" className="text-muted">{t('mission.shake.left')}</p>
      <ProgressBar label={t('mission.progress')} value={count} max={target} />
    </div>
  );
}

export function ShakeSettings({ config, onChange }) {
  const { t, language } = useTranslation();
  return (
    <>
      <section className="card p-5">
        <Select label={t('mission.shake.target')} options={[5, 10, 20, 30, 50, 100, 200, 300]} format={(value) => formatNumber(value, language)} value={config.target} onChange={(event) => onChange({ ...config, target: Number(event.target.value) })} />
      </section>
      <OptionGroup label={t('mission.shake.strength')} value={config.strength} onChange={(strength) => onChange({ ...config, strength })} options={SHAKE_STRENGTHS.map((value) => ({ value, label: t(`mission.shake.strength.${value}`) }))} />
    </>
  );
}
