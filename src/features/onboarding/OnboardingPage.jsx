import { AlarmClock, Moon, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { useSettingsStore } from '../../store/settingsStore.js';

const SLIDES = [
  { id: 'wake', icon: AlarmClock },
  { id: 'sleep', icon: Moon },
  { id: 'private', icon: ShieldCheck },
];

export default function OnboardingPage() {
  const { t } = useTranslation();
  const finish = useSettingsStore((state) => state.finishOnboarding);
  const [index, setIndex] = useState(0);
  const { id, icon: Icon } = SLIDES[index];
  const last = index === SLIDES.length - 1;

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col overflow-y-auto px-6 pt-[calc(var(--safe-top)+1.5rem)] pb-[calc(var(--safe-bottom)+1.5rem)]">
      <p className="text-center text-lg font-bold text-accent">{t('app.name')}</p>
      <div key={id} aria-live="polite" className="page-in flex flex-1 flex-col items-center justify-center py-8 text-center">
        <span className="mb-10 grid size-32 place-items-center rounded-[2.5rem] brand-fill shadow-lg">
          <Icon aria-hidden className="size-16" />
        </span>
        <h1 className="text-3xl font-bold tracking-tight">{t(`onboarding.${id}.title`)}</h1>
        <p className="mt-4 max-w-sm text-lg leading-relaxed text-muted">{t(`onboarding.${id}.body`)}</p>
      </div>
      <div aria-hidden className="mb-8 flex justify-center gap-2">
        {SLIDES.map((slide, i) => (
          <span key={slide.id} className={`h-2 rounded-full transition-all ${i === index ? 'w-8 bg-primary' : 'w-2 bg-line'}`} />
        ))}
      </div>
      <Button onClick={() => (last ? finish() : setIndex(index + 1))}>
        {t(last ? 'onboarding.start' : 'onboarding.next')}
      </Button>
      <Button variant="ghost" className={`mt-2 ${last ? 'invisible' : ''}`} onClick={finish}>{t('onboarding.skip')}</Button>
    </main>
  );
}
