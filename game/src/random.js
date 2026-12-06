// A tiny seeded random generator (mulberry32) so the staged screenshot scenes are the
// same every run, while live play still gets a fresh pattern from a random seed. The game
// never calls Math.random for anything the player can see; every visible flicker, rain
// streak and flame wobble comes from this stream.

export function createRandom(seed) {
  let value = seed >>> 0;
  return function random() {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = value;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [0, count): for picking a line, a streak or a step. */
export function randomInt(random, count) {
  return Math.floor(random() * count);
}
