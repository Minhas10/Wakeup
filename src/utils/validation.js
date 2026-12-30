import { z } from 'zod';
import { MAX_MISSIONS, missionSchema } from '../services/mission/missionConfig.js';

export const LABEL_MAX = 60;

const whole = (min, max) => z.number().int().min(min).max(max);

/** Same limits as the Kotlin check in plugins/AlarmJson.kt, which has the final say. */
export const alarmSchema = z.object({
  hour: whole(0, 23),
  minute: whole(0, 59),
  label: z.string().trim().max(LABEL_MAX),
  repeatMask: whole(0, 127),
  soundRef: z.string().regex(/^(default|builtin|media:\d{1,18})$/),
  volume: whole(10, 100),
  fadeDuration: whole(0, 600),
  vibration: z.boolean(),
  snoozeMinutes: whole(1, 60),
  snoozeLimit: whole(0, 20),
  voiceLabel: z.boolean(),
  autoDismissMinutes: whole(1, 120),
  wakeCheckMinutes: whole(0, 60),
  /** Left out: the saved missions stay as they are. */
  missions: z.array(missionSchema).max(MAX_MISSIONS).optional(),
});

/** The form holds the time as text, because that is what a time field gives. */
export const alarmFormSchema = alarmSchema.omit({ hour: true, minute: true }).extend({
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});
