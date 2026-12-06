// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over, and the
// win and loss are decided by the world, not by the loop.
//
// ?seed=N fixes the rain pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_LOSE, EVENT_WIN, PHASE_LOST, PHASE_PLAY, PHASE_WON, createWorld,
} from './world.js';
import { KEY_CONFIRM, KEY_PAUSE, createInput } from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas, createRandom(seed));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each line.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Light the lamp before the time runs out.');
  }

  function finishGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(world.state.phase === PHASE_WON
      ? `The light is lit. Score ${world.state.score}. Best ${best}.`
      : `Too late. Score ${world.state.score}. Best ${best}.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const slot = world.slotAt(click.x, click.y);
      if (slot !== null) {
        world.clickSlot(slot);
        continue;
      }
      const hotspot = world.hotspotAt(click.x, click.y);
      if (hotspot !== null) {
        const event = world.clickHotspot(hotspot);
        if (event === EVENT_WIN || event === EVENT_LOSE) finishGame();
        else announce(world.state.dialogue);
      }
    }
  }

  function handleKeys() {
    for (const key of input.takeKeys()) {
      if (key === KEY_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
      else if (key === KEY_PAUSE && screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (key === KEY_PAUSE && screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    handleClicks();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const event = world.step(STEP);
        accumulator -= STEP;
        if (event === EVENT_LOSE) {
          finishGame();
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    // Hover follows the pointer; it is read live, never queued.
    world.state.hover = input.mouse.inside && screen === SCREEN_PLAY
      ? world.hotspotAt(input.mouse.x, input.mouse.y)
      : null;
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the storm run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('The Lighthouse Keeper’s Key. Click or press Space to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
