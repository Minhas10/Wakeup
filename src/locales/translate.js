import bn from './bn/translation.json';
import en from './en/translation.json';

export const dictionaries = { en, bn };

/** Flat-key lookup: chosen language, then English, then the key itself. {name} is filled from params. */
export function translate(language, key, params = {}) {
  const text = dictionaries[language]?.[key] ?? en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match);
}
