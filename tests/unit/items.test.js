import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { translate } from '../../src/locales/translate.js';
import { chooseItems, ITEMS, seenItems } from '../../src/services/mission/items.js';
import { missionSchema } from '../../src/services/mission/missionConfig.js';

test('the app offers exactly the things that the Android side can name', () => {
  const kotlin = readFileSync('android/app/src/main/java/com/wakeup/app/mission/ItemFinder.kt', 'utf8');
  const names = [...kotlin.matchAll(/\d+ to "(\w+)"/g)].map(([, name]) => name);
  expect(names.sort()).toEqual([...ITEMS].sort());
  for (const name of ITEMS) for (const language of ['en', 'bn']) expect(translate(language, `item.${name}`)).not.toBe(`item.${name}`);
});

test('chosen things are different, and never more than there are', () => {
  for (let i = 0; i < 50; i += 1) {
    const chosen = chooseItems(['cup', 'chair', 'book'], 2);
    expect(new Set(chosen).size).toBe(2);
  }
  expect(chooseItems(['cup'], 3)).toEqual(['cup']);
  expect(chooseItems(['cup', 'chair'], 1, () => 0.99)).toEqual(['chair']);
});

test('an unsure or unknown thing is not seen', () => {
  expect(seenItems([{ name: 'cup', score: 0.4 }, { name: 'chair', score: 0.34 }, { name: 'dog', score: 0.99 }])).toEqual(['cup']);
});

test.each([
  ['step', { target: 30 }, { target: 0 }],
  ['walking', { seconds: 60 }, { seconds: 1.5 }],
  ['squat', { target: 5, camera: 'front' }, { target: 5, camera: 'side' }],
  ['aiItemHunt', { items: ['cup'], count: 1 }, { items: ['shoe'], count: 1 }],
])('%s: only possible settings are saved', (missionType, good, bad) => {
  expect(missionSchema.safeParse({ missionType, config: good }).success).toBe(true);
  expect(missionSchema.safeParse({ missionType, config: bad }).success).toBe(false);
});
