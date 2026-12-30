import { useTranslation } from '../../hooks/useTranslation.js';
import { formatNumber } from '../../utils/timeUtils.js';

/** "2 / 5" with a bar. The label is read by TalkBack. */
export default function ProgressBar({ label, value, max }) {
  const { language } = useTranslation();
  return (
    <div className="flex items-center gap-3">
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-3 flex-1 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full brand-fill transition-[width]" style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <span aria-hidden className="font-semibold tabular-nums">{formatNumber(value, language)} / {formatNumber(max, language)}</span>
    </div>
  );
}
