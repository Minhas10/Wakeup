import { Camera } from 'lucide-react';
import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import Notice from '../../components/common/Notice.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { canRing, openPhoneSettings } from '../../services/alarm/ringService.js';

/**
 * First explains, then opens the camera. Android asks for its permission only after this button.
 * children gets the function to call when the camera reports a problem.
 */
export default function CameraSetup({ open, onOpen, onClose, explain, openLabel, children }) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState(null);
  if (!canRing()) return <Notice>{t('mission.problem.BROWSER')}</Notice>;
  if (open) {
    return children((code) => {
      setProblem(code);
      onClose();
    });
  }
  return (
    <div className="space-y-4">
      <p className="leading-relaxed text-muted">{explain} {t('mission.camera.private')}</p>
      {problem && <Notice tone="danger">{t(`mission.setup.${problem === 'CAMERA_DENIED' || problem === 'CAMERA_MISSING' ? problem : 'CAMERA_FAILED'}`)}</Notice>}
      {problem === 'CAMERA_DENIED' && <Button variant="outline" className="w-full" onClick={() => openPhoneSettings('camera')}>{t('check.open')}</Button>}
      <Button
        className="w-full"
        onClick={() => {
          setProblem(null);
          onOpen();
        }}
      >
        <Camera aria-hidden className="size-5" />
        {openLabel}
      </Button>
    </div>
  );
}
