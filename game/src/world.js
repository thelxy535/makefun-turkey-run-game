// The game's rules and state, with no drawing and no browser in it: the turkey's
// run, the farmer closing in behind it, the obstacles and pickups of the three
// zones, and the escape at the end of the kitchen. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react — play a sound,
// announce a hit — without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import { ESCAPE_DISTANCE, FARMER, FIELD, LIVES, OBSTACLES, PICKUPS, POOL_SIZE, SPAWN, SPEED, TURKEY, ZONES } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_FEATHER = 4;
export const EVENT_PIE = 8;
export const EVENT_OVER = 16;
export const EVENT_ESCAPED = 32;
export const EVENT_ZONE = 64;
export const EVENT_DASH = 128;

const KIND_FENCE = 'fence';
const KIND_BALE = 'bale';
const KIND_BRANCH = 'branch';
const KIND_PUMPKIN = 'pumpkin';
const KIND_OVEN = 'oven';
const KIND_KNIFE = 'knife';

const ZONE_KINDS = [
  [KIND_FENCE, KIND_BALE, KIND_BRANCH, KIND_PUMPKIN],
  [KIND_FENCE, KIND_BALE, KIND_BRANCH, KIND_PUMPKIN, KIND_KNIFE],
  [KIND_OVEN, KIND_KNIFE, KIND_BALE, KIND_BRANCH, KIND_PUMPKIN],
];

/** A forgiving overlap test: both boxes shrink a little, so near-misses stay fair. */
function overlaps(a, b) {
  const shrinkA = 8;
  const shrinkB = 6;
  return (
    a.x + shrinkA < b.x + b.width - shrinkB &&
    a.x + a.width - shrinkA > b.x + shrinkB &&
    a.y + shrinkA < b.y + b.height - shrinkB &&
    a.y + a.height - shrinkA > b.y + shrinkB
  );
}

