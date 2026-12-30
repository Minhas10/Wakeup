import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useBlocker, useSearchParams } from 'react-router';
import Button from '../../components/common/Button.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import Notice from '../../components/common/Notice.jsx';
import Select from '../../components/common/Select.jsx';
import Switch from '../../components/common/Switch.jsx';
import TimeField from '../../components/common/TimeField.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { alarmErrorKey } from '../../services/alarm/alarmService.js';
import { formatDuration, formatNumber, formatSeconds } from '../../utils/timeUtils.js';
import { alarmFormSchema, LABEL_MAX } from '../../utils/validation.js';
import MissionEditor from '../mission/MissionEditor.jsx';
import MissionSection from '../mission/MissionSection.jsx';
import RepeatSelector from './RepeatSelector.jsx';
import SoundPicker from './SoundPicker.jsx';

const FADE_SECONDS = [0, 15, 30, 60, 120, 300];
const SNOOZE_MINUTES = [1, 5, 10, 15, 20, 30];
const SNOOZE_LIMITS = [0, 1, 2, 3, 5, 10];
const CHECK_MINUTES = [0, 3, 5, 10, 15];
const RING_MINUTES = [1, 5, 10, 15, 30, 60, 120];

/** Keeps a stored value visible even if it is not one of the usual choices. */
const withCurrent = (options, current) => [...new Set([...options, current])].sort((a, b) => a - b);

/** testButton and children are functions that get isDirty and return extra buttons. */
export default function AlarmForm({ defaultValues, onSave, testButton, children }) {
  const { t, language } = useTranslation();
  const [errorKey, setErrorKey] = useState(null);
  const saved = useRef(false);
  const { control, register, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm({
    resolver: zodResolver(alarmFormSchema),
    defaultValues,
  });
  const time = useWatch({ control, name: 'time' });
  const volume = useWatch({ control, name: 'volume' });
  const snoozeLimit = useWatch({ control, name: 'snoozeLimit' });
  // Opening a mission changes only the last part of the address, and the form stays.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => isDirty && !saved.current && currentLocation.pathname !== nextLocation.pathname);
  const [params] = useSearchParams();
  useEffect(() => {
    // Nothing left to lose: let a waiting navigation finish.
    if (blocker.state === 'blocked' && !isDirty) blocker.proceed();
  }, [blocker, isDirty]);

  const save = async ({ time, ...values }) => {
    // A second tap while the first save is running must not make a second alarm.
    if (saved.current) return;
    setErrorKey(null);
    const [hour, minute] = time.split(':').map(Number);
    try {
      saved.current = true;
      await onSave({ ...values, hour, minute });
    } catch (error) {
      saved.current = false;
      console.error('Saving the alarm failed', error);
      setErrorKey(alarmErrorKey(error));
    }
  };

  const minutes = (value) => formatDuration(value * 60_000, language);
  const seconds = (value) => (value === 0
    ? t('alarm.fade.off')
    : formatSeconds(value, language));
  const checkAfter = (value) => (value === 0 ? t('alarm.wakeCheck.off') : t('alarm.wakeCheck.after', { duration: minutes(value) }));
  const times = (value) => (value === 0 ? t('alarm.snooze.off') : t('alarm.snooze.times', { count: formatNumber(value, language) }));

  return (
    <>
      <form onSubmit={(event) => handleSubmit(save)(event)} noValidate inert={params.has('mission')} className="space-y-4">
        <div className="card p-6">
          <TimeField label={t('alarm.time')} value={time} className="text-5xl" aria-invalid={Boolean(errors.time)} {...register('time')} />
        </div>
        {errors.time && <Notice tone="danger">{t('alarm.error.time')}</Notice>}
        {testButton?.(isDirty)}

        <Controller control={control} name="repeatMask" render={({ field }) => <RepeatSelector value={field.value} onChange={field.onChange} />} />

        <label className="block card p-5">
          <span className="font-semibold">{t('alarm.label')}</span>
          <input
            type="text"
            maxLength={LABEL_MAX}
            placeholder={t('alarm.label.example')}
            className="mt-3 min-h-12 w-full rounded-2xl border border-line bg-canvas px-4 placeholder:text-muted"
            {...register('label')}
          />
        </label>

        <section className="card p-5">
          <h2 className="mb-2 font-semibold">{t('alarm.sound')}</h2>
          <Controller control={control} name="soundRef" render={({ field }) => <SoundPicker value={field.value} volume={volume} onChange={field.onChange} />} />
          <label className="block py-2">
            <span className="flex justify-between font-medium">
              {t('alarm.volume')}
              <output>{formatNumber(volume / 100, language, { style: 'percent' })}</output>
            </span>
            <input type="range" min={10} max={100} step={5} className="mt-2 h-10 w-full accent-primary" {...register('volume', { valueAsNumber: true })} />
          </label>
          <Select label={t('alarm.fade')} options={withCurrent(FADE_SECONDS, defaultValues.fadeDuration)} format={seconds} {...register('fadeDuration', { valueAsNumber: true })} />
          <div className="flex items-center justify-between">
            <span aria-hidden className="font-medium">{t('alarm.vibration')}</span>
            <Switch label={t('alarm.vibration')} {...register('vibration')} />
          </div>
          <div className="flex items-center justify-between gap-4">
            <span aria-hidden>
              <span className="block font-medium">{t('alarm.voice')}</span>
              <span className="block text-sm text-muted">{t('alarm.voice.help')}</span>
            </span>
            <Switch label={t('alarm.voice')} {...register('voiceLabel')} />
          </div>
          <Select label={t('alarm.autoDismiss')} options={withCurrent(RING_MINUTES, defaultValues.autoDismissMinutes)} format={minutes} {...register('autoDismissMinutes', { valueAsNumber: true })} />
        </section>

        <section className="card p-5">
          <h2 className="mb-2 font-semibold">{t('alarm.snooze')}</h2>
          <Select label={t('alarm.snooze.limit')} options={withCurrent(SNOOZE_LIMITS, defaultValues.snoozeLimit)} format={times} {...register('snoozeLimit', { valueAsNumber: true })} />
          {snoozeLimit !== 0 && (
            <Select label={t('alarm.snooze.length')} options={withCurrent(SNOOZE_MINUTES, defaultValues.snoozeMinutes)} format={minutes} {...register('snoozeMinutes', { valueAsNumber: true })} />
          )}
        </section>

        <section className="card p-5">
          <Select label={t('alarm.wakeCheck')} options={withCurrent(CHECK_MINUTES, defaultValues.wakeCheckMinutes)} format={checkAfter} {...register('wakeCheckMinutes', { valueAsNumber: true })} />
          <p className="text-sm text-muted">{t('alarm.wakeCheck.help')}</p>
        </section>

        <Controller control={control} name="missions" render={({ field }) => <MissionSection value={field.value} onChange={field.onChange} />} />

        {errorKey && <Notice tone="danger">{t(errorKey)}</Notice>}
        <Button type="submit" disabled={isSubmitting} className="w-full">{t('alarm.save')}</Button>
        {children?.(isDirty)}

        {blocker.state === 'blocked' && (
          <ConfirmDialog
            title={t('alarm.discard.title')}
            body={t('alarm.discard.body')}
            confirmLabel={t('alarm.discard.confirm')}
            onConfirm={() => blocker.proceed()}
            onCancel={() => blocker.reset()}
          />
        )}
      </form>
      <Controller control={control} name="missions" render={({ field }) => <MissionEditor value={field.value} onChange={field.onChange} />} />
    </>
  );
}
