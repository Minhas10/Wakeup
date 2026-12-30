import { TriangleAlert } from 'lucide-react';

export default function Notice({ tone = 'warning', children }) {
  const look = tone === 'danger' ? 'border-danger' : 'border-warning';
  const color = tone === 'danger' ? 'text-danger' : 'text-warning';
  return (
    <p role={tone === 'danger' ? 'alert' : 'note'} className={`flex gap-3 rounded-2xl border bg-surface p-4 text-sm leading-relaxed ${look}`}>
      <TriangleAlert aria-hidden className={`mt-0.5 size-5 shrink-0 ${color}`} />
      <span>{children}</span>
    </p>
  );
}
