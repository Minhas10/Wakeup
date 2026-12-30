import { describe, expect, test } from 'vitest';
import { afterAnswer, DIFFICULTIES, isRightAnswer, makeQuestion, OPERATIONS } from '../../src/services/mission/math.js';
import { isSameSequence, makeSequence, MEMORY_KINDS, roundLength, showTime } from '../../src/services/mission/memory.js';
import { configSchemas, FALLBACK, MISSION_TYPES, missionSchema } from '../../src/services/mission/missionConfig.js';
import { isSamePhoto } from '../../src/services/mission/photo.js';
import { cleanText, firstWrongWord, isTyped, pickSentence, SENTENCE_LENGTHS, SENTENCES } from '../../src/services/mission/typing.js';
import { missionRegistry } from '../../src/features/mission/missionRegistry.js';

const CALCULATE = { add: (a, b) => a + b, subtract: (a, b) => a - b, multiply: (a, b) => a * b, divide: (a, b) => a / b };

describe('math', () => {
  test.each(DIFFICULTIES.flatMap((difficulty) => OPERATIONS.map((operation) => [difficulty, operation])))('%s %s: the answer is right, whole and short enough to type', (difficulty, operation) => {
    for (let i = 0; i < 300; i += 1) {
      const question = makeQuestion({ difficulty, operations: [operation] });
      expect(question.operation).toBe(operation);
      expect(question.answer).toBe(CALCULATE[operation](question.a, question.b));
      expect(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < 100_000).toBe(true);
    }
  });

  test('harder means bigger numbers, and only chosen kinds appear', () => {
    const largest = (difficulty) => Math.max(...Array.from({ length: 300 }, () => makeQuestion({ difficulty, operations: ['add'] }).answer));
    expect(largest('easy')).toBeLessThanOrEqual(40);
    expect(largest('medium')).toBeGreaterThan(largest('easy'));
    expect(largest('hard')).toBeGreaterThan(largest('medium'));
    const kinds = new Set(Array.from({ length: 200 }, () => makeQuestion({ difficulty: 'easy', operations: ['add', 'divide'] }).operation));
    expect([...kinds].sort()).toEqual(['add', 'divide']);
  });

  test('only a correct whole number is right', () => {
    expect(isRightAnswer({ answer: 12 }, '12')).toBe(true);
    for (const text of ['', ' ', '13', '1 2', '12.0', '-12', 'x']) expect(isRightAnswer({ answer: 12 }, text)).toBe(false);
    expect(isRightAnswer({ answer: 0 }, '')).toBe(false);
  });

  test('the retry limit starts the mission again', () => {
    const start = { solved: 2, mistakes: 0 };
    const once = afterAnswer(start, false, { retries: 2 });
    expect(once).toEqual({ solved: 2, mistakes: 1, restarted: false });
    expect(afterAnswer(once, false, { retries: 2 })).toEqual({ solved: 0, mistakes: 0, restarted: true });
    expect(afterAnswer(once, true, { retries: 2 })).toEqual({ solved: 3, mistakes: 0, restarted: false });
    expect(afterAnswer({ solved: 2, mistakes: 99 }, false, { retries: 0 })).toMatchObject({ solved: 2, restarted: false });
  });
});

describe('memory', () => {
  test.each(MEMORY_KINDS)('%s: right length, allowed items, never twice in a row', (kind) => {
    for (let i = 0; i < 200; i += 1) {
      const sequence = makeSequence(kind, 8);
      expect(sequence).toHaveLength(8);
      sequence.forEach((item, index) => {
        expect(item >= 0 && item <= (kind === 'numbers' ? 9 : 8)).toBe(true);
        expect(item).not.toBe(sequence[index - 1]);
      });
    }
  });

  test('every round is longer, up to twelve', () => {
    expect([0, 1, 2].map((round) => roundLength({ length: 4 }, round))).toEqual([4, 5, 6]);
    expect(roundLength({ length: 10 }, 4)).toBe(12);
    expect(showTime(6)).toBeGreaterThan(showTime(3));
  });

  test('the order must be the same', () => {
    expect(isSameSequence([1, 2, 3], [1, 2, 3])).toBe(true);
    for (const answer of [[1, 3, 2], [1, 2], [1, 2, 3, 4], []]) expect(isSameSequence([1, 2, 3], answer)).toBe(false);
  });
});

