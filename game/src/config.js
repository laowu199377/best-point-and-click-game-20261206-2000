// Every tuning number, colour and layout rect in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The scene is one room: a lighthouse keeper's cottage at dusk, with the
// great lamp at its heart. The player has 180 seconds of storm to light it.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of storm before the ship reaches the rocks. */
export const TIME_LIMIT = 180;

/** Points for lighting the lamp, plus 5 per second left on the clock. */
export const WIN_BASE = 1000;
export const WIN_PER_SECOND = 5;

/** The room's floor line: everything standing ends here; below it sit the dialogue bar and inventory. */
export const GROUND_Y = 556;

/** Dialogue bar and inventory strip geometry (logical pixels). */
export const DIALOGUE = { x: 40, y: 564, width: 1200, height: 50 };
export const INVENTORY = { x: 40, y: 622, width: 1200, height: 90, slots: 3, slot: 84, gap: 14 };

/** The three puzzle hotspots, and Mara herself (click her for a line). Each rect is in logical pixels. */
export const HOTSPOTS = {
  key: { id: 'key', label: 'Brass Key', x: 962, y: 268, width: 66, height: 96 },
  desk: { id: 'desk', label: 'Workbench', x: 64, y: 392, width: 264, height: 164 },
  lamp: { id: 'lamp', label: 'The Great Lamp', x: 624, y: 176, width: 196, height: 380 },
  mara: { id: 'mara', label: 'Mara', x: 396, y: 296, width: 104, height: 260 },
};

/** Where the window sits, and the ship that must be warned. */
export const WINDOW = { x: 300, y: 66, width: 260, height: 190 };
export const SHIP = { x: 360, y: 196, width: 120, height: 34 };

export const PALETTE = {
  backdrop: '#14100c',
  wallTop: '#4a3423',
  wallBottom: '#2e2013',
  wainscot: '#241811',
  floor: '#4a3421',
  floorLine: '#332412',
  rug: '#7a2e2e',
  rugTrim: '#c9a227',
  windowSkyTop: '#24383f',
  windowSkyBottom: '#0f1c22',
  sea: '#16303a',
  seaLight: '#2e5a66',
  rain: '#9fc4d4',
  ship: '#0a1216',
  deskWood: '#5a3d24',
  deskTop: '#6b4a2c',
  deskDark: '#3a2716',
  doorWood: '#4a2f1c',
  doorTrim: '#2e1e10',
  brass: '#c9a227',
  brassDark: '#8a6d1f',
  brassLight: '#f2d06b',
  glass: '#e8d9a0',
  glassLit: '#ffe9a8',
  lampGlow: '#ffcf5e',
  maraCloak: '#2e6f6a',
  maraCloakDark: '#1e4a46',
  maraSkin: '#e8b98a',
  maraHair: '#3a2a1a',
  maraLantern: '#f2c94c',
  panel: '#241811',
  panelEdge: '#c9a227',
  parchment: '#efe3c0',
  parchmentInk: '#3a2a1e',
  text: '#f2e8d5',
  muted: '#b8a98a',
  gold: '#f2c94c',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lighthouse-keepers-key.best';
