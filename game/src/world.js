// The game's rules and state, with no drawing and no browser in it: the ship, its two
// colours, the pool of shades, shards and hearts, wave patterns, collisions, score, streak
// multiplier and lives. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react (and play sounds) without the world knowing about screens or audio.
// Nothing here allocates after createWorld returns.

import { CYAN, FIELD, HEART, LIVES_MAX, LIVES_START, MAGENTA, POOL_SIZE, RING, SHARD, SHADE, SHIP, STREAK_CAP, WAVE } from './config.js';

export const KIND_SHADE = 0;
export const KIND_SHARD = 1;
export const KIND_HEART = 2;

export const EVENT_ABSORB = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_SHARD = 8;
export const EVENT_HEART = 16;
export const EVENT_WAVE = 32;
export const EVENT_FLIP = 64;

function distanceSquared(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const ship = { x: FIELD.width / 2, y: FIELD.height - 120, radius: SHIP.radius, colour: CYAN, flipCooldown: 0, invulnerable: 0 };
  const entities = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    entities.push({ active: false, kind: KIND_SHADE, colour: CYAN, x: 0, y: 0, radius: 0, vx: 0, vy: 0 });
  }
  const state = {
    ship,
    entities,
    score: 0,
    lives: LIVES_START,
    wave: 1,
    streak: 0,
    elapsed: 0,
    shadeTimer: 0,
    shardTimer: 0,
    heartTimer: 0,
    /** Seconds left of the red flash after a wrong-colour hit. */
    flash: 0,
    /** The banner line and the elapsed time it stays up until. */
    banner: '',
    bannerUntil: 0,
  };

  function reset() {
    ship.x = FIELD.width / 2;
    ship.y = FIELD.height - 120;
    ship.colour = CYAN;
    ship.flipCooldown = 0;
    ship.invulnerable = 0;
    for (const entity of entities) entity.active = false;
    state.score = 0;
    state.lives = LIVES_START;
    state.wave = 1;
    state.streak = 0;
    state.elapsed = 0;
    state.shadeTimer = SHADE.interval;
    state.shardTimer = SHARD.interval;
    state.heartTimer = HEART.interval;
    state.flash = 0;
    state.banner = 'WAVE 1';
    state.bannerUntil = 2.5;
  }

  /** The score multiplier from the current absorb streak: x1 fresh, up to the cap. */
  function multiplier() {
    return 1 + Math.min(state.streak, STREAK_CAP - 1);
  }

  function freeEntity() {
    for (let index = 0; index < entities.length; index += 1) if (!entities[index].active) return entities[index];
    return null;
  }

  function spawnShade(x, y, colour, speed, vx = 0) {
    const entity = freeEntity();
    if (entity === null) return;
    entity.active = true;
    entity.kind = KIND_SHADE;
    entity.colour = colour;
    entity.x = x;
    entity.y = y;
    entity.radius = SHADE.radius;
    entity.vx = vx;
    entity.vy = speed;
  }

  function shadeSpeed() {
    return SHADE.speed + SHADE.speedPerWave * (state.wave - 1) + random() * SHADE.speedJitter;
  }

  function spawnSingle() {
    spawnShade(
      SHADE.radius + random() * (FIELD.width - SHADE.radius * 2),
      -SHADE.radius * 2,
      random() < 0.5 ? CYAN : MAGENTA,
      shadeSpeed(),
    );
  }

  /** A row of same-colour shades: one flip clears the whole row. */
  function spawnLine() {
    const colour = random() < 0.5 ? CYAN : MAGENTA;
    const count = 3 + Math.floor(random() * 3);
    const startX = SHADE.radius + random() * (FIELD.width - SHADE.radius * 2 - (count - 1) * 56);
    const speed = shadeSpeed();
    for (let index = 0; index < count; index += 1) {
      spawnShade(startX + index * 56, -SHADE.radius * 2, colour, speed);
    }
  }

  /** A ring bursting out from the centre: the wave's opening flourish. */
  function spawnRing() {
    const centreX = FIELD.width / 2;
    const centreY = FIELD.height * 0.28;
    for (let index = 0; index < RING.count; index += 1) {
      const angle = (index / RING.count) * Math.PI * 2;
      const colour = index % 2 === 0 ? CYAN : MAGENTA;
      spawnShade(
        centreX + Math.cos(angle) * RING.radius,
        centreY + Math.sin(angle) * RING.radius * 0.6,
        colour,
        RING.speed * 0.4,
        Math.cos(angle) * RING.speed,
      );
    }
  }

  /** A vertical stream of same-colour shades, one after another. */
  function spawnStream() {
    const colour = random() < 0.5 ? CYAN : MAGENTA;
    const x = SHADE.radius + random() * (FIELD.width - SHADE.radius * 2);
    const speed = shadeSpeed();
    for (let index = 0; index < 3; index += 1) {
      spawnShade(x, -SHADE.radius * 2 - index * 52, colour, speed);
    }
  }

  function spawnShard() {
    const entity = freeEntity();
    if (entity === null) return;
    entity.active = true;
    entity.kind = KIND_SHARD;
    entity.colour = CYAN;
    entity.x = SHARD.radius + random() * (FIELD.width - SHARD.radius * 2);
    entity.y = -SHARD.radius * 2;
    entity.radius = SHARD.radius;
    entity.vx = 0;
    entity.vy = SHARD.speed;
  }

  function spawnHeart() {
    const entity = freeEntity();
    if (entity === null) return;
    entity.active = true;
    entity.kind = KIND_HEART;
    entity.colour = CYAN;
    entity.x = HEART.radius + random() * (FIELD.width - HEART.radius * 2);
    entity.y = -HEART.radius * 2;
    entity.radius = HEART.radius;
    entity.vx = 0;
    entity.vy = HEART.speed;
  }

  function shadeInterval() {
    return Math.max(SHADE.minInterval, SHADE.interval * SHADE.intervalScale ** (state.wave - 1));
  }

  /**
   * One fixed step. `keys` is {x, y} of -1/0/1, `pointer` is the mouse in field coordinates or
   * null, `flip` asks for a colour flip. With `harmless` set (the title screen's backdrop)
   * things drift but nothing touches the ship and nothing scores.
   */
  function step(dt, keys, pointer, flip, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    if (wave !== state.wave) {
      state.wave = wave;
      state.banner = `WAVE ${wave}`;
      state.bannerUntil = state.elapsed + 2;
      spawnRing();
      events |= EVENT_WAVE;
    }

    if (flip && ship.flipCooldown <= 0) {
      ship.colour = ship.colour === CYAN ? MAGENTA : CYAN;
      ship.flipCooldown = SHIP.flipCooldown;
      events |= EVENT_FLIP;
    }
    if (ship.flipCooldown > 0) ship.flipCooldown = Math.max(0, ship.flipCooldown - dt);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);

    // Keys drive at full speed; the mouse eases the ship toward the pointer instead.
    if (keys.x !== 0 || keys.y !== 0) {
      ship.x = Math.min(FIELD.width - ship.radius, Math.max(ship.radius, ship.x + keys.x * SHIP.speed * dt));
      ship.y = Math.min(FIELD.height - ship.radius, Math.max(ship.radius, ship.y + keys.y * SHIP.speed * dt));
    } else if (pointer !== null) {
      const ease = Math.min(1, SHIP.mouseEase * dt);
      ship.x += (Math.min(FIELD.width - ship.radius, Math.max(ship.radius, pointer.x)) - ship.x) * ease;
      ship.y += (Math.min(FIELD.height - ship.radius, Math.max(ship.radius, pointer.y)) - ship.y) * ease;
    }

    state.shadeTimer -= dt;
    if (state.shadeTimer <= 0) {
      const roll = random();
      if (state.wave >= 3 && roll < 0.2) spawnRing();
      else if (state.wave >= 2 && roll < 0.5) spawnLine();
      else if (state.wave >= 4 && roll < 0.65) spawnStream();
      else spawnSingle();
      state.shadeTimer += shadeInterval();
    }
    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      spawnShard();
      state.shardTimer += SHARD.interval + random() * SHARD.intervalJitter;
    }
    state.heartTimer -= dt;
    if (state.heartTimer <= 0) {
      spawnHeart();
      state.heartTimer += HEART.interval;
    }

    for (let index = 0; index < entities.length; index += 1) {
      const entity = entities[index];
      if (!entity.active) continue;
      entity.x += entity.vx * dt;
      entity.y += entity.vy * dt;
      if (entity.y - entity.radius > FIELD.height || entity.x < -80 || entity.x > FIELD.width + 80) {
        entity.active = false;
        continue;
      }
      if (harmless) continue;
      const touch = entity.radius + ship.radius;
      if (distanceSquared(entity.x, entity.y, ship.x, ship.y) > touch * touch) continue;
      if (entity.kind === KIND_SHADE) {
        if (entity.colour === ship.colour) {
          entity.active = false;
          state.streak += 1;
          state.score += SHADE.points * multiplier();
          events |= EVENT_ABSORB;
        } else if (ship.invulnerable === 0) {
          entity.active = false;
          state.lives -= 1;
          state.streak = 0;
          state.flash = 0.5;
          ship.invulnerable = SHIP.invulnerable;
          state.banner = 'WRONG COLOUR!';
          state.bannerUntil = state.elapsed + 1.2;
          events |= EVENT_HIT;
          if (state.lives === 0) {
            events |= EVENT_OVER;
            break;
          }
        }
      } else if (entity.kind === KIND_SHARD) {
        entity.active = false;
        state.score += SHARD.points;
        events |= EVENT_SHARD;
      } else if (entity.kind === KIND_HEART) {
        entity.active = false;
        if (state.lives < LIVES_MAX) state.lives += 1;
        state.score += SHARD.points;
        events |= EVENT_HEART;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, multiplier };
}
