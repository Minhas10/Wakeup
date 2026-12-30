import { useState } from 'react';
import Button from '../../components/common/Button.jsx';
import OptionGroup from '../../components/common/OptionGroup.jsx';
import ProgressBar from '../../components/common/ProgressBar.jsx';
import Select from '../../components/common/Select.jsx';
import Switch from '../../components/common/Switch.jsx';
import { useTranslation } from '../../hooks/useTranslation.js';
import { translate } from '../../locales/translate.js';
import { firstWrongWord, isTyped, pickSentence, SENTENCE_LENGTHS } from '../../services/mission/typing.js';
import { LANGUAGES } from '../../utils/constants.js';
import { formatNumber } from '../../utils/timeUtils.js';

export default function TypingMission({ config, onAnswer, onDone }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(0);
  const [sentence, setSentence] = useState(() => pickSentence(config));
  const [text, setText] = useState('');
  const [wrongWord, setWrongWord] = useState(-1);

  const check = () => {
    const right = isTyped(text, sentence, config.caseSensitive);
    onAnswer(right);
    if (!right) {
      setWrongWord(firstWrongWord(text, sentence, config.caseSensitive));
      return;
    }
    setWrongWord(-1);
    setText('');
    setDone(done + 1);
    if (done + 1 === config.sentences) onDone();
    else setSentence(pickSentence(config));
  };

  return (
    <div className="space-y-4">
      <ProgressBar label={t('mission.progress')} value={done} max={config.sentences} />
      <p lang={config.language} className="card p-5 text-xl leading-relaxed font-medium select-none">
        {sentence.split(' ').map((word, index) => (
          <span key={index}>
            {index > 0 && ' '}
            {index === wrongWord ? <mark className="rounded bg-danger px-1 text-canvas">{word}</mark> : word}
          </span>
        ))}
      </p>
      {/* No help from the keyboard and no pasting: the user should really type. */}
      <textarea
        aria-label={t('mission.typing.field')}
        placeholder={t('mission.typing.field')}
        lang={config.language}
        rows={3}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setWrongWord(-1);
        }}
        onPaste={(event) => event.preventDefault()}
        className="w-full rounded-2xl border border-line bg-surface p-4 text-lg"
      />
      <p role="status" className="min-h-6 text-sm font-medium">{wrongWord >= 0 && t('mission.typing.wrong')}</p>
      <Button className="w-full" disabled={text.trim() === ''} onClick={check}>{t('mission.check')}</Button>
    </div>
  );
}

export function TypingSettings({ config, onChange }) {
  const { t, language } = useTranslation();
  return (
    <>
      <OptionGroup label={t('mission.typing.length')} value={config.length} onChange={(length) => onChange({ ...config, length })} options={SENTENCE_LENGTHS.map((value) => ({ value, label: t(`mission.typing.length.${value}`) }))} />
      <OptionGroup label={t('mission.typing.language')} value={config.language} onChange={(value) => onChange({ ...config, language: value })} options={LANGUAGES.map((value) => ({ value, label: translate(value, 'language.name'), lang: value }))} />
      <section className="card p-5">
        <Select label={t('mission.typing.sentences')} options={[1, 2, 3, 4, 5]} format={(value) => formatNumber(value, language)} value={config.sentences} onChange={(event) => onChange({ ...config, sentences: Number(event.target.value) })} />
        <div className="flex items-center justify-between gap-4">
          <span aria-hidden>
            <span className="block font-medium">{t('mission.typing.case')}</span>
            <span className="block text-sm text-muted">{t('mission.typing.case.help')}</span>
          </span>
          <Switch label={t('mission.typing.case')} checked={config.caseSensitive} onChange={(event) => onChange({ ...config, caseSensitive: event.target.checked })} />
        </div>
      </section>
    </>
  );
}
