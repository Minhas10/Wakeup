import { Check, Delete } from 'lucide-react';
import { useState } from 'react';
import OptionGroup from '../../components/common/OptionGroup.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { afterAnswer, DIFFICULTIES, isRightAnswer, makeQuestion, OPERATIONS, SIGNS } from '../../services/mission/math.js';
import { formatNumber } from '../../utils/timeUtils.js';

const LONGEST_ANSWER = 5;
const KEY = 'grid min-h-16 place-items-center rounded-2xl border border-line text-2xl font-semibold active:scale-[0.97]';

/** Own number keys, so the phone keyboard never covers the question. */
export default function MathMission({ config, onAnswer, onDone }) {
  const { t, language } = useTranslation();
  const [question, setQuestion] = useState(() => makeQuestion(config));
  const [state, setState] = useState({ solved: 0, mistakes: 0, restarted: false });
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const number = (value) => formatNumber(value, language);

  const check = () => {
    const right = isRightAnswer(question, text);
    const next = afterAnswer(state, right, config);
    onAnswer(right);
    setText('');
    setState(next);
    if (right) setMessage(t('mission.right'));
    else setMessage(t(next.restarted ? 'mission.math.restart' : 'mission.math.wrong'));
    if (next.solved === config.questions) onDone();
    else if (right || next.restarted) setQuestion(makeQuestion(config));
  };

  return (
    <div className="space-y-4">
      <ProgressBar label={t('mission.progress')} value={state.solved} max={config.questions} />
      <div className="card p-5 text-center">
        <p className="text-4xl font-bold tabular-nums">{number(question.a)} {SIGNS[question.operation]} {number(question.b)} =</p>
        <output aria-label={t('mission.math.answer')} className="mt-3 block min-h-14 rounded-2xl bg-canvas py-2 text-4xl font-bold tabular-nums">
          {[...text].map((digit) => number(Number(digit))).join('')}
        </output>
        <p role="status" className="mt-2 min-h-6 text-sm font-medium">{message}</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => (
          <button key={digit} type="button" className={`${KEY} bg-surface`} onClick={() => setText((old) => (old + digit).slice(0, LONGEST_ANSWER))}>{number(digit)}</button>
        ))}
        <button type="button" aria-label={t('mission.deleteLast')} className={`${KEY} bg-surface`} onClick={() => setText((old) => old.slice(0, -1))}><Delete aria-hidden className="size-7" /></button>
        <button type="button" className={`${KEY} bg-surface`} onClick={() => setText((old) => (old + 0).slice(0, LONGEST_ANSWER))}>{number(0)}</button>
        <button type="button" aria-label={t('mission.check')} disabled={text === ''} className={`${KEY} brand-fill disabled:opacity-60`} onClick={check}><Check aria-hidden className="size-7" /></button>
      </div>
    </div>
  );
}

export function MathSettings({ config, onChange }) {
  const { t, language } = useTranslation();
  const set = (name) => (event) => onChange({ ...config, [name]: Number(event.target.value) });
  const toggle = (operation) => {
    const next = OPERATIONS.filter((one) => (one === operation) !== config.operations.includes(one));
    // At least one kind of question must stay.
    if (next.length > 0) onChange({ ...config, operations: next });
  };
  return (
    <>
      <OptionGroup label={t('mission.difficulty')} value={config.difficulty} onChange={(difficulty) => onChange({ ...config, difficulty })} options={DIFFICULTIES.map((value) => ({ value, label: t(`mission.difficulty.${value}`) }))} />
      <fieldset className="card p-5">
        <legend className="sr-only">{t('mission.math.operations')}</legend>
        <p aria-hidden className="mb-3 font-semibold">{t('mission.math.operations')}</p>
        <div className="grid grid-cols-4 gap-2">
          {OPERATIONS.map((operation) => (
            <label key={operation} className="grid min-h-12 place-items-center rounded-2xl border border-line text-2xl font-semibold text-muted has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
              <input type="checkbox" className="sr-only" aria-label={t(`mission.math.${operation}`)} checked={config.operations.includes(operation)} onChange={() => toggle(operation)} />
              <span aria-hidden>{SIGNS[operation]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <section className="card p-5">
        <Select label={t('mission.math.questions')} options={[1, 2, 3, 5, 7, 10, 15, 20]} format={(value) => formatNumber(value, language)} value={config.questions} onChange={set('questions')} />
        <Select label={t('mission.math.retries')} options={[0, 1, 2, 3, 5]} format={(value) => (value === 0 ? t('mission.math.noLimit') : formatNumber(value, language))} value={config.retries} onChange={set('retries')} />
        <p className="text-sm text-muted">{t('mission.math.retries.help')}</p>
      </section>
    </>
  );
}