describe('typing', () => {
  test('there are enough different sentences, and longer means longer', () => {
    for (const lists of Object.values(SENTENCES)) {
      const average = SENTENCE_LENGTHS.map((length) => {
        expect(new Set(lists[length]).size).toBeGreaterThanOrEqual(8);
        // A sentence that is already clean can always be typed exactly.
        for (const sentence of lists[length]) expect(cleanText(sentence, true)).toBe(sentence.normalize('NFC'));
        return lists[length].join('').length / lists[length].length;
      });
      expect(average[0] < average[1] && average[1] < average[2]).toBe(true);
    }
    expect(SENTENCES.bn.short).toContain(pickSentence({ language: 'bn', length: 'short' }));
  });

  test('capital letters count only if the user wants that', () => {
    expect(isTyped('good morning', 'Good morning', false)).toBe(true);
    expect(isTyped('good morning', 'Good morning', true)).toBe(false);
    expect(isTyped('Good morning', 'Good morning', true)).toBe(true);
  });

  test('differences that nobody can see are fine, all others are not', () => {
    expect(isTyped('  Good   morning ', 'Good morning', true)).toBe(true);
    // The same Bangla letter, written by the keyboard in two ways.
    expect(isTyped('\u09af\u09bc', '\u09df', true)).toBe(true);
    expect(isTyped('\u0995\u09c7\u09be', '\u0995\u09cb', true)).toBe(true);
    for (const text of ['', 'Good', 'Good morning x', 'Goodmorning', 'Good, morning']) expect(isTyped(text, 'Good morning', false)).toBe(false);
  });

  test('the first wrong word is found', () => {
    expect(firstWrongWord('I am awake', 'I am awake now', false)).toBe(3);
    expect(firstWrongWord('I an awake now', 'I am awake now', false)).toBe(1);
    expect(firstWrongWord('I am awake now yes', 'I am awake now', false)).toBe(4);
  });
});

test('a stricter photo setting needs more similarity', () => {
  const count = (similarity) => ['low', 'normal', 'high'].filter((strictness) => isSamePhoto(similarity, strictness)).length;
  expect([0, 0.3, 1].map(count)).toEqual([0, 0, 3]);
  const steps = Array.from({ length: 101 }, (_, index) => count(index / 100));
  expect(steps).toEqual([...steps].sort());
  expect(new Set(steps).size).toBe(4);
});

describe('settings', () => {
  const photo = { photoId: 3, strictness: 'high' };
  test('the registry and the schemas know the same types, and the defaults are allowed', () => {
    expect(Object.keys(missionRegistry).sort()).toEqual([...MISSION_TYPES].sort());
    for (const type of ['math', 'memory', 'typing', 'shake']) expect(configSchemas[type].safeParse(missionRegistry[type].defaults('bn')).success, type).toBe(true);
    expect(missionSchema.safeParse(FALLBACK).success).toBe(true);
  });

  test('photo and barcode need something to compare with', () => {
    expect(missionSchema.safeParse({ missionType: 'photo', config: missionRegistry.photo.defaults() }).success).toBe(false);
    expect(missionSchema.safeParse({ missionType: 'barcode', config: missionRegistry.barcode.defaults() }).success).toBe(false);
    expect(missionSchema.safeParse({ missionType: 'photo', config: photo }).success).toBe(true);
    expect(missionSchema.safeParse({ missionType: 'barcode', config: { value: '4006381333931', hint: '' } }).success).toBe(true);
  });

  test.each([
    { missionType: 'hack', config: {} },
    { missionType: 'math', config: { difficulty: 'easy', operations: [], questions: 3, retries: 0 } },
    { missionType: 'math', config: { difficulty: 'easy', operations: ['add'], questions: 0, retries: 0 } },
    { missionType: 'memory', config: { kind: 'numbers', length: 2, rounds: 1 } },
    { missionType: 'typing', config: { language: 'xx', length: 'short', sentences: 1, caseSensitive: false } },
    { missionType: 'shake', config: { target: 0, strength: 'normal' } },
    { missionType: 'photo', config: { photoId: '../x', strictness: 'normal' } },
    { missionType: 'barcode', config: { value: 'x'.repeat(4297), hint: '' } },
  ])('refused: %o', (mission) => expect(missionSchema.safeParse(mission).success).toBe(false));

  test('database fields are dropped', () => {
    const row = { id: 5, sortOrder: 0, enabled: true, missionType: 'photo', config: photo };
    expect(missionSchema.parse(row)).toEqual({ missionType: 'photo', config: photo });
  });
});
