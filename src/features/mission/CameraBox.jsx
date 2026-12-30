import { Flashlight, FlashlightOff } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Loading from '../../components/common/Loading.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { moveCamera, setTorch, startCamera, stopCamera, watchCodes, watchSquats } from '../../services/mission/cameraService.js';

const quiet = (error) => console.error('The camera action failed', error);

/** What the native side reports in each mode. */
const SIGNALS = { barcode: watchCodes, squat: watchSquats };

/**
 * Free place on the page. The native camera picture lies exactly over it while this is mounted.
 * onSignal gets the codes in the mode barcode, and { state, count } in the mode squat.
 */
export default function CameraBox({ mode = 'photo', front = false, onSignal, ask = false, onReady, onProblem }) {
  const { t } = useTranslation();
  const place = useRef(null);
  const [ready, setReady] = useState(false);
  const [light, setLight] = useState(false);
  const opened = useEffectEvent(() => {
    setReady(true);
    onReady?.();
  });
  const failed = useEffectEvent((error) => {
    quiet(error);
    onProblem(error.code ?? 'CAMERA_FAILED');
  });
  const found = useEffectEvent((value) => onSignal(value));

  useEffect(() => {
    const element = place.current;
    let active = true;
    const follow = () => moveCamera(element).catch(quiet);
    const stopWatching = SIGNALS[mode]?.((value) => active && found(value));
    startCamera(element, { mode, front, ask }).then(() => {
      if (!active) return;
      follow();
      opened();
    }, (error) => active && failed(error));
    const observer = new ResizeObserver(follow);
    observer.observe(element);
    // Any part of the page may scroll.
    document.addEventListener('scroll', follow, true);
    return () => {
      active = false;
      observer.disconnect();
      document.removeEventListener('scroll', follow, true);
      stopWatching?.();
      stopCamera().catch(quiet);
    };
  }, [mode, front, ask]);

  const switchLight = async () => {
    try {
      if ((await setTorch(!light)).works) setLight(!light);
    } catch (error) {
      quiet(error);
    }
  };

  return (
    <div className="space-y-2">
      <div ref={place} className="mx-auto grid aspect-3/4 max-h-[46vh] max-w-full place-items-center rounded-3xl bg-black text-white">
        {!ready && <Loading />}
      </div>
      {/* The front camera has no light. */}
      {!front && <button type="button" disabled={!ready} aria-pressed={light} onClick={switchLight} className="mx-auto flex min-h-12 items-center gap-2 px-4 font-medium text-accent disabled:opacity-60">
        {light ? <FlashlightOff aria-hidden className="size-5" /> : <Flashlight aria-hidden className="size-5" />}
        {t('mission.camera.light')}
      </button>}
    </div>
  );
}
