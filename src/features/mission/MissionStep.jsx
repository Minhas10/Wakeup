import { useEffect, useRef, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing } from '../../services/alarm/ringService.js';
import { FALLBACK, missionSchema } from '../../services/mission/missionConfig.js';
import { missionRegistry } from './missionRegistry.js';

/** After this time without progress a mission that depends on the camera or a sensor can be changed for math. */
const PATIENCE = 60_000;
const KNOWN = ['BROWSER', 'CAMERA_DENIED', 'CAMERA_MISSING', 'PHOTO_GONE', 'NO_SENSOR', 'NO_STEPS', 'SWAPPED'];

function findProblem(mission) {
  if (!missionSchema.safeParse(mission).success) return 'OTHER';
  return missionRegistry[mission.missionType].onPhone && !canRing() ? 'BROWSER' : null;
}

/**
 * Runs one mission. If it cannot work on this phone now, the user is told why and gets math questions, so an
 * alarm can always be stopped. onDone gets { attempts, score, replaced }.
 */
export default function MissionStep({ mission, onDone }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState(() => findProblem(mission));
  // How often the mission went on. The mission is late if nothing new came for a minute.
  const [progress, setProgress] = useState(0);
  const [lateAt, setLateAt] = useState(null);
  const answers = useRef({ all: 0, right: 0 });
  const { missionType, config } = problem ? FALLBACK : mission;
  const { Mission, onPhone } = missionRegistry[missionType];

  useEffect(() => {
    const id = setTimeout(() => setLateAt(progress), PATIENCE);
    return () => clearTimeout(id);
  }, [progress]);

  const finish = () => {
    const { all, right } = answers.current;
    onDone({ attempts: all, score: Math.round((right / all) * 100), replaced: problem !== null });
  };

  return (
    <div className="space-y-4">
      {problem && <Notice>{t(`mission.problem.${KNOWN.includes(problem) ? problem : 'OTHER'}`)} {t('mission.problem.instead')}</Notice>}
      <Mission
        config={config}
        onAnswer={(right) => {
          answers.current.all += 1;
          if (right) answers.current.right += 1;
        }}
        onProgress={() => setProgress((old) => old + 1)}
        onDone={finish}
        onProblem={setProblem}
      />
      {onPhone && lateAt === progress && <Button variant="outline" className="w-full" onClick={() => setProblem('SWAPPED')}>{t('mission.swap')}</Button>}
    </div>
  );
}
