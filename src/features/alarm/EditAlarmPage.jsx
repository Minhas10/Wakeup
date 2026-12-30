import { BellRing, Copy, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import DetailLayout from '../../app/layouts/DetailLayout.jsx';
import Button from '../../components/common/Button.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Loading from '../../components/common/Loading.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useGoBack } from '../../hooks/useGoBack.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { alarmErrorKey, getAlarm, getMissions } from '../../services/alarm/alarmService.js';
import { canRing } from '../../services/alarm/ringService.js';
import { useAlarmStore } from '../../store/alarmStore.js';
import { useRingStore } from '../../store/ringStore.js';
import AlarmForm from './AlarmForm.jsx';

const pad = (number) => String(number).padStart(2, '0');

const FIELDS = [
  'repeatMask', 'label', 'soundRef', 'volume', 'fadeDuration', 'vibration', 'voiceLabel', 'autoDismissMinutes', 'snoozeMinutes', 'snoozeLimit', 'wakeCheckMinutes',
];

function toFormValues(alarm, missions) {
  return { missions, time: `${pad(alarm.hour)}:${pad(alarm.minute)}`, ...Object.fromEntries(FIELDS.map((name) => [name, alarm[name]])) };
}

function EditAlarm({ id }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const goBack = useGoBack();
  const { save, duplicate, remove } = useAlarmStore.getState();
  const [values, setValues] = useState(null);
  const [errorKey, setErrorKey] = useState(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);

  // The form is gone by now, so it cannot ask about unsaved changes of a deleted alarm.
  useEffect(() => {
    if (deleted) goBack();
  }, [deleted, goBack]);

  useEffect(() => {
    let active = true;
    Promise.all([getAlarm(id), getMissions(id)]).then(
      ([alarm, missions]) => active && setValues(toFormValues(alarm, missions)),
      (error) => {
        console.error('Opening the alarm failed', error);
        if (active) setErrorKey(alarmErrorKey(error));
      },
    );
    return () => {
      active = false;
    };
  }, [id]);

  const run = async (action) => {
    setBusy(true);
    setErrorKey(null);
    try {
      await action();
    } catch (error) {
      console.error('Changing the alarm failed', error);
      setErrorKey(alarmErrorKey(error));
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };

  /** Home shows the waiting test and its Stop button. */
  const startTest = () => run(async () => {
    await useRingStore.getState().test(id);
    navigate('/', { replace: true });
  });

  return (
    <DetailLayout title={t('alarm.edit')}>
      {errorKey && <div className="mb-4"><Notice tone="danger">{t(errorKey)}</Notice></div>}
      {(deleted || (!values && !errorKey)) && <div className="h-40"><Loading /></div>}
      {values && !deleted && (
        <AlarmForm
          defaultValues={values}
          onSave={async (values) => {
            await save(values, id);
            goBack();
          }}
          testButton={(isDirty) => canRing() && (
            <Button variant="outline" disabled={busy || isDirty} onClick={startTest} className="w-full">
              <BellRing aria-hidden className="size-5" />
              {t('alarm.test')}
            </Button>
          )}
        >
          {(isDirty) => (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  disabled={busy || isDirty}
                  onClick={() => run(async () => navigate(`/alarms/${(await duplicate(id)).id}`, { replace: true }))}
                >
                  <Copy aria-hidden className="size-5" />
                  {t('alarm.duplicate')}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => setAsking(true)}>
                  <Trash2 aria-hidden className="size-5" />
                  {t('alarm.delete')}
                </Button>
              </div>
              {isDirty && <p className="text-center text-sm text-muted">{t('alarm.saveFirst')}</p>}
            </>
          )}
        </AlarmForm>
      )}
      {asking && (
        <ConfirmDialog
          title={t('alarm.delete.title')}
          body={t('alarm.delete.body')}
          confirmLabel={t('alarm.delete')}
          busy={busy}
          onCancel={() => setAsking(false)}
          onConfirm={() => run(async () => {
            await remove(id);
            setDeleted(true);
          })}
        />
      )}
    </DetailLayout>
  );
}

/** The key gives every alarm its own fresh form. */
export default function EditAlarmPage() {
  const id = Number(useParams().id);
  return <EditAlarm key={id} id={id} />;
}
