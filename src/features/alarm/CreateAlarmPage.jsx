import DetailLayout from '../../app/layouts/DetailLayout.jsx';
import { useGoBack } from '../../hooks/useGoBack.js';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useAlarmStore } from '../../store/alarmStore.js';
import AlarmForm from './AlarmForm.jsx';

const NEW_ALARM = {
  time: '07:00', repeatMask: 0, label: '', soundRef: 'default', volume: 80, fadeDuration: 30, vibration: true,
  voiceLabel: false, autoDismissMinutes: 30, snoozeMinutes: 5, snoozeLimit: 3, wakeCheckMinutes: 0,
  missions: [],
};

export default function CreateAlarmPage() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const save = useAlarmStore((state) => state.save);
  const onSave = async (values) => {
    await save(values);
    goBack();
  };
  return (
    <DetailLayout title={t('alarm.new')}>
      <AlarmForm defaultValues={NEW_ALARM} onSave={onSave} />
    </DetailLayout>
  );
}
