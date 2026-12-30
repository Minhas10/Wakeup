import { AlarmClock, ChartNoAxesColumn, Moon, Settings } from 'lucide-react';
import { NavLink } from 'react-router';
import { useTranslation } from '../../hooks/useTranslation.js';

const TABS = [
  { to: '/', key: 'nav.home', icon: AlarmClock },
  { to: '/sleep', key: 'nav.sleep', icon: Moon },
  { to: '/statistics', key: 'nav.statistics', icon: ChartNoAxesColumn },
  { to: '/settings', key: 'nav.settings', icon: Settings },
];

export default function BottomNavigation() {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('nav.label')} className="px-4 pt-1 pb-[calc(var(--safe-bottom)+0.5rem)]">
      <ul className="card mx-auto flex max-w-xl px-2">
        {TABS.map(({ to, key, icon: Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end
              replace
              className={({ isActive }) => `flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${isActive ? 'text-accent' : 'text-muted'}`}
            >
              {({ isActive }) => (
                <>
                  <span aria-hidden className={`grid h-8 w-14 place-items-center rounded-full ${isActive ? 'brand-fill' : ''}`}><Icon className="size-5" /></span>
                  {t(key)}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
