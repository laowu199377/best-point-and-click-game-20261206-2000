// The game's rules and state, with no drawing and no browser in it: the lamp puzzle, the
// inventory, the dialogue, the storm timer and the score. click() takes a hotspot id (or an
// inventory slot) and returns what happened as a short event string, so the caller can
// announce it without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, and the same seed always plays the same way.

import { HOTSPOTS, INVENTORY, TIME_LIMIT, WIN_BASE, WIN_PER_SECOND } from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_WON = 'won';
export const PHASE_LOST = 'lost';

export const EVENT_NONE = 'none';
export const EVENT_PICKUP = 'pickup';
export const EVENT_USE = 'use';
export const EVENT_LOOK = 'look';
export const EVENT_WIN = 'win';
export const EVENT_LOSE = 'lose';
export const EVENT_SELECT = 'select';

const MARA_LINES = [
  "Steady now. Key, oil, then light.",
  'That ship will not wait for the storm to pass.',
  'My father kept this lamp for forty years. It will not fail tonight.',
  'The lamp housing, the oil, the striker. In that order.',
];

const LOOK_LINES = {
  key: 'A brass key on its hook, by the lamp-room door.',
  desk: 'The workbench: charts, a drawer, and a can of lamp oil.',
  lamp: 'The great lamp. Dark glass, cold brass — it has not burned tonight.',
  mara: 'Mara, keeper of this light, waiting on the storm.',
};

export function createWorld() {
  const state = {
    phase: PHASE_TITLE,
    elapsed: 0,
    timeLeft: TIME_LIMIT,
    steps: 0,
    score: 0,
    hasKey: false,
    hasOil: false,
    housingOpen: false,
    lampFilled: false,
    lampLit: false,
    inventory: [],
    selected: null,
    dialogue: 'The storm is coming in fast. Light the lamp before the ship reaches the rocks.',
    speaker: 'Mara',
    maraLine: 0,
    hover: null,
    rainSeed: 0,
  };

  function reset() {
    state.phase = PHASE_PLAY;
    state.elapsed = 0;
    state.timeLeft = TIME_LIMIT;
    state.steps = 0;
    state.score = 0;
    state.hasKey = false;
    state.hasOil = false;
    state.housingOpen = false;
    state.lampFilled = false;
    state.lampLit = false;
    state.inventory = [];
    state.selected = null;
    state.dialogue = 'The storm is coming in fast. Light the lamp before the ship reaches the rocks.';
    state.speaker = 'Mara';
    state.maraLine = 0;
    state.hover = null;
  }

  function say(speaker, line) {
    state.speaker = speaker;
    state.dialogue = line;
  }

  function pickup(item, line) {
    state.inventory.push(item);
    state.steps += 1;
    say('Mara', line);
    return EVENT_PICKUP;
  }

  /** The lamp's next step: unlock with the key, fill with the oil, then strike it alight. */
  function workLamp() {
    if (!state.housingOpen) {
      if (!state.hasKey) {
        say('Mara', 'Locked tight. The lamp housing needs its brass key.');
        return EVENT_LOOK;
      }
      state.housingOpen = true;
      state.steps += 1;
      say('Mara', 'The key turns — the housing swings open, glass and brass.');
      return EVENT_USE;
    }
    if (!state.lampFilled) {
      if (!state.hasOil) {
        say('Mara', 'The reservoir is dry as bone. It needs oil.');
        return EVENT_LOOK;
      }
      state.lampFilled = true;
      state.steps += 1;
      say('Mara', 'Oil glugs into the reservoir. Now it needs a spark.');
      return EVENT_USE;
    }
    state.lampLit = true;
    state.phase = PHASE_WON;
    state.score = WIN_BASE + WIN_PER_SECOND * Math.ceil(state.timeLeft);
    state.steps += 1;
    say('Mara', 'The striker sparks — the lamp catches! A warm beam sweeps the storm.');
    return EVENT_WIN;
  }

  function clickHotspot(id) {
    if (state.phase !== PHASE_PLAY) return EVENT_NONE;
    if (id === 'mara') {
      const line = MARA_LINES[state.maraLine % MARA_LINES.length];
      state.maraLine += 1;
      state.steps += 1;
      say('Mara', line);
      return EVENT_LOOK;
    }
    if (id === 'key') {
      if (state.hasKey) {
        say('Mara', 'The hook is empty now. The key is safe in my pocket.');
        return EVENT_LOOK;
      }
      state.hasKey = true;
      return pickup('key', 'The brass key — it opens the lamp housing.');
    }
    if (id === 'desk') {
      if (state.hasOil) {
        say('Mara', 'The drawer holds only dust and old charts now.');
        return EVENT_LOOK;
      }
      state.hasOil = true;
      return pickup('oil', 'A full can of lamp oil. Heavy — good.');
    }
    if (id === 'lamp') return workLamp();
    return EVENT_NONE;
  }

  /** An inventory slot was clicked: select it, or use it on the lamp when it is the lamp's turn. */
  function clickSlot(index) {
    if (state.phase !== PHASE_PLAY) return EVENT_NONE;
    const item = state.inventory[index];
    if (item === undefined) return EVENT_NONE;
    if (state.selected === item) {
      state.selected = null;
      return EVENT_SELECT;
    }
    state.selected = item;
    say('Mara', item === 'key' ? 'The brass key. It fits the lamp housing.' : 'Lamp oil. For the reservoir.');
    return EVENT_SELECT;
  }

  /** Which hotspot, if any, a logical point is over. */
  function hotspotAt(x, y) {
    for (const spot of Object.values(HOTSPOTS)) {
      if (x >= spot.x && x < spot.x + spot.width && y >= spot.y && y < spot.y + spot.height) return spot.id;
    }
    return null;
  }

  /** Which inventory slot, if any, a logical point is over. */
  function slotAt(x, y) {
    if (y < INVENTORY.y || y >= INVENTORY.y + INVENTORY.height) return null;
    const startX = INVENTORY.x + 16;
    for (let index = 0; index < INVENTORY.slots; index += 1) {
      const slotX = startX + index * (INVENTORY.slot + INVENTORY.gap);
      if (x >= slotX && x < slotX + INVENTORY.slot) return index;
    }
    return null;
  }

  function step(dt) {
    if (state.phase !== PHASE_PLAY) return EVENT_NONE;
    state.elapsed += dt;
    state.timeLeft = Math.max(0, TIME_LIMIT - state.elapsed);
    if (state.timeLeft <= 0 && !state.lampLit) {
      state.phase = PHASE_LOST;
      state.score = state.steps * 10;
      say('Mara', 'Too late — the ship struck the rocks in the dark.');
      return EVENT_LOSE;
    }
    return EVENT_NONE;
  }

  return { state, reset, clickHotspot, clickSlot, hotspotAt, slotAt, step };
}
