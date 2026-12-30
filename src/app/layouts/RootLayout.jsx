import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { useBackButton } from '../../hooks/useBackButton.js';
import RingingScreen from '../../features/ringing/RingingScreen.jsx';
import WakeCheckScreen from '../../features/ringing/WakeCheckScreen.jsx';
import { watchOpenSleep } from '../../services/sleep/sleepService.js';
import { useRingStore } from '../../store/ringStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';

/**
 * Sends new users to onboarding and finished users away from it.
 * A ringing alarm covers every screen. The screen below stays alive, so a half-written form is not lost.
 */
export default function RootLayout() {
  useBackButton();
  const navigate = useNavigate();
  useEffect(() => watchOpenSleep(() => navigate('/sleep')), [navigate]);
  const { pathname } = useLocation();
  const done = useSettingsStore((state) => state.onboardingDone);
  // Also a snoozed alarm, if the user does its missions now.
  const active = useRingStore((state) => state.ringing ?? state.snoozed.find(({ id }) => id === state.early) ?? null);
  // A ringing alarm is more important than the question of another one.
  const question = useRingStore((state) => (active ? undefined : state.checking.find(({ asking }) => asking)));
  const onOnboarding = pathname === '/onboarding';

  if (!done && !onOnboarding) return <Navigate to="/onboarding" replace />;
  if (done && onOnboarding) return <Navigate to="/" replace />;
  return (
    <>
      {active && <RingingScreen key={active.id} alarm={active} />}
      {question && <WakeCheckScreen key={question.id} alarm={question} />}
      <div hidden={active !== null || question !== undefined} className="h-full"><Outlet /></div>
    </>
  );
}
