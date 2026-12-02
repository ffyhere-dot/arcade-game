// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The two polarities. A shade is absorbed when it touches a ship of its own colour. */
export const CYAN = 0;
export const MAGENTA = 1;

export const SHIP = {
  radius: 20,
  speed: 620,
  /** Seconds between colour flips: flipping is a decision, not a flicker. */
  flipCooldown: 0.22,
  /** Seconds of flashing safety after a wrong-colour hit. */
  invulnerable: 1.6,
  /** How fast the ship eases toward the pointer when the mouse steers. */
  mouseEase: 14,
};

export const LIVES_START = 3;
export const LIVES_MAX = 5;

/** Shades drift down in waves; each wave is faster, denser and busier. */
export const SHADE = {
  radius: 17,
  speed: 150,
  speedPerWave: 26,
  speedJitter: 60,
  interval: 0.85,
  intervalScale: 0.9,
  minInterval: 0.3,
  /** Points for one absorb before the streak multiplier. */
  points: 10,
};

/** Seconds of play per wave; wave 1 is gentle, wave 5 and up is a storm. */
export const WAVE = { seconds: 20, max: 9 };

/** A streak of absorbs raises the multiplier by one, to this cap; a hit resets it to 1. */
export const STREAK_CAP = 8;

/** Gold prism shards: slow, rare, worth grabbing. A heart shard restores one life. */
export const SHARD = {
  radius: 14,
  speed: 70,
  interval: 9,
  intervalJitter: 4,
  points: 50,
};
export const HEART = {
  radius: 16,
  speed: 60,
  /** Seconds between heart shards. */
  interval: 34,
};

/** How many shades, shards and hearts can exist at once; the pool is allocated once. */
export const POOL_SIZE = 96;

/** A wave opens with a ring of shades around the centre, so every wave starts loud. */
export const RING = { count: 10, radius: 190, speed: 170 };

export const PALETTE = {
  backdrop: '#0b0714',
  skyTop: '#160b2e',
  skyBottom: '#0b0714',
  grid: '#241a3d',
  cyan: '#35e0ff',
  magenta: '#ff4fd8',
  gold: '#ffc93c',
  heart: '#ff5d7a',
  shipRing: '#ffffff',
  text: '#f4f1ff',
  muted: '#9a8fc0',
  panel: '#1a1230',
  panelEdge: '#4a3a7d',
  danger: '#ff3b4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'chroma-surge.best';
