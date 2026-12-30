import { useEffect } from 'react';
import Loading from '../../components/common/Loading.jsx';
import { showNativePage } from '../../services/native/appearanceNative.js';
import { useAlarmStore } from '../../store/alarmStore.js';
import { useRingStore } from '../../store/ringStore.js';
import { useSettingsStore } from '../../store/settingsStore.js';
import { useSleepStore } from '../../store/sleepStore.js';
import LanguageProvider from './LanguageProvider.jsx';
import ThemeProvider from './ThemeProvider.jsx';

export default function AppProvider({ children }) {
  const ready = useSettingsStore((state) => state.ready);
  const hydrate = useSettingsStore((state) => state.hydrate);
  // Home shows the alarms. Without them the user would see another loading circle.
  const alarmsRead = useAlarmStore((state) => state.status !== 'loading');
  useEffect(() => {
    hydrate();
    useAlarmStore.getState().load();
    useRingStore.getState().start();
    useSleepStore.getState().start();
  }, [hydrate]);
  useEffect(() => {
    if (ready && alarmsRead) showNativePage();
  }, [ready, alarmsRead]);

  return (
    <ThemeProvider>
      <LanguageProvider>{ready ? children : <Loading />}</LanguageProvider>
    </ThemeProvider>
  );
}
