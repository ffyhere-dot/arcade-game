// The screenshot scenes behind ?shot=start|play|surge|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot (chase
// the nearest shade of the ship's colour, flip when the nearest shade is the other colour and
// closing in), so the frame is what a short game really looks like and the same seed always
// gives the same frame. The end scene's pilot never flips, so it is caught out once the
// shades speed up, as a hurried player is.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_SHADE, KIND_SHARD, KIND_HEART } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 26;
const SURGE_SECONDS = 55;
const END_LIMIT_SECONDS = 600;
/** How close, in pixels, a wrong-colour shade must be before the pilot flips to meet it. */
const FLIP_RANGE = 380;

/** The nearest active entity of the given kinds, closest to the ship first. */
function nearest(state, kinds) {
  let found = null;
  let foundDistance = Infinity;
  for (let index = 0; index < state.entities.length; index += 1) {
    const entity = state.entities[index];
    if (!entity.active || !kinds.has(entity.kind)) continue;
    const dx = entity.x - state.ship.x;
    const dy = entity.y - state.ship.y;
    const distance = dx * dx + dy * dy;
    if (distance < foundDistance) {
      foundDistance = distance;
      found = entity;
    }
  }
  return found;
}

/** Steer toward `target`'s x, and flip when the nearest shade is the wrong colour. */
function autopilot(state, reckless) {
  const ship = state.ship;
  const shade = nearest(state, new Set([KIND_SHADE]));
  let flip = false;
  let target = null;
  if (shade !== null) {
    if (!reckless && shade.colour !== ship.colour && ship.y - shade.y < FLIP_RANGE) flip = true;
    const colour = flip ? shade.colour : ship.colour;
    let best = null;
    let bestDistance = Infinity;
    for (let index = 0; index < state.entities.length; index += 1) {
      const entity = state.entities[index];
      if (!entity.active || entity.kind !== KIND_SHADE || entity.colour !== colour) continue;
      const dx = entity.x - ship.x;
      const dy = entity.y - ship.y;
      const distance = dx * dx + dy * dy;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = entity;
      }
    }
    target = best ?? shade;
  }
  if (target === null) target = nearest(state, new Set([KIND_SHARD, KIND_HEART]));
  const targetX = target === null ? FIELD.width / 2 : target.x;
  const centre = ship.x;
  const direction = targetX > centre + 8 ? 1 : targetX < centre - 8 ? -1 : 0;
  return { direction, flip };
}

/**
 * Set `world` to the named scene (start, play, surge or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'surge' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { x: 0, y: 0 }, null, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const reckless = name === 'end';
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'surge' ? SURGE_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const move = autopilot(world.state, reckless);
    const keys = { x: move.direction, y: 0 };
    if (world.step(STEP, keys, null, move.flip, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
