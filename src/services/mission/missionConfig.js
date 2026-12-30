import { z } from 'zod';
import { LANGUAGES } from '../../utils/constants.js';
import { ITEMS } from './items.js';
import { DIFFICULTIES, OPERATIONS } from './math.js';
import { MEMORY_KINDS } from './memory.js';
import { STRICTNESS } from './photo.js';
import { SENTENCE_LENGTHS } from './typing.js';

export const MAX_MISSIONS = 20;
export const SHAKE_STRENGTHS = ['easy', 'normal', 'hard'];
export const HINT_MAX = 60;
export const CAMERA_SIDES = ['front', 'back'];
export const MOST_ITEMS = 3;

const whole = (min, max) => z.number().int().min(min).max(max);

/** Settings of every mission type. A mission outside these limits is never saved. */
export const configSchemas = {
  math: z.object({
    difficulty: z.enum(DIFFICULTIES),
    operations: z.array(z.enum(OPERATIONS)).min(1),
    questions: whole(1, 20),
    retries: whole(0, 10),
  }),
  memory: z.object({ kind: z.enum(MEMORY_KINDS), length: whole(3, 10), rounds: whole(1, 5) }),
  typing: z.object({
    language: z.enum(LANGUAGES),
    length: z.enum(SENTENCE_LENGTHS),
    sentences: whole(1, 5),
    caseSensitive: z.boolean(),
  }),
  photo: z.object({ photoId: whole(1, Number.MAX_SAFE_INTEGER), strictness: z.enum(STRICTNESS) }),
  // A QR code holds at most 4296 characters.
  barcode: z.object({ value: z.string().min(1).max(4296), hint: z.string().trim().max(HINT_MAX) }),
  shake: z.object({ target: whole(5, 300), strength: z.enum(SHAKE_STRENGTHS) }),
  step: z.object({ target: whole(5, 2000) }),
  walking: z.object({ seconds: whole(10, 1800) }),
  squat: z.object({ target: whole(1, 100), camera: z.enum(CAMERA_SIDES) }),
  aiItemHunt: z.object({ items: z.array(z.enum(ITEMS)).min(1), count: whole(1, MOST_ITEMS) }),
};

export const MISSION_TYPES = Object.keys(configSchemas);

/** Other fields from the database, such as the id, are dropped here. */
export const missionSchema = z.discriminatedUnion(
  'missionType',
  MISSION_TYPES.map((type) => z.object({ missionType: z.literal(type), config: configSchemas[type] })),
);

/** The mission that is used if another one cannot be done, for example without a camera. */
export const FALLBACK = Object.freeze({
  missionType: 'math',
  config: { difficulty: 'medium', operations: OPERATIONS, questions: 3, retries: 0 },
});
