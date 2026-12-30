import { ArrowUpRight, CircleCheckBig, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import BackHeader from '../../components/common/BackHeader.jsx';
import Button from '../../components/common/Button.jsx';
import { useGoBack } from '../../hooks/useGoBack.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { missionSchema } from '../../services/mission/missionConfig.js';
import { useRingStore } from '../../store/ringStore.js';
import MissionIcon from './MissionIcon.jsx';
import MissionStep from './MissionStep.jsx';
import { missionRegistry } from './missionRegistry.js';

/** Covers the alarm form, which stays alive below it. */
function Layer({ title, children }) {
  const goBack = useGoBack();
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="page-fill fixed inset-0 z-10 overflow-y-auto px-5 pt-[calc(var(--safe-top)+0.75rem)] pb-[calc(var(--safe-bottom)+1.5rem)]">
      <div className="mx-auto max-w-xl space-y-4">
        <BackHeader title={title} onBack={goBack} />
        {children}
      </div>
    </div>
  );
}

function Choose() {
  const { t } = useTranslation();
  return (
    <Layer title={t('mission.choose')}>
      <ul className="grid grid-cols-2 gap-3">
        {Object.keys(missionRegistry).map((type) => (
          <li key={type}>
            <Link replace to={`?mission=new&type=${type}`} className="card flex h-full min-h-36 flex-col p-4 active:scale-[0.98]">
              <span className="mb-3 flex items-start justify-between">
                <MissionIcon type={type} />
                <ArrowUpRight aria-hidden className="size-5 text-muted" />
              </span>
              <span className="block font-semibold">{t(`mission.${type}`)}</span>
              <span className="block text-sm text-muted">{t(`mission.${type}.about`)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Layer>
  );
}

/** The user can try a mission here, without waiting for an alarm. */
function Trial({ mission }) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const [done, setDone] = useState(false);
  return (
    <Layer title={t('mission.try')}>
      {done ? (
        <div className="space-y-6 py-10 text-center">
          <CircleCheckBig aria-hidden className="mx-auto size-16 text-success" />
          <p role="status" className="text-lg font-medium">{t('mission.try.done')}</p>
          <Button className="w-full" onClick={goBack}>{t('common.back')}</Button>
        </div>
      ) : <MissionStep mission={mission} onDone={() => setDone(true)} />}
    </Layer>
  );
}

function Edit({ missionType, saved, trying, onSave, onRemove }) {
  const { t, language } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const goBack = useGoBack();
  const { Settings, defaults } = missionRegistry[missionType];
  const [config, setConfig] = useState(() => saved ?? defaults(language));
  const mission = missionSchema.safeParse({ missionType, config });
  const close = (action) => () => {
    action();
    goBack();
  };
  return (
    <>
      <Layer title={t(`mission.${missionType}`)}>
        <Settings config={config} onChange={setConfig} />
        <Button variant="outline" className="w-full" disabled={!mission.success} onClick={() => navigate(`?${params}&try=1`)}>
          <Play aria-hidden className="size-5" />
          {t('mission.try')}
        </Button>
        <Button className="w-full" disabled={!mission.success} onClick={close(() => onSave(mission.data))}>{t(saved ? 'mission.save' : 'mission.addThis')}</Button>
        {saved && (
          <Button variant="outline" className="w-full" onClick={close(onRemove)}>
            <Trash2 aria-hidden className="size-5" />
            {t('mission.remove')}
          </Button>
        )}
      </Layer>
      {trying && mission.success && <Trial mission={mission.data} />}
    </>
  );
}

/**
 * Choose, set up and try missions. The address says what is open (?mission=new&type=math, ?mission=0), so the
 * back button of the phone closes one step at a time and the form below keeps its values.
 */
export default function MissionEditor({ value, onChange }) {
  const [params] = useSearchParams();
  const ringing = useRingStore((state) => state.ringing !== null);
  const place = params.get('mission');
  // A ringing alarm needs the camera for itself.
  if (place === null || ringing) return null;
  const saved = place === 'new' ? undefined : value[Number(place)];
  const type = saved?.missionType ?? params.get('type');
  if (!Object.hasOwn(missionRegistry, type)) return place === 'new' ? <Choose /> : null;
  return (
    <Edit
      key={`${place}-${type}`}
      missionType={type}
      saved={saved?.config}
      trying={params.has('try')}
      onSave={(mission) => onChange(saved ? value.with(Number(place), mission) : [...value, mission])}
      onRemove={() => onChange(value.toSpliced(Number(place), 1))}
    />
  );
}
