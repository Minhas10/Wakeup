import { useTranslation } from '../../hooks/useTranslation.js';

export default function Loading() {
  const { t } = useTranslation();
  return (
    <div role="status" className="grid h-full place-items-center">
      <span className="size-10 animate-spin rounded-full border-4 border-line border-t-primary" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  );
}
