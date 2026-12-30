import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import DetailLayout from '../../app/layouts/DetailLayout.jsx';
import Button from '../../components/common/Button.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Loading from '../../components/common/Loading.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useGoBack } from '../../hooks/useGoBack.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { openPhoneSettings } from '../../services/alarm/ringService.js';
import { noScoreKey, totalOf } from '../../services/sleep/sleepReportService.js';
import { deleteNight, getNight } from '../../services/sleep/sleepService.js';
import { formatClock, formatDay, formatLength, formatNumber } from '../../utils/timeUtils.js';
import NightChart from './NightChart.jsx';

function Report({ night, events }) {
  const { t, language } = useTranslation();
  const length = (ms) => formatLength(ms, language);
  const clock = (time) => formatClock(new Date(time), language);
  const gap = totalOf(events, 'gap');
  const known = night.estimatedSleepMs !== null;
  const rows = [
    ['night.inBed', length(night.endedAt - night.startedAt)],
    ...(known ? [
      ['night.asleep', length(night.estimatedSleepMs)],
      ['night.latency', length(night.sleepLatencyMs)],
      ['night.awake', length(night.awakeDurationMs)],
    ] : []),
    ...(night.audioEnabled ? [['night.snoring', length(totalOf(events, 'snore'))]] : []),
  ];
  const awake = events.filter(({ eventType }) => eventType === 'awake');
  return (
    <>
      <section className="card p-6 text-center">
        <p className="text-muted">{formatDay(new Date(night.endedAt), language)}</p>
        <p className="font-medium">{clock(night.startedAt)} – {clock(night.endedAt)}</p>
        {night.sleepScore === null ? <p className="mt-4 leading-relaxed">{t(noScoreKey(night, events))}</p> : (
          <>
            <p className="mt-4"><span className="text-6xl leading-none font-bold tabular-nums">{formatNumber(night.sleepScore, language)}</span> <span className="text-muted">/ {formatNumber(100, language)}</span></p>
            <p className="mt-2 font-semibold">{t('night.score')}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{t('night.score.about')}</p>
          </>
        )}
      </section>
      <section className="card px-5 py-2">
        <dl className="divide-y divide-line">
          {rows.map(([key, value]) => (
            <div key={key} className="flex justify-between gap-4 py-3"><dt className="text-muted">{t(key)}</dt><dd className="shrink-0 font-semibold tabular-nums">{value}</dd></div>
          ))}
        </dl>
      </section>
      {gap > 0 && (
        <Notice>
          {t('night.gap', { duration: length(gap) })}{' '}
          <button type="button" className="min-h-12 font-semibold text-accent underline" onClick={() => openPhoneSettings('battery')}>{t('check.open')}</button>
        </Notice>
      )}
      {night.trackingMode === 'movement' && (
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">{t('night.chart')}</h2>
          <NightChart night={night} events={events} />
          {awake.length > 0 && <p className="mt-2 text-sm leading-relaxed text-muted">{t('night.awakeTimes')} {awake.map(({ occurredAt, durationMs }) => `${clock(occurredAt)} – ${clock(occurredAt + durationMs)}`).join(', ')}</p>}
        </section>
      )}
      <p className="px-1 text-sm leading-relaxed text-muted">{t('night.estimate')}</p>
    </>
  );
}

export default function SleepReportPage() {
  const { t } = useTranslation();
  const id = Number(useParams().id);
  const goBack = useGoBack();
  const [data, setData] = useState(null);
  const [errorKey, setErrorKey] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    getNight(id).then((night) => active && setData(night), (error) => {
      console.error('Loading the night failed', error);
      if (active) setErrorKey(error?.code === 'NOT_FOUND' || error?.code === 'INVALID_INPUT' ? 'night.gone' : 'night.failed');
    });
    return () => {
      active = false;
    };
  }, [id]);
  const remove = async () => {
    setBusy(true);
    try {
      await deleteNight(id);
      goBack();
    } catch (error) {
      console.error('Deleting the night failed', error);
      setErrorKey('night.failed');
      setAsking(false);
      setBusy(false);
    }
  };
  return (
    <DetailLayout title={t('night.title')}>
      <div className="space-y-4">
        {errorKey && <Notice tone="danger">{t(errorKey)}</Notice>}
        {!data && !errorKey && <div className="h-40"><Loading /></div>}
        {data && (
          <>
            <Report night={data.session} events={data.events} />
            <Button variant="ghost" className="w-full" onClick={() => setAsking(true)}>{t('night.delete')}</Button>
          </>
        )}
        {asking && <ConfirmDialog title={t('night.delete')} body={t('night.delete.body')} confirmLabel={t('alarm.delete')} busy={busy} onConfirm={remove} onCancel={() => setAsking(false)} />}
      </div>
    </DetailLayout>
  );
}
