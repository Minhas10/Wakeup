import { Brain, Calculator, Camera, Dumbbell, Footprints, Keyboard, QrCode, Route, ScanSearch, Vibrate } from 'lucide-react';
import { OPERATIONS } from '../../services/mission/math.js';
import { formatNumber, formatSeconds } from '../../utils/timeUtils.js';
import BarcodeMission, { BarcodeSettings } from './BarcodeMission.jsx';
import ItemHuntMission, { ItemHuntSettings } from './ItemHuntMission.jsx';
import MathMission, { MathSettings } from './MathMission.jsx';
import MemoryMission, { MemorySettings } from './MemoryMission.jsx';
import PhotoMission, { PhotoSettings } from './PhotoMission.jsx';
import ShakeMission, { ShakeSettings } from './ShakeMission.jsx';
import SquatMission, { SquatSettings } from './SquatMission.jsx';
import StepMission, { StepSettings } from './StepMission.jsx';
import TypingMission, { TypingSettings } from './TypingMission.jsx';
import WalkingMission, { WalkingSettings } from './WalkingMission.jsx';

/**
 * Everything the app needs to know about a mission type. A new type needs one entry here and one schema in
 * services/mission/missionConfig.js.
 * Mission gets { config, onAnswer(right), onProgress(), onDone(), onProblem(code) }. Settings gets { config, onChange }.
 * onPhone: works only in the Android app.
 * tone: colour of the round icon, dark enough for a white sign.
 */
export const missionRegistry = {
  math: {
    icon: Calculator, tone: '#7c3aed', Mission: MathMission, Settings: MathSettings,
    defaults: () => ({ difficulty: 'easy', operations: OPERATIONS, questions: 3, retries: 3 }),
    summary: (config, t, language) => `${t(`mission.difficulty.${config.difficulty}`)} · ${t('mission.math.count', { count: formatNumber(config.questions, language) })}`,
  },
  memory: {
    icon: Brain, tone: '#db2777', Mission: MemoryMission, Settings: MemorySettings,
    defaults: () => ({ kind: 'numbers', length: 4, rounds: 2 }),
    summary: (config, t, language) => `${t(`mission.memory.kind.${config.kind}`)} · ${t('mission.memory.count', { count: formatNumber(config.length, language) })}`,
  },
  typing: {
    icon: Keyboard, tone: '#2563eb', Mission: TypingMission, Settings: TypingSettings,
    defaults: (language) => ({ language, length: 'short', sentences: 1, caseSensitive: false }),
    summary: (config, t, language) => `${t(`mission.typing.length.${config.length}`)} · ${t('mission.typing.count', { count: formatNumber(config.sentences, language) })}`,
  },
  shake: {
    icon: Vibrate, tone: '#c2410c', Mission: ShakeMission, Settings: ShakeSettings, onPhone: true,
    defaults: () => ({ target: 30, strength: 'normal' }),
    summary: (config, t, language) => t('mission.shake.count', { count: formatNumber(config.target, language) }),
  },
  photo: {
    icon: Camera, tone: '#0f7a3d', Mission: PhotoMission, Settings: PhotoSettings, onPhone: true,
    defaults: () => ({ strictness: 'normal' }),
    summary: (config, t) => t(`mission.photo.strictness.${config.strictness}`),
  },
  barcode: {
    icon: QrCode, tone: '#c81e3a', Mission: BarcodeMission, Settings: BarcodeSettings, onPhone: true,
    defaults: () => ({ hint: '' }),
    summary: (config, t) => config.hint || t('mission.barcode.any'),
  },
  step: {
    icon: Footprints, tone: '#0f766e', Mission: StepMission, Settings: StepSettings, onPhone: true,
    defaults: () => ({ target: 30 }),
    summary: (config, t, language) => t('mission.step.count', { count: formatNumber(config.target, language) }),
  },
  walking: {
    icon: Route, tone: '#0369a1', Mission: WalkingMission, Settings: WalkingSettings, onPhone: true,
    defaults: () => ({ seconds: 60 }),
    summary: (config, t, language) => formatSeconds(config.seconds, language),
  },
  squat: {
    icon: Dumbbell, tone: '#a21caf', Mission: SquatMission, Settings: SquatSettings, onPhone: true,
    defaults: () => ({ target: 5, camera: 'front' }),
    summary: (config, t, language) => t('mission.squat.count', { count: formatNumber(config.target, language) }),
  },
  aiItemHunt: {
    icon: ScanSearch, tone: '#a16207', Mission: ItemHuntMission, Settings: ItemHuntSettings, onPhone: true,
    defaults: () => ({ items: ['bottle', 'cup', 'chair'], count: 1 }),
    summary: (config, t) => config.items.map((item) => t(`item.${item}`)).join(', '),
  },
};
