import { useEffect, useState } from 'react';
import DetailLayout from '../../app/layouts/DetailLayout.jsx';
import Loading from '../../components/common/Loading.jsx';
import Notice from '../../components/common/Notice.jsx';
import Switch from '../../components/common/Switch.jsx';
import TimeField from '../../components/common/TimeField.jsx';
import { usePhoneCheck } from '../../hooks/usePhoneCheck.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing, openPhoneSettings } from '../../services/alarm/ringService.js';
import { getBedtime, setBedtime } from '../../services/sleep/sleepService.js';
import { usePhoneStore } from '../../store/phoneStore.js';
import RepeatSelector from '../alarm/RepeatSelector.jsx';

const two = (value) => String(value).padStart(2, '0');

function BedtimeForm() {
  const { t } = useTranslation();
  const check = usePhoneCheck();
  const [value, setValue] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getBedtime().then((saved) => active && setValue(saved), (error) => {
      console.error('Reading the bedtime failed', error);
      if (active) setFailed(true);
    });
    return () => {
      active = false;
    };
  }, []);

  /** Every change is saved at once, and Android gets the new time. */
  const change = async (part) => {
    const next = { ...value, ...part };
    setValue(next);
    setFailed(false);
    try {
      await setBedtime(next);
      if (part.enabled) await usePhoneStore.getState().ask();
    } catch (error) {
      console.error('Saving the bedtime failed', error);
      setFailed(true);
    }
  };

  if (failed && !value) return <Notice tone="danger">{t('bedtime.failed')}</Notice>;
  if (!value) return <div className="h-40"><Loading /></div>;
  return (
    <div className="space-y-4">
      <section className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">{t('bedtime.remind')}</p>
          <Switch label={t('bedtime.remind')} checked={value.enabled} onChange={() => change({ enabled: !value.enabled })} />
        </div>
        <p className="text-sm leading-relaxed text-muted">{t('bedtime.about')}</p>
      </section>
      {value.enabled && (
        <>
          <section className="card p-5">
            <TimeField
              label={t('bedtime.time')}
              required
              value={`${two(value.hour)}:${two(value.minute)}`}
              onChange={(event) => {
                // An emptied field has no time yet.
                if (!event.target.value) return;
                const [hour, minute] = event.target.value.split(':').map(Number);
                change({ hour, minute });
              }}
              className="text-4xl"
            />
          </section>
          <RepeatSelector value={value.repeatMask} onChange={(repeatMask) => change({ repeatMask })} hint={t(value.repeatMask === 0 ? 'bedtime.noDay' : 'alarm.repeat.weekly')} />
          {check && !check.notifications && (
            <Notice tone="danger">
              {t('bedtime.notifications')}{' '}
              <button type="button" className="min-h-12 font-semibold text-accent underline" onClick={() => openPhoneSettings('notifications')}>{t('check.open')}</button>
            </Notice>
          )}
        </>
      )}
      {failed && <Notice tone="danger">{t('bedtime.failed')}</Notice>}
    </div>
  );
}

export default function BedtimePage() {
  const { t } = useTranslation();
  return <DetailLayout title={t('bedtime.title')}>{canRing() ? <BedtimeForm /> : <Notice>{t('sleep.browser')}</Notice>}</DetailLayout>;
}
