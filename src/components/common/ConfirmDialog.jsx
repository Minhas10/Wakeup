import { useEffect, useId, useRef } from 'react';
import { useTranslation } from '../../hooks/useTranslation.js';
import Button from './Button.jsx';

/** Shown while mounted. The safe choice comes first and has the focus. */
export default function ConfirmDialog({ title, body, confirmLabel, busy = false, onConfirm, onCancel }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="m-auto w-[calc(100%-2.5rem)] max-w-sm rounded-3xl bg-surface p-6 text-ink shadow-xl backdrop:bg-black/60"
    >
      <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 leading-relaxed text-muted">{body}</p>
      <div className="mt-6 flex flex-col gap-2">
        <Button variant="outline" disabled={busy} onClick={onCancel}>{t('common.cancel')}</Button>
        <Button variant="danger" disabled={busy} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}
