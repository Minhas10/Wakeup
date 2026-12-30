import { Mic, MicOff, Moon, Sunrise } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import Button from '../../components/common/Button.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Notice from '../../components/common/Notice.jsx';
import Switch from '../../components/common/Switch.jsx';
import { useAlarms } from '../../hooks/useAlarms.js';
import { useNow } from '../../hooks/useNow.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { openPhoneSettings } from '../../services/alarm/ringService.js';
import { askForMicrophone, startSleep, stopSleep } from '../../services/sleep/sleepService.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { useSleepStore } from '../../store/sleepStore.js';
import { formatAlarmTime, formatClock, formatLength } from '../../utils/timeUtils.js';

function Snoring({ on, onChange }) {
  const { t } = useTranslation();
  const [denied, setDenied] = useState(false);
  const toggle = async () => {
    if (on) return onChange(false);
    try {
      const allowed = await askForMicrophone();
      useSleepStore.getState().allowMicrophone(allowed);
      setDenied(!allowed);
      return onChange(allowed);
    } catch (error) {
      console.error('Asking for the microphone failed', error);
      return setDenied(true);
    }
  };
  return (
    <div className="mt-5 border-t border-line pt-3">
      <div className="flex items-center justify-between gap-3">
        <p className="font-medium">{t('sleep.snoring')}</p>
        <Switch label={t('sleep.snoring')} checked={on} onChange={toggle} />
      </div>
      <p className="text-sm leading-relaxed text-muted">{t('sleep.snoring.about')}</p>
      {denied && (
        <div className="mt-3 space-y-2">
          <Notice tone="danger">{t('sleep.snoring.denied')}</Notice>
          <Button variant="outline" className="w-full" onClick={() => openPhoneSettings('microphone')}>{t('check.open')}</Button>
        </div>
      )}
    </div>
  );
}

function Start({ now, onStart, busy }) {
  const { t, language } = useTranslation();
  const { next, status } = useAlarms(now);
  const wanted = useSettingsStore((state) => state.sleepSnoring);
  const setSleep = useSettingsStore((state) => state.setSleep);
  const { microphoneAllowed, feelsMovement } = useSleepStore();
  const snoring = wanted && microphoneAllowed;
  return (
    <section className="card p-6">
      <h2 className="text-xl font-semibold">{t('sleep.start.title')}</h2>
      <p className="mt-2 leading-relaxed text-muted">{t('sleep.start.tip')}</p>
      {!feelsMovement && <div className="mt-4"><Notice>{t('sleep.noSensor')}</Notice></div>}
      <Snoring on={snoring} onChange={(sleepSnoring) => setSleep({ sleepSnoring })} />
      <Button className="mt-5 w-full" disabled={busy} onClick={() => onStart(snoring)}>
        <Moon aria-hidden className="size-5" />
        {t('sleep.start')}
      </Button>
      {status === 'ready' && (
        <p className="mt-3 text-center text-sm text-muted">
          {next ? t('sleep.nextAlarm', { time: formatAlarmTime(next.hour, next.minute, language) }) : t('sleep.noAlarm')}
        </p>
      )}
    </section>
  );
}

function Running({ session, now, onEnd, busy }) {
  const { t, language } = useTranslation();
  const listening = useSleepStore((state) => state.listening);
  const [asking, setAsking] = useState(false);
  const Icon = listening ? Mic : MicOff;
  return (
    <section className="card p-6 text-center">
      <span className="orb mx-auto mb-4 grid size-16 place-items-center [--tone:#4338ca]"><Moon aria-hidden className="size-8" /></span>
      <h2 className="text-xl font-semibold">{t('sleep.running')}</h2>
      <p className="mt-2 text-4xl font-bold tabular-nums">{formatLength(now.getTime() - session.startedAt, language)}</p>
      <p className="mt-2 text-muted">{t('sleep.since', { time: formatClock(new Date(session.startedAt), language) })}</p>
      {session.audioEnabled && (
        <p className="mt-3 flex items-center justify-center gap-2 text-sm text-muted">
          <Icon aria-hidden className="size-5 shrink-0" />{t(listening ? 'sleep.listening' : 'sleep.notListening')}
        </p>
      )}
      <Button className="mt-5 w-full" disabled={busy} onClick={() => setAsking(true)}>
        <Sunrise aria-hidden className="size-5" />
        {t('sleep.awake')}
      </Button>
      <p className="mt-3 text-sm leading-relaxed text-muted">{t('sleep.endsWithAlarm')}</p>
      {asking && <ConfirmDialog title={t('sleep.end.title')} body={t('sleep.end.body')} confirmLabel={t('sleep.end')} busy={busy} onConfirm={onEnd} onCancel={() => setAsking(false)} />}
    </section>
  );
}

/** Starts the night, shows it while it runs, and ends it. The phone tracks natively, also with the screen off. */
export default function SleepNow() {
  const { t } = useTranslation();
  const now = useNow();
  const navigate = useNavigate();
  const session = useSleepStore((state) => state.session);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const run = async (action) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      console.error('The sleep action failed', error);
      setMessage({ tone: 'danger', key: 'sleep.failed' });
    } finally {
      setBusy(false);
    }
  };
  const end = async () => {
    const night = await stopSleep();
    if (night) navigate(`/sleep/${night.id}`);
    else setMessage({ tone: 'warning', key: 'sleep.tooShort' });
  };
  return (
    <>
      {session
        ? <Running session={session} now={now} busy={busy} onEnd={() => run(end)} />
        : <Start now={now} busy={busy} onStart={(snoring) => run(() => startSleep(snoring))} />}
      {message && <Notice tone={message.tone}>{t(message.key)}</Notice>}
    </>
  );
}
