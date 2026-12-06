// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is painted from canvas primitives — no image files, no network — so
// the game is a folder of plain files a browser opens offline. Ambient motion (rain, the
// flame, Mara's breathing, the beam) is a pure function of the world's elapsed time, so a
// staged screenshot is the same frame every run.

import {
  DIALOGUE, FIELD, FONT, GROUND_Y, HOTSPOTS, INVENTORY, PALETTE, SHIP, WINDOW,
  WIN_BASE, WIN_PER_SECOND,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 120, line: 32, bottom: 76 };
const FLASH_PERIOD = 9;
const FLASH_LENGTH = 0.12;

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.arcTo(x + width, y, x + width, y + radius, radius);
  context.lineTo(x + width, y + height - radius);
  context.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  context.lineTo(x + radius, y + height);
  context.arcTo(x, y + height, x, y + height - radius, radius);
  context.lineTo(x, y + radius);
  context.arcTo(x, y, x + radius, y, radius);
  context.closePath();
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const timeLabel = cachedLabel('Time ');
  const scoreLabel = cachedLabel('Score ');
  const stepsLabel = cachedLabel('Steps ');

  // Rain streaks, fixed for the life of the page from the seeded stream: each has a start
  // point, a length and a speed, so the fall is a pure function of elapsed time.
  const rain = [];
  for (let index = 0; index < 46; index += 1) {
    rain.push({
      x: WINDOW.x + random() * WINDOW.width,
      y: WINDOW.y + random() * WINDOW.height,
      length: 14 + random() * 18,
      speed: 240 + random() * 160,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Canvas-relative CSS pixels in, logical field pixels out. */
  function toLogical(cssX, cssY) {
    return {
      x: (cssX * view.ratio - view.x) / view.scale,
      y: (cssY * view.ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function wrap(value, maxWidth, size) {
    context.font = `${size}px ${FONT}`;
    const words = String(value).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line === '' ? word : `${line} ${word}`;
      if (context.measureText(trial).width <= maxWidth || line === '') line = trial;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line !== '') lines.push(line);
    return lines.slice(0, 2);
  }

  function mmss(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
  }

  function drawRoom(state) {
    // Wall: warm wood planks with a darker wainscot, then the floor.
    const wall = context.createLinearGradient(0, 0, 0, GROUND_Y);
    wall.addColorStop(0, PALETTE.wallTop);
    wall.addColorStop(1, PALETTE.wallBottom);
    context.fillStyle = wall;
    context.fillRect(0, 0, FIELD.width, GROUND_Y);
    context.strokeStyle = 'rgba(0,0,0,0.25)';
    context.lineWidth = 2;
    for (let x = 0; x <= FIELD.width; x += 86) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, GROUND_Y);
      context.stroke();
    }
    context.fillStyle = PALETTE.wainscot;
    context.fillRect(0, 470, FIELD.width, GROUND_Y - 470);
    context.fillStyle = 'rgba(201,162,39,0.35)';
    context.fillRect(0, 470, FIELD.width, 4);
    context.fillStyle = PALETTE.floor;
    context.fillRect(0, GROUND_Y, FIELD.width, FIELD.height - GROUND_Y);
    context.strokeStyle = PALETTE.floorLine;
    for (let y = GROUND_Y + 34; y < FIELD.height; y += 34) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    // Rug under the lamp and Mara.
    context.fillStyle = PALETTE.rug;
    context.beginPath();
    context.ellipse(640, 648, 330, 42, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.rugTrim;
    context.lineWidth = 5;
    context.beginPath();
    context.ellipse(640, 648, 300, 32, 0, 0, Math.PI * 2);
    context.stroke();
  }

  function drawWindow(state) {
    const flash = (state.elapsed % FLASH_PERIOD) < FLASH_LENGTH;
    const sky = context.createLinearGradient(0, WINDOW.y, 0, WINDOW.y + WINDOW.height);
    sky.addColorStop(0, flash ? '#5a7078' : PALETTE.windowSkyTop);
    sky.addColorStop(1, flash ? '#2e4a52' : PALETTE.windowSkyBottom);
    context.fillStyle = sky;
    context.fillRect(WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height);
    // Sea and its waves, through the lower panes.
    context.fillStyle = PALETTE.sea;
    context.fillRect(WINDOW.x, WINDOW.y + 128, WINDOW.width, WINDOW.height - 128);
    context.strokeStyle = PALETTE.seaLight;
    context.lineWidth = 3;
    for (let row = 0; row < 3; row += 1) {
      const waveY = WINDOW.y + 148 + row * 16;
      context.beginPath();
      for (let x = WINDOW.x; x <= WINDOW.x + WINDOW.width; x += 14) {
        const wave = Math.sin((x / 34) + row * 2 + state.elapsed * 1.4) * 4;
        if (x === WINDOW.x) context.moveTo(x, waveY + wave);
        else context.lineTo(x, waveY + wave);
      }
      context.stroke();
    }
    // The ship, hull and mast, riding the swell.
    const bob = Math.sin(state.elapsed * 1.1) * 3;
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(SHIP.x, SHIP.y + bob);
    context.lineTo(SHIP.x + SHIP.width, SHIP.y + bob);
    context.lineTo(SHIP.x + SHIP.width - 14, SHIP.y + 22 + bob);
    context.lineTo(SHIP.x + 14, SHIP.y + 22 + bob);
    context.closePath();
    context.fill();
    context.fillRect(SHIP.x + 66, SHIP.y - 34 + bob, 6, 40);
    context.fillRect(SHIP.x + 40, SHIP.y - 22 + bob, 58, 5);
    context.fillStyle = '#e5534b';
    context.beginPath();
    context.arc(SHIP.x + 74, SHIP.y - 36 + bob, 4, 0, Math.PI * 2);
    context.fill();
    // Rain, falling past the glass.
    context.strokeStyle = 'rgba(159,196,212,0.55)';
    context.lineWidth = 2;
    for (const drop of rain) {
      const fall = (drop.y + state.elapsed * drop.speed) % WINDOW.height;
      const y = WINDOW.y + fall;
      context.beginPath();
      context.moveTo(drop.x, y);
      context.lineTo(drop.x - 3, y + drop.length);
      context.stroke();
    }
    // Frame and mullions.
    context.strokeStyle = PALETTE.deskDark;
    context.lineWidth = 10;
    context.strokeRect(WINDOW.x, WINDOW.y, WINDOW.width, WINDOW.height);
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(WINDOW.x + WINDOW.width / 2, WINDOW.y);
    context.lineTo(WINDOW.x + WINDOW.width / 2, WINDOW.y + WINDOW.height);
    context.moveTo(WINDOW.x, WINDOW.y + WINDOW.height / 2);
    context.lineTo(WINDOW.x + WINDOW.width, WINDOW.y + WINDOW.height / 2);
    context.stroke();
    // A small brass plaque under the window.
    context.fillStyle = PALETTE.brassDark;
    roundedRect(context, WINDOW.x + 96, WINDOW.y + WINDOW.height + 8, 148, 26, 6);
    context.fill();
    text('THE SEA GATE', WINDOW.x + 170, WINDOW.y + WINDOW.height + 26, 15, PALETTE.brassLight, 'center');
  }

  function drawDesk(state) {
    // Workbench with a drawer, a rolled chart and the oil can while it is still there.
    context.fillStyle = PALETTE.deskWood;
    context.fillRect(64, 420, 264, 136);
    context.fillStyle = PALETTE.deskTop;
    context.fillRect(56, 392, 280, 32);
    context.strokeStyle = PALETTE.deskDark;
    context.lineWidth = 3;
    context.strokeRect(84, 448, 96, 44);
    context.beginPath();
    context.arc(132, 470, 5, 0, Math.PI * 2);
    context.fillStyle = PALETTE.brass;
    context.fill();
    // Rolled chart.
    context.fillStyle = PALETTE.parchment;
    context.beginPath();
    context.ellipse(268, 406, 34, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(234, 396, 68, 12);
    if (!state.hasOil) {
      // The oil can: brass body, spout, handle.
      context.fillStyle = PALETTE.brass;
      roundedRect(context, 196, 344, 52, 48, 8);
      context.fill();
      context.fillStyle = PALETTE.brassDark;
      context.beginPath();
      context.moveTo(244, 356);
      context.lineTo(272, 336);
      context.lineTo(276, 348);
      context.lineTo(248, 366);
      context.closePath();
      context.fill();
      context.strokeStyle = PALETTE.brassDark;
      context.lineWidth = 5;
      context.beginPath();
      context.arc(196, 368, 16, Math.PI * 0.5, Math.PI * 1.5);
      context.stroke();
      context.fillStyle = PALETTE.brassLight;
      context.fillRect(214, 338, 16, 8);
    }
    // A small unlit candle.
    context.fillStyle = PALETTE.parchment;
    context.fillRect(108, 372, 12, 20);
    context.fillStyle = PALETTE.brassDark;
    context.fillRect(104, 390, 20, 6);
  }

  function drawDoor(state) {
    // The lamp-room door, tall and iron-bound, with the key hook beside it.
    context.fillStyle = PALETTE.doorWood;
    roundedRect(context, 1000, 150, 160, GROUND_Y - 150, 14);
    context.fill();
    context.strokeStyle = PALETTE.doorTrim;
    context.lineWidth = 4;
    context.strokeRect(1016, 170, 128, GROUND_Y - 190);
    context.fillStyle = PALETTE.deskDark;
    context.fillRect(1000, 220, 160, 10);
    context.fillRect(1000, 430, 160, 10);
    context.fillStyle = PALETTE.brass;
    context.beginPath();
    context.arc(1140, 360, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.doorTrim;
    context.beginPath();
    context.arc(1140, 360, 5, 0, Math.PI * 2);
    context.fill();
    // The hook and, while it is still there, the brass key.
    context.strokeStyle = PALETTE.brassDark;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(995, 296, 12, Math.PI * 1.15, Math.PI * 1.85);
    context.stroke();
    if (!state.hasKey) drawKey(979, 306, 1);
  }

  /** A brass key, drawn at (x, y) and scaled by `scale`. */
  function drawKey(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.strokeStyle = PALETTE.brass;
    context.fillStyle = PALETTE.brass;
    context.lineWidth = 6;
    context.beginPath();
    context.arc(0, 0, 13, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(0, 13);
    context.lineTo(0, 62);
    context.stroke();
    context.fillRect(-2, 44, 20, 7);
    context.fillRect(-2, 56, 14, 7);
    context.fillStyle = PALETTE.brassLight;
    context.beginPath();
    context.arc(-4, -4, 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  /** A small oil can icon, drawn at (x, y) and scaled by `scale`. */
  function drawOilCan(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = PALETTE.brass;
    roundedRect(context, 0, 0, 52, 44, 8);
    context.fill();
    context.fillStyle = PALETTE.brassDark;
    context.beginPath();
    context.moveTo(48, 12);
    context.lineTo(72, -6);
    context.lineTo(76, 4);
    context.lineTo(52, 20);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.brassDark;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(0, 22, 14, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.fillStyle = PALETTE.brassLight;
    context.fillRect(18, -6, 16, 8);
    context.restore();
  }

  function drawMara(state) {
    const bob = Math.sin(state.elapsed * 1.2) * 2;
    const x = 448;
    const top = 300 + bob;
    // Soft shadow.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(x, GROUND_Y - 6, 52, 10, 0, 0, Math.PI * 2);
    context.fill();
    // Cloak: a long bell shape, deep teal with a brass clasp.
    context.fillStyle = PALETTE.maraCloak;
    context.beginPath();
    context.moveTo(x - 18, top + 52);
    context.quadraticCurveTo(x - 52, top + 150, x - 46, GROUND_Y);
    context.lineTo(x + 46, GROUND_Y);
    context.quadraticCurveTo(x + 52, top + 150, x + 18, top + 52);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.maraCloakDark;
    context.beginPath();
    context.moveTo(x - 18, top + 52);
    context.quadraticCurveTo(x - 52, top + 150, x - 46, GROUND_Y);
    context.lineTo(x - 20, GROUND_Y);
    context.quadraticCurveTo(x - 26, top + 150, x - 8, top + 56);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.brass;
    context.beginPath();
    context.arc(x, top + 58, 6, 0, Math.PI * 2);
    context.fill();
    // Head, hair bun, and a plain, kind face.
    context.fillStyle = PALETTE.maraSkin;
    context.beginPath();
    context.arc(x, top + 28, 24, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.maraHair;
    context.beginPath();
    context.arc(x, top + 14, 24, Math.PI, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x + 2, top - 6, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#241811';
    context.beginPath();
    context.arc(x - 9, top + 26, 2.6, 0, Math.PI * 2);
    context.arc(x + 9, top + 26, 2.6, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#8a5a3a';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, top + 36, 7, Math.PI * 0.15, Math.PI * 0.85);
    context.stroke();
    // One arm, holding a small hand lantern at her side.
    context.strokeStyle = PALETTE.maraCloakDark;
    context.lineWidth = 13;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 14, top + 74);
    context.lineTo(x + 44, top + 128);
    context.stroke();
    context.fillStyle = PALETTE.brassDark;
    roundedRect(context, x + 34, top + 128, 22, 30, 4);
    context.fill();
    context.fillStyle = state.lampLit ? PALETTE.glassLit : '#6b5a2e';
    context.fillRect(x + 39, top + 134, 12, 18);
  }

  function drawLamp(state) {
    const cx = 722;
    // Pedestal and brass base.
    context.fillStyle = PALETTE.deskDark;
    context.fillRect(cx - 58, 500, 116, GROUND_Y - 500);
    context.fillStyle = PALETTE.brassDark;
    context.fillRect(cx - 72, 488, 144, 16);
    context.fillStyle = PALETTE.brass;
    context.fillRect(cx - 46, 470, 92, 20);
    // Glass housing: a tall trapezoid with mullions. When it is open, the door stands ajar.
    const glassTop = 196;
    const glassBottom = 470;
    const topHalf = 52;
    const bottomHalf = 78;
    if (state.lampLit) {
      const glow = context.createRadialGradient(cx, 330, 20, cx, 330, 260);
      glow.addColorStop(0, 'rgba(255,207,94,0.55)');
      glow.addColorStop(1, 'rgba(255,207,94,0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(cx, 330, 260, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = state.lampLit ? PALETTE.glassLit : PALETTE.glass;
    context.globalAlpha = state.lampLit ? 0.95 : 0.55;
    context.beginPath();
    context.moveTo(cx - topHalf, glassTop);
    context.lineTo(cx + topHalf, glassTop);
    context.lineTo(cx + bottomHalf, glassBottom);
    context.lineTo(cx - bottomHalf, glassBottom);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
    // Wick and, once filled, the oil line.
    context.fillStyle = '#241811';
    context.fillRect(cx - 4, 430, 8, 26);
    if (state.lampFilled || state.lampLit) {
      context.fillStyle = '#8a6d1f';
      context.fillRect(cx - bottomHalf + 12, 440, (bottomHalf - 12) * 2, 18);
    }
    if (state.lampLit) {
      // Flame: layered teardrops that wobble with elapsed time, and the sweeping beam.
      const wobble = Math.sin(state.elapsed * 6.2) * 4;
      const flicker = 1 + Math.sin(state.elapsed * 11) * 0.08;
      context.fillStyle = '#ff9d2e';
      context.beginPath();
      context.ellipse(cx + wobble, 404, 20 * flicker, 34 * flicker, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffe9a8';
      context.beginPath();
      context.ellipse(cx + wobble, 412, 11 * flicker, 20 * flicker, 0, 0, Math.PI * 2);
      context.fill();
      const angle = -0.5 + (state.elapsed * 0.35) % (Math.PI * 2);
      const beam = context.createLinearGradient(cx, 330, cx + Math.cos(angle) * 560, 330 + Math.sin(angle) * 560);
      beam.addColorStop(0, 'rgba(255,233,168,0.5)');
      beam.addColorStop(1, 'rgba(255,233,168,0)');
      context.fillStyle = beam;
      context.beginPath();
      context.moveTo(cx, 330);
      context.lineTo(cx + Math.cos(angle - 0.09) * 560, 330 + Math.sin(angle - 0.09) * 560);
      context.lineTo(cx + Math.cos(angle + 0.09) * 560, 330 + Math.sin(angle + 0.09) * 560);
      context.closePath();
      context.fill();
    }
    // Brass frame: mullions, cap and the padlock while the housing is shut.
    context.strokeStyle = PALETTE.brassDark;
    context.lineWidth = 6;
    context.beginPath();
    context.moveTo(cx - topHalf, glassTop);
    context.lineTo(cx - bottomHalf, glassBottom);
    context.moveTo(cx + topHalf, glassTop);
    context.lineTo(cx + bottomHalf, glassBottom);
    context.moveTo(cx, glassTop);
    context.lineTo(cx, glassBottom);
    context.stroke();
    context.fillStyle = PALETTE.brass;
    context.beginPath();
    context.moveTo(cx - topHalf - 8, glassTop);
    context.lineTo(cx + topHalf + 8, glassTop);
    context.lineTo(cx + topHalf - 2, glassTop - 22);
    context.lineTo(cx - topHalf + 2, glassTop - 22);
    context.closePath();
    context.fill();
    context.beginPath();
    context.arc(cx, glassTop - 30, 7, 0, Math.PI * 2);
    context.fill();
    if (!state.housingOpen && !state.lampLit) {
      context.fillStyle = PALETTE.brassDark;
      roundedRect(context, cx - 12, 350, 24, 22, 4);
      context.fill();
      context.strokeStyle = PALETTE.brass;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(cx, 350, 9, Math.PI, Math.PI * 2);
      context.stroke();
    }
  }

  function drawHotspotHints(state) {
    // Unfinished hotspots shimmer so they read as usable; the hovered one gets a gold
    // outline and a label pill.
    const done = {
      key: state.hasKey,
      desk: state.hasOil,
      lamp: state.lampLit,
      mara: false,
    };
    for (const spot of Object.values(HOTSPOTS)) {
      if (done[spot.id]) continue;
      const pulse = 0.5 + Math.sin(state.elapsed * 2.4 + spot.x) * 0.3;
      context.fillStyle = `rgba(242,201,76,${(0.35 + pulse * 0.4).toFixed(3)})`;
      context.beginPath();
      context.arc(spot.x + spot.width / 2, spot.y - 16, 6 + pulse * 3, 0, Math.PI * 2);
      context.fill();
    }
    const hovered = state.hover ? HOTSPOTS[state.hover] : null;
    if (hovered) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      roundedRect(context, hovered.x - 6, hovered.y - 6, hovered.width + 12, hovered.height + 12, 12);
      context.stroke();
      context.font = `600 20px ${FONT}`;
      const labelWidth = context.measureText(hovered.label).width + 28;
      const labelX = Math.min(
        Math.max(hovered.x + hovered.width / 2 - labelWidth / 2, 12),
        FIELD.width - labelWidth - 12,
      );
      const labelY = Math.max(hovered.y - 44, 56);
      context.fillStyle = 'rgba(20,16,12,0.88)';
      roundedRect(context, labelX, labelY, labelWidth, 32, 16);
      context.fill();
      context.fillStyle = PALETTE.gold;
      context.textAlign = 'center';
      context.fillText(hovered.label, labelX + labelWidth / 2, labelY + 22);
    }
  }

  function drawHud(state, best) {
    context.textBaseline = 'top';
    const danger = state.phase === 'play' && state.timeLeft <= 30;
    text(timeLabel(mmss(state.timeLeft)), 24, 16, 26, danger ? PALETTE.danger : PALETTE.text, 'left', '600');
    text('The Lighthouse Keeper’s Key', FIELD.width / 2, 16, 24, PALETTE.muted, 'center');
    text(scoreLabel(state.score), FIELD.width - 24, 16, 26, PALETTE.text, 'right', '600');
  }

  function drawDialogue(state) {
    context.fillStyle = PALETTE.parchment;
    roundedRect(context, DIALOGUE.x, DIALOGUE.y, DIALOGUE.width, DIALOGUE.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundedRect(context, DIALOGUE.x, DIALOGUE.y, DIALOGUE.width, DIALOGUE.height, 10);
    context.stroke();
    const lines = wrap(`${state.speaker}: ${state.dialogue}`, DIALOGUE.width - 120, 21);
    context.textBaseline = 'alphabetic';
    text(lines[0] || '', DIALOGUE.x + 22, DIALOGUE.y + 31, 21, PALETTE.parchmentInk, 'left', '600');
    if (lines[1]) text(lines[1], DIALOGUE.x + 22, DIALOGUE.y + 31, 21, PALETTE.parchmentInk, 'left');
    // A small "steps" note at the dialogue bar's right end.
    text(stepsLabel(state.steps), DIALOGUE.x + DIALOGUE.width - 18, DIALOGUE.y + 31, 18, PALETTE.muted, 'right');
  }

  function drawInventory(state) {
    context.fillStyle = PALETTE.panel;
    roundedRect(context, INVENTORY.x, INVENTORY.y, INVENTORY.width, INVENTORY.height, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundedRect(context, INVENTORY.x, INVENTORY.y, INVENTORY.width, INVENTORY.height, 12);
    context.stroke();
    text('INVENTORY', INVENTORY.x + 18, INVENTORY.y + 16, 16, PALETTE.muted, 'left', '600');
    const startX = INVENTORY.x + 150;
    for (let index = 0; index < INVENTORY.slots; index += 1) {
      const slotX = startX + index * (INVENTORY.slot + INVENTORY.gap);
      const slotY = INVENTORY.y + 8;
      const item = state.inventory[index];
      const selected = item !== undefined && state.selected === item;
      context.fillStyle = selected ? '#3a2a1e' : '#1a120c';
      roundedRect(context, slotX, slotY, INVENTORY.slot, 74, 10);
      context.fill();
      context.strokeStyle = selected ? PALETTE.gold : 'rgba(201,162,39,0.45)';
      context.lineWidth = selected ? 3 : 2;
      roundedRect(context, slotX, slotY, INVENTORY.slot, 74, 10);
      context.stroke();
      if (item === 'key') {
        drawKey(slotX + 24, slotY + 12, 0.55);
        text('Brass Key', slotX + INVENTORY.slot / 2, slotY + 66, 14, PALETTE.text, 'center');
      } else if (item === 'oil') {
        drawOilCan(slotX + 6, slotY + 14, 0.62);
        text('Oil Can', slotX + INVENTORY.slot / 2, slotY + 66, 14, PALETTE.text, 'center');
      }
    }
    const hint = state.phase === 'play'
      ? 'Click a hotspot — or pick an item, then click where it belongs.'
      : 'A point-and-click tale: key, oil, then light.';
    text(hint, INVENTORY.x + INVENTORY.width - 18, INVENTORY.y + 52, 16, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt, best, dim) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = `rgba(20,16,12,${dim === undefined ? 0.82 : dim})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundedRect(context, x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundedRect(context, x, y, PANEL.width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', '700');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center', '600');
    if (best > 0) text(`Best ${best}`, FIELD.width / 2, y + height - 12, 17, PALETTE.muted, 'center');
  }

  /** Paint one frame: the room, then the HUD, dialogue and inventory, then a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawRoom(state);
    drawWindow(state);
    drawDesk(state);
    drawDoor(state);
    drawLamp(state);
    drawMara(state);
    drawHotspotHints(state);
    drawHud(state, best);
    drawDialogue(state);
    drawInventory(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('The Lighthouse Keeper’s Key', [
        'A storm is coming in off the sea, and a ship is making for the rocks.',
        'The great lamp is dark. Find the key, fetch the oil, and light it.',
        'Click the things that shimmer. Watch the clock.',
      ], 'Click or press Space to begin', best);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The storm will wait for you.'], 'Press P to carry on', best);
    } else if (screen === SCREEN_OVER) {
      if (state.phase === 'won') {
        drawPanel('The Light Is Lit!', [
          `Score ${state.score} — ${WIN_BASE} for the lamp, ${WIN_PER_SECOND} for each second to spare.`,
          'The beam sweeps the storm, and the ship turns away from the rocks.',
          'The light is lit. The night is yours.',
        ], 'Click or press Space to play again', best, 0.5);
      } else {
        drawPanel('Too Late…', [
          'The clock ran out, and the ship struck the rocks in the dark.',
          `Score ${state.score}. The key, the oil and the lamp are still waiting.`,
        ], 'Click or press Space to try again', best, 0.5);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
