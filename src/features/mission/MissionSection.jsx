import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { useTranslation } from '../../hooks/useTranslation.js';
import { MAX_MISSIONS } from '../../services/mission/missionConfig.js';
import { formatNumber } from '../../utils/timeUtils.js';
import MissionIcon from './MissionIcon.jsx';
import { missionRegistry } from './missionRegistry.js';

/** The missions of an alarm in their running order. Links open MissionEditor over the form. */
export default function MissionSection({ value, onChange }) {
  const { t, language } = useTranslation();
  const move = (index, by) => {
    const next = [...value];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };
  return (
    <section className="card p-5">
      <h2 className="font-semibold">{t('mission.title')}</h2>
      <p className="mt-1 text-sm text-muted">{t(value.length > 0 ? 'mission.help' : 'mission.empty')}</p>
      <ol className="mt-2 divide-y divide-line">
        {value.map(({ missionType, config }, index) => {
          const { summary } = missionRegistry[missionType];
          const name = t(`mission.${missionType}`);
          return (
            <li key={index} className="flex items-center">
              <Link to={`?mission=${index}`} className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2">
                <MissionIcon type={missionType} className="size-10" iconClassName="size-5" />
                <span className="min-w-0">
                  <span className="block font-medium">{formatNumber(index + 1, language)}. {name}</span>
                  <span className="block truncate text-sm text-muted">{summary(config, t, language)}</span>
                </span>
              </Link>
              {value.length > 1 && (
                <>
                  <button type="button" disabled={index === 0} aria-label={t('mission.up', { name })} onClick={() => move(index, -1)} className="grid size-12 shrink-0 place-items-center text-muted disabled:opacity-30"><ChevronUp aria-hidden className="size-5" /></button>
                  <button type="button" disabled={index === value.length - 1} aria-label={t('mission.down', { name })} onClick={() => move(index, 1)} className="grid size-12 shrink-0 place-items-center text-muted disabled:opacity-30"><ChevronDown aria-hidden className="size-5" /></button>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {value.length < MAX_MISSIONS && (
        <Link to="?mission=new" className="mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface px-6 font-semibold active:scale-[0.98]">
          <Plus aria-hidden className="size-5" />
          {t('mission.add')}
        </Link>
      )}
    </section>
  );
}
