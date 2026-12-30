import { Bell, Cloud, Delete, Gift, Heart, Key, Leaf, Moon, Star, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import Button from '../../components/common/Button.jsx';
import OptionGroup from '../../components/common/OptionGroup.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { isSameSequence, makeSequence, MEMORY_KINDS, roundLength, showTime, SYMBOLS } from '../../services/mission/memory.js';
import { formatNumber } from '../../utils/timeUtils.js';

const ICONS = { star: Star, heart: Heart, sun: Sun, moon: Moon, cloud: Cloud, key: Key, bell: Bell, leaf: Leaf, gift: Gift };
const ITEM = 'grid min-h-16 place-items-center rounded-2xl border text-2xl font-semibold active:scale-[0.97]';

function Item({ kind, item }) {
  const { language } = useTranslation();
  if (kind === 'numbers') return formatNumber(item, language);
  const Icon = ICONS[SYMBOLS[item]];
  return <Icon aria-hidden className="size-8" />;
}

/** One sequence: wait for the user, show it, hide it, and take the answer. */
function Round({ kind, length, onResult }) {
  const { t, language } = useTranslation();
  const [sequence] = useState(() => makeSequence(kind, length));
  const [answer, setAnswer] = useState([]);
  const pattern = kind === 'pattern';
  // A pattern needs two steps for each square: on and off. Others are shown all at once.
  const steps = pattern ? length * 2 : 1;
  const [step, setStep] = useState(-1);
  const showing = step >= 0 && step < steps;
  const answering = step >= steps;

  useEffect(() => {
    if (!showing) return undefined;
    const time = pattern ? [650, 200][step % 2] : showTime(length);
    const id = setTimeout(() => setStep(step + 1), time);
    return () => clearTimeout(id);
  }, [showing, pattern, step, length]);

  const choose = (item) => {
    const next = [...answer, item];
    setAnswer(next);
    if (next.length === length) onResult(isSameSequence(sequence, next));
  };
  const name = (item) => {
    if (kind === 'numbers') return formatNumber(item, language);
    return kind === 'symbols' ? t(`symbol.${SYMBOLS[item]}`) : t('mission.memory.square', { number: formatNumber(item + 1, language) });
  };

  const lit = showing && step % 2 === 0 ? sequence[step / 2] : null;
  const items = kind === 'numbers' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 0] : SYMBOLS.map((_, index) => index);
  if (step < 0) {
    return (
      <div className="card p-6 text-center">
        <p className="mb-5 text-lg font-medium">{t(`mission.memory.ready.${kind}`, { count: formatNumber(length, language) })}</p>
        <Button className="w-full" onClick={() => setStep(0)}>{t('mission.memory.show')}</Button>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p role="status" className="text-center text-lg font-medium">{t(showing ? 'mission.memory.look' : 'mission.memory.repeat')}</p>
      {!pattern && (
        <div data-testid="sequence" className="flex min-h-24 flex-wrap items-center justify-center gap-3 card p-4 text-4xl font-bold">
          {(showing ? sequence : answer).map((item, index) => <span key={index} aria-label={name(item)}><Item kind={kind} item={item} /></span>)}
          {answering && Array.from({ length: length - answer.length }, (_, index) => <span key={`empty-${index}`} aria-hidden className="h-1 w-6 rounded-full bg-muted/50" />)}
        </div>
      )}
      {(pattern || answering) && (
        <div className={`mx-auto grid max-w-sm gap-2 ${kind === 'numbers' ? 'grid-cols-5' : 'grid-cols-3'}`}>
          {items.map((item) => (
            <button key={item} type="button" disabled={!answering} aria-label={name(item)} data-lit={lit === item || undefined} onClick={() => choose(item)} className={`${ITEM} ${pattern ? 'aspect-square' : ''} ${lit === item ? 'border-primary bg-primary' : 'border-line bg-surface'}`}>
              {!pattern && <Item kind={kind} item={item} />}
            </button>
          ))}
        </div>
      )}
      {answering && (
        <div className="flex items-center justify-between">
          <span className="text-muted tabular-nums">{formatNumber(answer.length, language)} / {formatNumber(length, language)}</span>
          <Button variant="outline" disabled={answer.length === 0} onClick={() => setAnswer(answer.slice(0, -1))}>
            <Delete aria-hidden className="size-5" />
            {t('mission.deleteLast')}
          </Button>
        </div>
      )}
    </div>
  );
}

export default function MemoryMission({ config, onAnswer, onDone }) {
  const { t } = useTranslation();
  const [round, setRound] = useState(0);
  const [turn, setTurn] = useState(0);
  const [message, setMessage] = useState('');

  const finish = (right) => {
    onAnswer(right);
    setMessage(t(right ? 'mission.right' : 'mission.memory.wrong'));
    setTurn(turn + 1);
    if (!right) return;
    setRound(round + 1);
    if (round + 1 === config.rounds) onDone();
  };

  return (
    <div className="space-y-4">
      <ProgressBar label={t('mission.progress')} value={round} max={config.rounds} />
      <p role="status" className="min-h-6 text-center text-sm font-medium">{message}</p>
      {round < config.rounds && <Round key={turn} kind={config.kind} length={roundLength(config, round)} onResult={finish} />}
    </div>
  );
}

export function MemorySettings({ config, onChange }) {
  const { t, language } = useTranslation();
  const set = (name) => (event) => onChange({ ...config, [name]: Number(event.target.value) });
  const format = (value) => formatNumber(value, language);
  return (
    <>
      <OptionGroup label={t('mission.memory.kind')} value={config.kind} onChange={(kind) => onChange({ ...config, kind })} options={MEMORY_KINDS.map((value) => ({ value, label: t(`mission.memory.kind.${value}`) }))} />
      <section className="card p-5">
        <Select label={t('mission.memory.length')} options={[3, 4, 5, 6, 7, 8, 9, 10]} format={format} value={config.length} onChange={set('length')} />
        <Select label={t('mission.memory.rounds')} options={[1, 2, 3, 4, 5]} format={format} value={config.rounds} onChange={set('rounds')} />
        <p className="text-sm text-muted">{t('mission.memory.help')}</p>
      </section>
    </>
  );
}
