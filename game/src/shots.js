// The screenshot scenes behind ?shot=start|play|end. Each one sets the world to a fixed,
// deterministic moment and returns the screen to draw over it, so the frame is what a real
// game looks like at that moment and the same seed always gives the same frame. The play
// scene is staged mid-puzzle: the key and the oil are already in the inventory, the lamp
// housing is still locked, and the pointer rests on the lamp so its label shows.

import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Fixed elapsed times, so rain, flame and beam sit in the same place every run. */
const START_ELAPSED = 2.0;
const PLAY_ELAPSED = 48.0;
const END_ELAPSED = 6.0;

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'play') {
    world.reset();
    state.hasKey = true;
    state.inventory = ['key', 'oil'];
    state.hasOil = true;
    state.selected = null;
    state.steps = 2;
    state.timeLeft = 132;
    state.elapsed = PLAY_ELAPSED;
    state.hover = 'lamp';
    state.dialogue = 'A full can of lamp oil. Heavy — good.';
    state.speaker = 'Mara';
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    world.reset();
    state.hasKey = true;
    state.inventory = ['key', 'oil'];
    state.hasOil = true;
    state.housingOpen = true;
    state.lampFilled = true;
    state.lampLit = true;
    state.phase = 'won';
    state.steps = 5;
    state.timeLeft = 96;
    state.score = 1000 + 5 * 96;
    state.elapsed = END_ELAPSED;
    state.hover = null;
    state.dialogue = 'The striker sparks — the lamp catches! A warm beam sweeps the storm.';
    state.speaker = 'Mara';
    return { screen: SCREEN_OVER, best: state.score };
  }
  world.reset();
  state.phase = 'title';
  state.elapsed = START_ELAPSED;
  return { screen: SCREEN_TITLE, best: 0 };
}
