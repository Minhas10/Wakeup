import bn from '../../locales/bn/sentences.json';
import en from '../../locales/en/sentences.json';

export const SENTENCES = { en, bn };
export const SENTENCE_LENGTHS = ['short', 'medium', 'long'];

export function pickSentence({ language, length }, random = Math.random) {
  const list = SENTENCES[language][length];
  return list[Math.floor(random() * list.length)];
}

/** Keyboards write the same letter in different ways and add spaces. The eye cannot see these differences. */
export function cleanText(text, caseSensitive) {
  const clean = text.normalize('NFC').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  return caseSensitive ? clean : clean.toLowerCase();
}

export const isTyped = (text, sentence, caseSensitive) => cleanText(text, caseSensitive) === cleanText(sentence, caseSensitive);

/** Place of the first wrong or missing word. If only extra words are wrong, it is the place after the last word. */
export function firstWrongWord(text, sentence, caseSensitive) {
  const typed = cleanText(text, caseSensitive).split(' ');
  const words = cleanText(sentence, caseSensitive).split(' ');
  const index = words.findIndex((word, place) => word !== typed[place]);
  return index === -1 ? words.length : index;
}
