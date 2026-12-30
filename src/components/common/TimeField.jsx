import { useTranslation } from '../../hooks/useTranslation.js';
import { formatAlarmTime } from '../../utils/timeUtils.js';

/**
 * A time as "5:45 PM", like everywhere else in the app. Android would write it in the style of the phone's language,
 * often with 24 hours. The real field lies invisible on top, so a tap opens Android's own clock. value: "17:45".
 */
export default function TimeField({ label, value, className, ...props }) {
  const { language } = useTranslation();
  return (
    <div className="relative rounded-2xl text-center has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      <p aria-hidden className="font-medium text-muted">{label}</p>
      <p aria-hidden className={`mt-2 font-bold whitespace-nowrap tabular-nums ${className}`}>
        {value ? formatAlarmTime(...value.split(':').map(Number), language) : '– : –'}
      </p>
      <input type="time" aria-label={label} value={value} className="absolute inset-0 size-full cursor-pointer opacity-0" {...props} />
    </div>
  );
}
