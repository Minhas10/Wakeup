import { useEffect, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { formatNumber } from '../../utils/timeUtils.js';

/** The notification uses the same time. */
const WAIT_SECONDS = 10;

/** Always there, but slow on purpose: a half-asleep tap must not skip the missions. */
export default function EmergencyStop({ onConfirm }) {
  const { t, language } = useTranslation();
  const [left, setLeft] = useState(null);
  useEffect(() => {
    if (!left) return undefined;
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);

  if (left === null) {
    return <button type="button" onClick={() => setLeft(WAIT_SECONDS)} className="mx-auto block min-h-12 px-4 text-sm font-medium underline underline-offset-4">{t('emergency.title')}</button>;
  }
  return (
    <section aria-label={t('emergency.title')} className="space-y-3 card p-5 text-left text-ink">
      <p>{t('emergency.body')}</p>
      <Button variant="danger" className="w-full" disabled={left > 0} onClick={onConfirm}>
        {left > 0 ? t('emergency.wait', { seconds: formatNumber(left, language) }) : t('emergency.confirm')}
      </Button>
      <Button variant="outline" className="w-full" onClick={() => setLeft(null)}>{t('emergency.back')}</Button>
    </section>
  );
}
