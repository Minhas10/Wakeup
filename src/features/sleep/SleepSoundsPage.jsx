import { CloudRain, Fan, Music2, Radio, Square, Waves, Wind } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import DetailLayout from '../../app/layouts/DetailLayout.jsx';
import Button from '../../components/common/Button.jsx';
import Notice from '../../components/common/Notice.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing } from '../../services/alarm/ringService.js';
import { minutesLeft, playSleepSound, SLEEP_SOUNDS, SLEEP_TIMERS, stopSleepSound } from '../../services/sleep/sleepSoundService.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { useSleepStore } from '../../store/sleepStore.js';
import { formatClock, formatDuration, formatNumber } from '../../utils/timeUtils.js';

const LOOK = {
  rain: [CloudRain, '#0369a1'], ocean: [Waves, '#0f766e'], wind: [Wind, '#4d7c0f'],
  white: [Radio, '#6b7280'], deep: [Fan, '#6d28d9'], tones: [Music2, '#be185d'],
};

export default function SleepSoundsPage() {
  const { t, language } = useTranslation();
  const sound = useSleepStore((state) => state.sound);
  const minutes = useSettingsStore((state) => state.sleepMinutes);
  const saved = useSettingsStore((state) => state.sleepVolume);
  const setSleep = useSettingsStore((state) => state.setSleep);
  const [volume, setVolume] = useState(saved);
  const [failed, setFailed] = useState(false);
  const waiting = useRef(null);
  useEffect(() => () => clearTimeout(waiting.current), []);

  const run = async (action) => {
    setFailed(false);
    try {
      await action();
    } catch (error) {
      console.error('The sleep sound failed', error);
      setFailed(true);
    }
  };
  const changeTimer = (sleepMinutes) => {
    setSleep({ sleepMinutes });
    if (sound) run(() => playSleepSound(sound.name, volume, sleepMinutes));
  };
  const changeVolume = (sleepVolume) => {
    setVolume(sleepVolume);
    clearTimeout(waiting.current);
    // The slider sends many values. The phone gets only the last one.
    waiting.current = setTimeout(() => {
      setSleep({ sleepVolume });
      const { sound: playing } = useSleepStore.getState();
      if (playing) run(() => playSleepSound(playing.name, sleepVolume, minutesLeft(playing.endsAt, Date.now())));
    }, 200);
  };

  return (
    <DetailLayout title={t('sleepSound.title')}>
      {!canRing() ? <Notice>{t('sleep.browser')}</Notice> : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {SLEEP_SOUNDS.map((name) => {
              const [Icon, tone] = LOOK[name];
              const on = sound?.name === name;
              return (
                <button key={name} type="button" aria-pressed={on} onClick={() => run(() => (on ? stopSleepSound() : playSleepSound(name, volume, minutes)))} className={`card flex min-h-32 flex-col items-center justify-center gap-3 p-4 font-semibold transition active:scale-[0.98] ${on ? 'outline-3 outline-accent' : ''}`}>
                  <span className="orb grid size-14 place-items-center" style={{ '--tone': tone }}><Icon aria-hidden className="size-7" /></span>
                  {t(`sleepSound.${name}`)}
                </button>
              );
            })}
          </div>
          {failed && <Notice tone="danger">{t('sleepSound.failed')}</Notice>}
          <section className="card p-5">
            <label className="block">
              <span className="flex justify-between font-medium"><span>{t('alarm.volume')}</span><span aria-hidden className="tabular-nums">{formatNumber(volume / 100, language, { style: 'percent' })}</span></span>
              <input type="range" min="5" max="100" step="5" value={volume} onChange={(event) => changeVolume(Number(event.target.value))} className="h-12 w-full accent-accent" />
            </label>
            <p className="text-sm text-muted">{t('sleepSound.volume')}</p>
            <Select label={t('sleepSound.timer')} options={SLEEP_TIMERS} format={(value) => (value === 0 ? t('sleepSound.noTimer') : formatDuration(value * 60_000, language))} value={minutes} onChange={(event) => changeTimer(Number(event.target.value))} />
            {sound?.endsAt && <p role="status" className="text-sm text-muted">{t('sleepSound.endsAt', { time: formatClock(new Date(sound.endsAt), language) })}</p>}
          </section>
          {sound && (
            <Button variant="outline" className="w-full" onClick={() => run(stopSleepSound)}>
              <Square aria-hidden className="size-5" />
              {t('sleepSound.stop')}
            </Button>
          )}
          <p className="px-1 text-sm leading-relaxed text-muted">{t('sleepSound.alarm')}</p>
        </div>
      )}
    </DetailLayout>
  );
}
