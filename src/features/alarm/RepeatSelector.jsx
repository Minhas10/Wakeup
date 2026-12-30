import { useTranslation } from '../../hooks/useTranslation.js';
import { weekdayNames } from '../../utils/timeUtils.js';

export default function RepeatSelector({ value, onChange, hint }) {
  const { t, language } = useTranslation();
  const full = weekdayNames(language, 'long');
  const short = weekdayNames(language, 'narrow');
  return (
    <fieldset className="card p-5">
      <legend className="sr-only">{t('alarm.repeat')}</legend>
      <p aria-hidden className="font-semibold">{t('alarm.repeat')}</p>
      <div className="mt-3 flex justify-between gap-1">
        {full.map((name, bit) => (
          <label key={name} className="grid h-12 min-w-0 flex-1 place-items-center rounded-full border border-line text-sm font-semibold text-muted has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
            <input
              type="checkbox"
              className="sr-only"
              aria-label={name}
              checked={(value & (1 << bit)) !== 0}
              onChange={() => onChange(value ^ (1 << bit))}
            />
            <span aria-hidden>{short[bit]}</span>
          </label>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">{hint ?? t(value === 0 ? 'alarm.repeat.once' : 'alarm.repeat.weekly')}</p>
    </fieldset>
  );
}
