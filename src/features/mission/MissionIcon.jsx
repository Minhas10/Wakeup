import { AlarmClock } from 'lucide-react';
import { missionRegistry } from './missionRegistry.js';

const NONE = { icon: AlarmClock, tone: '#475069' };

/** Round icon of a mission type, or a clock for an alarm without missions. Decoration only: the name stands next to it. */
export default function MissionIcon({ type, className = 'size-12', iconClassName = 'size-6' }) {
  const { icon: Icon, tone } = missionRegistry[type] ?? NONE;
  return (
    <span aria-hidden className={`orb grid shrink-0 place-items-center ${className}`} style={{ '--tone': tone }}>
      <Icon className={iconClassName} />
    </span>
  );
}
