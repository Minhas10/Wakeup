import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import { usePhoneCheck } from '../../hooks/usePhoneCheck.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { openPhoneSettings } from '../../services/alarm/ringService.js';

const NEEDED = ['notifications', 'fullScreen', 'exactAlarm', 'volume'];
const LOOKS = {
  ok: { icon: CircleCheck, color: 'text-success' },
  bad: { icon: CircleAlert, color: 'text-danger' },
  info: { icon: Info, color: 'text-warning' },
};
const AUTOSTART = {
  on: { look: 'ok', text: 'ok' },
  off: { look: 'bad', text: 'bad' },
  unknown: { look: 'info', text: 'unknown' },
};

/** Phone settings that decide whether an alarm can be seen and heard. */
export default function PhoneCheck() {
  const { t } = useTranslation();
  const check = usePhoneCheck();
  if (!check) return null;
  const rows = [
    ...NEEDED.map((name) => ({ name, look: check[name] ? 'ok' : 'bad', text: check[name] ? 'ok' : 'bad' })),
    // Only some phones have this setting.
    ...(check.autostart ? [{ name: 'autostart', ...AUTOSTART[check.autostart] }] : []),
    // A limit here is normal and Android still rings alarms, but some phone brands are stricter.
    { name: 'battery', look: check.battery ? 'ok' : 'info', text: check.battery ? 'ok' : 'bad' },
  ].map((row) => ({ ...row, ...LOOKS[row.look] }));
  return (
    <section className="card p-5">
      <h2 className="font-semibold">{t('check.title')}</h2>
      <ul className="mt-2 divide-y divide-line">
        {rows.map(({ name, icon: Icon, color, look, text }) => (
          <li key={name} className="flex items-start gap-3 py-3">
            <Icon aria-hidden className={`mt-0.5 size-6 shrink-0 ${color}`} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{t(`check.${name}`)}</p>
              <p className="text-sm leading-relaxed text-muted">{t(`check.${name}.${text}`)}</p>
              {look !== 'ok' && (
                <button type="button" onClick={() => openPhoneSettings(name)} className="-ml-2 min-h-12 px-2 font-semibold text-accent">
                  {t('check.open')}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t('check.limits')}</p>
    </section>
  );
}
