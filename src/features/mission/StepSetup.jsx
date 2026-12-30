import { useEffect, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing } from '../../services/alarm/ringService.js';
import { askForSteps, checkSteps } from '../../services/mission/sensorService.js';

/** Says how well this phone feels steps. Android asks for its permission only after the button here. */
export default function StepSetup() {
  const { t } = useTranslation();
  const [state, setState] = useState(null);
  const [denied, setDenied] = useState(false);
  useEffect(() => {
    if (!canRing()) return undefined;
    let active = true;
    checkSteps().then((found) => active && setState(found), (error) => console.error('Checking the step sensor failed', error));
    return () => {
      active = false;
    };
  }, []);

  if (!canRing()) return <Notice>{t('mission.problem.BROWSER')}</Notice>;
  if (!state) return null;
  if (!state.sensor) return <Notice>{t(state.motion ? 'mission.steps.motion' : 'mission.steps.none')}</Notice>;
  if (state.allowed) return null;
  const ask = async () => {
    try {
      const answer = await askForSteps();
      setState(answer);
      setDenied(!answer.allowed);
    } catch (error) {
      console.error('Asking for the step sensor failed', error);
      setDenied(true);
    }
  };
  return (
    <section className="card space-y-4 p-5">
      <p className="leading-relaxed text-muted">{t(denied ? 'mission.steps.denied' : 'mission.steps.why')}</p>
      <Button variant="outline" className="w-full" onClick={ask}>{t('mission.steps.allow')}</Button>
    </section>
  );
}
