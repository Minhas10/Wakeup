import { CircleCheckBig } from 'lucide-react';
import { useEffect, useEffectEvent, useState } from 'react';
import BackHeader from '../../components/common/BackHeader.jsx';
import Button from '../../components/common/Button.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { formatNumber } from '../../utils/timeUtils.js';
import MissionIcon from './MissionIcon.jsx';
import MissionStep from './MissionStep.jsx';

/**
 * Runs the missions of an active alarm one after another. The native engine keeps the progress: a finished
 * mission is reported, and the next one opens when the engine says so.
 */
export default function MissionRunner({ missions, note, failed, onStart, onComplete, onBack, children }) {
  const { t, language } = useTranslation();
  const [result, setResult] = useState(null);
  const index = missions.findIndex(({ done }) => !done);
  const mission = missions[index];
  const start = useEffectEvent(onStart);
  useEffect(() => {
    if (mission?.id !== undefined) start(mission.id);
  }, [mission?.id]);
  if (!mission) return null;

  const finish = (values) => {
    setResult({ id: mission.id, values });
    onComplete(mission.id, values);
  };
  return (
    <main className="page-fill h-full overflow-y-auto px-5 pt-[calc(var(--safe-top)+0.75rem)] pb-[calc(var(--safe-bottom)+1.5rem)]">
      <div className="mx-auto max-w-xl space-y-4">
        <BackHeader title={t(`mission.${mission.missionType}`)} onBack={onBack} />
        <div className="flex items-center gap-3">
          <MissionIcon type={mission.missionType} />
          <p className="font-medium text-muted">{t('mission.position', { number: formatNumber(index + 1, language), count: formatNumber(missions.length, language) })}</p>
        </div>
        {note && <p className="text-muted">{note}</p>}
        {result?.id === mission.id ? (
          <div className="space-y-4 py-10 text-center">
            <CircleCheckBig aria-hidden className="mx-auto size-16 text-success" />
            {failed && <Notice tone="danger">{t('ringing.error')}</Notice>}
            {failed && <Button className="w-full" onClick={() => onComplete(mission.id, result.values)}>{t('error.retry')}</Button>}
          </div>
        ) : <MissionStep key={mission.id} mission={mission} onDone={finish} />}
        {children}
      </div>
    </main>
  );
}
