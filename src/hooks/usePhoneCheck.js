import { useEffect } from 'react';
import { usePhoneStore } from '../store/phoneStore.js';

/** Phone settings that alarms need. Read again on every return to the app. */
export function usePhoneCheck() {
  const check = usePhoneStore((state) => state.check);
  const refresh = usePhoneStore((state) => state.refresh);
  useEffect(() => {
    refresh();
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);
  return check;
}
