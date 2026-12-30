export const MEMORY_KINDS = ['numbers', 'symbols', 'pattern'];
export const SYMBOLS = ['star', 'heart', 'sun', 'moon', 'cloud', 'key', 'bell', 'leaf', 'gift'];
export const LONGEST = 12;

/** Digits 0-9, or a place in the list of nine symbols or in the 3 x 3 field. */
const choices = (kind) => (kind === 'numbers' ? 10 : 9);

/** Every round is one step longer than the round before. */
export const roundLength = ({ length }, round) => Math.min(length + round, LONGEST);

/** The same item never comes twice in a row. In a pattern the user could not see that. */
export function makeSequence(kind, length, random = Math.random) {
  const sequence = [];
  while (sequence.length < length) {
    const item = Math.floor(random() * choices(kind));
    if (item !== sequence.at(-1)) sequence.push(item);
  }
  return sequence;
}

/** How long the whole sequence stays visible, in milliseconds. */
export const showTime = (length) => 1000 + 700 * length;

export const isSameSequence = (sequence, answer) => sequence.length === answer.length && sequence.every((item, index) => item === answer[index]);
