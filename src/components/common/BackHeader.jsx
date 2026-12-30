import { ArrowLeft } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation.js';

/** Title with a back arrow. */
export default function BackHeader({ title, action, onBack }) {
  const { t } = useTranslation();
  return (
    <header className="mb-5 flex items-center gap-3">
      <button type="button" aria-label={t('common.back')} onClick={onBack} className="card grid size-12 shrink-0 place-items-center rounded-full">
        <ArrowLeft aria-hidden className="size-6" />
      </button>
      <h1 className="flex-1 text-2xl font-bold tracking-tight">{title}</h1>
      {action}
    </header>
  );
}
