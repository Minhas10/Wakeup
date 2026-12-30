export const OPERATIONS = ['add', 'subtract', 'multiply', 'divide'];
export const DIFFICULTIES = ['easy', 'medium', 'hard'];
export const SIGNS = { add: '+', subtract: '−', multiply: '×', divide: '÷' };

/** Smallest and largest number. Sums use the first pair twice, products use both pairs. */
const LEVELS = {
  easy: { sum: [2, 20], factors: [[2, 5], [2, 9]] },
  medium: { sum: [11, 99], factors: [[3, 9], [11, 20]] },
  hard: { sum: [101, 999], factors: [[6, 19], [12, 49]] },
};

const between = ([min, max], random) => min + Math.floor(random() * (max - min + 1));

/** A random question with a whole answer that is never negative. */
export function makeQuestion({ difficulty, operations }, random = Math.random) {
  const operation = operations[between([0, operations.length - 1], random)];
  const { sum, factors } = LEVELS[difficulty];
  if (operation === 'add' || operation === 'subtract') {
    const [low, high] = [between(sum, random), between(sum, random)].sort((a, b) => a - b);
    return operation === 'add' ? { operation, a: low, b: high, answer: low + high } : { operation, a: high, b: low, answer: high - low };
  }
  const [a, b] = factors.map((range) => between(range, random));
  return operation === 'multiply' ? { operation, a, b, answer: a * b } : { operation, a: a * b, b: a, answer: b };
}

/** Only digits count as an answer, so an empty field is never zero. */
export const isRightAnswer = ({ answer }, text) => /^\d+$/.test(text) && Number(text) === answer;

/** Where the user stands after an answer. Too many mistakes at one question start the mission again. */
export function afterAnswer({ solved, mistakes }, right, { retries }) {
  if (right) return { solved: solved + 1, mistakes: 0, restarted: false };
  const restarted = retries > 0 && mistakes + 1 >= retries;
  return { solved: restarted ? 0 : solved, mistakes: restarted ? 0 : mistakes + 1, restarted };
}
