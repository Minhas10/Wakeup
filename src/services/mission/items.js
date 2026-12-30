/**
 * Things the item hunt can look for. The names come from ItemFinder.kt. Only things that the model in the app
 * finds well are here; see docs/MISSION_ENGINE.md for the measurement. The number is the lowest accepted score.
 */
export const ITEM_LIMITS = {
  bottle: 0.4, cup: 0.4, chair: 0.35, table: 0.4, sink: 0.3, book: 0.3, toothbrush: 0.3, backpack: 0.3,
  clock: 0.35, toilet: 0.3, refrigerator: 0.3, scissors: 0.3, umbrella: 0.3, bowl: 0.4,
};
export const ITEMS = Object.keys(ITEM_LIMITS);

/** Some of the chosen things in a random order, so the user cannot prepare the evening before. */
export function chooseItems(items, count, random = Math.random) {
  const left = [...items];
  return Array.from({ length: Math.min(count, left.length) }, () => left.splice(Math.floor(random() * left.length), 1)[0]);
}

/** Names of the known things that are surely in the photo. [found] is [{ name, score }]. */
export const seenItems = (found) => found.filter(({ name, score }) => score >= (ITEM_LIMITS[name] ?? 2)).map(({ name }) => name);