export function createWorld(random) {
  const player = {
    x: TURKEY.x,
    y: FIELD.groundY - TURKEY.height,
    width: TURKEY.width,
    height: TURKEY.height,
    vy: 0,
    jumps: 0,
    sliding: 0,
    dashing: 0,
    dashCooldown: 0,
    invulnerable: 0,
    shield: false,
    grounded: true,
  };
  const obstacles = [];
  const pickups = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, passed: false, phase: 0, baseY: 0 });
    pickups.push({ active: false, kind: 'corn', x: 0, y: 0, size: 0 });
  }
  const state = {
    player,
    obstacles,
    pickups,
    score: 0,
    distance: 0,
    lives: LIVES,
    zone: 0,
    speed: SPEED.start,
    farmerGap: FARMER.startGap,
    elapsed: 0,
    caught: false,
    escaped: false,
    nextObstacleAt: 14,
    nextPickupAt: 8,
    corn: 0,
    dodged: 0,
  };

  function reset() {
    player.y = FIELD.groundY - TURKEY.height;
    player.height = TURKEY.height;
    player.vy = 0;
    player.jumps = 0;
    player.sliding = 0;
    player.dashing = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    player.shield = false;
    player.grounded = true;
    for (const item of obstacles) item.active = false;
    for (const item of pickups) item.active = false;
    state.score = 0;
    state.distance = 0;
    state.lives = LIVES;
    state.zone = 0;
    state.speed = SPEED.start;
    state.farmerGap = FARMER.startGap;
    state.elapsed = 0;
    state.caught = false;
    state.escaped = false;
    state.nextObstacleAt = 14;
    state.nextPickupAt = 8;
    state.corn = 0;
    state.dodged = 0;
  }

  function freeObstacle() {
    for (const item of obstacles) if (!item.active) return item;
    return null;
  }

  function freePickup() {
    for (const item of pickups) if (!item.active) return item;
    return null;
  }

  function zoneOf(distance) {
    for (let index = 0; index < ZONES.length; index += 1) {
      if (distance < ZONES[index].until) return index;
    }
    return ZONES.length - 1;
  }

  function spawnObstacle() {
    const item = freeObstacle();
    if (item === null) return;
    const kind = ZONE_KINDS[state.zone][Math.floor(random() * ZONE_KINDS[state.zone].length)];
    const spec = OBSTACLES[kind];
    item.active = true;
    item.kind = kind;
    item.width = spec.width;
    item.height = spec.height;
    item.x = FIELD.width + 60;
    item.passed = false;
    item.phase = random() * Math.PI * 2;
    if (kind === KIND_BRANCH) {
      item.y = FIELD.groundY - 96;
    } else if (kind === KIND_KNIFE) {
      // A carving knife stuck in the ground, blade up: tall, so jump it cleanly.
      item.y = FIELD.groundY - spec.height;
    } else {
      item.y = FIELD.groundY - spec.height;
    }
  }

  function spawnPickupRow() {
    const roll = random();
    const kind = roll < 0.78 ? 'corn' : roll < 0.92 ? 'feather' : 'pie';
    const count = kind === 'corn' ? 3 : 1;
    for (let index = 0; index < count; index += 1) {
      const item = freePickup();
      if (item === null) return;
      item.active = true;
      item.kind = kind;
      item.size = PICKUPS[kind].size;
      item.x = FIELD.width + 80 + index * 56;
      item.y = FIELD.groundY - 150 - (index % 2) * 46;
    }
  }

  function doJump() {
    if (player.sliding > 0) {
      player.sliding = 0;
      player.height = TURKEY.standHeight;
      player.y = FIELD.groundY - TURKEY.standHeight;
    }
    if (player.grounded) {
      player.vy = TURKEY.jumpVelocity;
      player.grounded = false;
      player.jumps = 1;
      player.sliding = 0;
      return true;
    }
    if (player.jumps < 2) {
      player.vy = TURKEY.doubleJumpVelocity;
      player.jumps = 2;
      return true;
    }
    return false;
  }

  function doSlide() {
    if (!player.grounded) return false;
    player.sliding = TURKEY.slideSeconds;
    player.height = TURKEY.slideHeight;
    player.y = FIELD.groundY - TURKEY.slideHeight;
    return true;
  }

  function doDash() {
    if (player.dashCooldown > 0 || player.dashing > 0) return false;
    player.dashing = TURKEY.dashSeconds;
    player.dashCooldown = TURKEY.dashCooldown;
    return true;
  }

  /**
   * One fixed step. `press` holds the one-shot presses since the last step
   * ({ jump, slide, dash }); `harmless` is the title screen's backdrop, where
   * things scroll but nothing can hurt the turkey and nothing scores.
   */
  function step(dt, press, harmless) {
    let events = 0;
    state.elapsed += dt;

    if (press.jump) doJump();
    if (press.slide) doSlide();
    if (press.dash && doDash()) events |= EVENT_DASH;

    // The turkey's own motion.
    player.vy += TURKEY.gravity * dt;
    player.y += player.vy * dt;
    if (player.y >= FIELD.groundY - player.height) {
      player.y = FIELD.groundY - player.height;
      player.vy = 0;
      player.grounded = true;
      player.jumps = 0;
    } else {
      player.grounded = false;
    }
    if (player.sliding > 0) {
      player.sliding -= dt;
      if (player.sliding <= 0) {
        player.height = TURKEY.standHeight;
        player.y = FIELD.groundY - TURKEY.standHeight;
      }
    }
    if (player.dashing > 0) player.dashing -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // The world scrolls faster the further the turkey gets.
    const dashBoost = player.dashing > 0 ? TURKEY.dashMultiplier : 1;
    state.speed = Math.min(SPEED.max, SPEED.start + state.distance * SPEED.perMetre) * dashBoost;
    const scroll = state.speed * dt;
    state.distance += scroll / 50;
    state.score = Math.floor(state.distance) + state.corn * PICKUPS.corn.points + state.dodged * 5;

    // The farmer never stops: the gap drains, and only corn pushes him back.
    if (!harmless) {
      state.farmerGap = Math.max(0, state.farmerGap - FARMER.drainPerSecond * dt);
      if (state.farmerGap <= 0) {
        state.caught = true;
        return EVENT_OVER;
      }
    }

    // Zones change as the turkey runs on: farmyard, barn yard, kitchen.
    const zone = zoneOf(state.distance);
    if (zone !== state.zone) {
      state.zone = zone;
      if (!harmless) events |= EVENT_ZONE;
    }

    // Spawning, by distance rather than by time, so speed changes stay fair.
    if (state.distance >= state.nextObstacleAt) {
      spawnObstacle();
      state.nextObstacleAt = state.distance + 8.5 + random() * 6.5;
    }
    if (state.distance >= state.nextPickupAt) {
      if (random() < SPAWN.cornChance + SPAWN.featherChance + SPAWN.pieChance) spawnPickupRow();
      state.nextPickupAt = state.distance + 9 + random() * 8;
    }

    // Obstacles scroll in, bob or roll, and pass the turkey.
    for (const item of obstacles) {
      if (!item.active) continue;
      item.x -= scroll;
      if (item.kind === KIND_PUMPKIN) item.x -= 110 * dt;
      if (item.x + item.width < -80) {
        item.active = false;
        continue;
      }
      if (!item.passed && item.x + item.width < player.x) {
        item.passed = true;
        if (!harmless) state.dodged += 1;
      }
      if (harmless || player.invulnerable > 0) continue;
      if (!overlaps(player, item)) continue;
      item.active = false;
      if (player.shield) {
        player.shield = false;
        player.invulnerable = TURKEY.invulnerableSeconds;
        events |= EVENT_HIT;
        continue;
      }
      state.lives -= 1;
      state.farmerGap = Math.max(0, state.farmerGap - FARMER.hitLoss);
      player.invulnerable = TURKEY.invulnerableSeconds;
      events |= EVENT_HIT;
      if (state.lives <= 0 || state.farmerGap <= 0) {
        state.caught = true;
        return events | EVENT_OVER;
      }
    }

    // Pickups scroll in and are collected on touch.
    for (const item of pickups) {
      if (!item.active) continue;
      item.x -= scroll;
      if (item.x + item.size < -40) {
        item.active = false;
        continue;
      }
      if (harmless) continue;
      const box = { x: item.x, y: item.y, width: item.size, height: item.size };
      if (!overlaps(player, box)) continue;
      item.active = false;
      if (item.kind === 'corn') {
        state.corn += 1;
        state.farmerGap = Math.min(100, state.farmerGap + FARMER.cornGain);
        events |= EVENT_CORN;
      } else if (item.kind === 'feather') {
        player.shield = true;
        events |= EVENT_FEATHER;
      } else {
        state.lives = Math.min(LIVES, state.lives + 1);
        events |= EVENT_PIE;
      }
    }

    // The kitchen door, at the end of the run: escape.
    if (!harmless && state.distance >= ESCAPE_DISTANCE) {
      state.escaped = true;
      return events | EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
