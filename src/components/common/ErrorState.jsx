import { CircleAlert } from 'lucide-react';
import { useTranslation } from '../../hooks/useTranslation.js';
import Button from './Button.jsx';

export default function ErrorState({ onRetry }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
      <CircleAlert aria-hidden className="size-12 text-danger" />
      <h1 className="text-xl font-semibold">{t('error.title')}</h1>
      <p className="text-muted">{t('error.body')}</p>
      <Button onClick={onRetry}>{t('error.retry')}</Button>
    </div>
  );
}
