export const STRICTNESS = ['low', 'normal', 'high'];

/** Lowest similarity (0 to 1) that counts as the same thing. Measured values: docs/MISSION_ENGINE.md */
export const LIMITS = { low: 0.45, normal: 0.5, high: 0.6 };

export const isSamePhoto = (similarity, strictness) => similarity >= LIMITS[strictness];
