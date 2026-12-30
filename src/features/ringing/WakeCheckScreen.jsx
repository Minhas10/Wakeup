import { Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useRingStore } from '../../store/ringStore.js';
import { formatClock } from '../../utils/timeUtils.js';

/** Covers the app while the phone asks if the user is really awake. */
export default function WakeCheckScreen({ alarm }) {
  const { t, language } = useTranslation();
  const failed = useRingStore((state) => state.failed);
  const { confirmAwake } = useRingStore.getState();
  const [busy, setBusy] = useState(false);
  // A tap that was meant for the page below must not be the answer.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 700);
    return () => clearTimeout(id);
  }, []);
  const confirm = async () => {
    setBusy(true);
    await confirmAwake(alarm.id);
    setBusy(false);
  };
  return (
    <main className="page-fill flex h-full flex-col overflow-y-auto px-6 pt-[calc(var(--safe-top)+2rem)] pb-[calc(var(--safe-bottom)+2rem)] text-center">
      <div className="m-auto w-full max-w-md py-6">
        <span className="brand-fill mx-auto grid size-24 place-items-center rounded-full shadow-lg"><Sun aria-hidden className="size-12" /></span>
        <h1 role="alert" className="mt-8 text-3xl font-bold">{t('wakeCheck.title')}</h1>
        {alarm.label && <p className="mt-3 text-lg font-medium wrap-break-word">{alarm.label}</p>}
        <p className="mt-3 text-muted">{t('wakeCheck.body', { time: formatClock(new Date(alarm.nextAt), language) })}</p>
      </div>
      <div className="mx-auto w-full max-w-md space-y-3">
        {failed && <div className="text-left"><Notice tone="danger">{t('ringing.error')}</Notice></div>}
        <Button disabled={busy || !ready} onClick={confirm} className="min-h-20 w-full text-xl">{t('sleep.awake')}</Button>
      </div>
    </main>
  );
}
