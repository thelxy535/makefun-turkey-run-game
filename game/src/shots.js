// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the
// real rules forward from a fresh world, steered by a simple autopilot (jump the
// fences, bales, ovens and knives; slide under the low branches; jump for corn),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame.

import { STEP } from './config.js';
import { EVENT_ESCAPED, EVENT_OVER } from './world.js';
import { SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const NO_PRESS = { jump: false, slide: false, dash: false };

/**
 * One step of autopilot: look at the nearest obstacle ahead and answer it.
 * `skill` is how early it reacts: the play scenes react in good time, the end
 * scene reacts late, as a hurried player does, and is caught.
 */
function pilotPress(state, skill) {
  const player = state.player;
  const press = { jump: false, slide: false, dash: false };
  let nearest = null;
  let nearestDistance = Infinity;
  for (const item of state.obstacles) {
    if (!item.active) continue;
    const distance = item.x - (player.x + player.width);
    if (distance > -30 && distance < nearestDistance) {
      nearest = item;
      nearestDistance = distance;
    }
  }
  if (nearest !== null) {
    let trigger = state.speed * (skill === 'good' ? 0.42 : 0.12);
    if (nearest.kind === 'pumpkin') trigger *= 1.35;
    if (nearest.kind === 'branch') {
      if (nearestDistance < 130 && player.grounded) press.slide = true;
    } else if (nearestDistance < trigger && nearestDistance > -20) {
      if (player.grounded) press.jump = true;
      else if (player.jumps < 2 && player.vy > 0 && nearestDistance < 120) press.jump = true;
    }
  }
  // Jump for a corn row only when the way ahead is clear: corn is never worth a fence.
  if (skill === 'good' && player.grounded && !press.jump && !press.slide) {
    const wayClear = nearest === null || nearestDistance > 340;
    if (wayClear) {
      for (const item of state.pickups) {
        if (!item.active || item.kind !== 'corn') continue;
        const distance = item.x - (player.x + player.width);
        if (distance > 60 && distance < 150) {
          press.jump = true;
          break;
        }
      }
    }
  }
  return press;
}

function runSteps(world, seconds, pressFor, harmless) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, pressFor(world.state), harmless);
    if (events & (EVENT_OVER | EVENT_ESCAPED)) return events;
  }
  return 0;
}

/** Step a little longer, until the frame is busy enough to read at a glance. */
function settle(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const active = world.state.obstacles.filter((item) => item.active && item.x > 500).length;
    const pickups = world.state.pickups.filter((item) => item.active).length;
    if (active >= 2 && pickups >= 1) return;
    const events = world.step(STEP, pilotPress(world.state, 'good'), false);
    if (events & (EVENT_OVER | EVENT_ESCAPED)) return;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Names: start, play, kitchen, end; anything else is start.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    runSteps(world, 16, (state) => pilotPress(state, 'good'), false);
    settle(world, 4);
    return { screen: SCREEN_PLAY, best: 0, banner: null };
  }
  if (name === 'kitchen') {
    // Cruise the farmyard and barn yard on the title screen's harmless rules,
    // then play for real in the kitchen, so the frame shows the last zone live.
    let guard = 0;
    while (world.state.distance < 800 && guard < 240 / STEP) {
      world.step(STEP, pilotPress(world.state, 'good'), true);
      guard += 1;
    }
    runSteps(world, 5, (state) => pilotPress(state, 'good'), false);
    settle(world, 4);
    return { screen: SCREEN_PLAY, best: 0, banner: null };
  }
  if (name === 'end') {
    // A late-reacting pilot: caught before long, as a hurried player is.
    let guard = 0;
    let events = 0;
    while (guard < 300 / STEP) {
      events = world.step(STEP, pilotPress(world.state, 'late'), false);
      if (events & EVENT_OVER) break;
      guard += 1;
    }
    return { screen: world.state.caught ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, banner: null };
  }
  if (name === 'escape') {
    let guard = 0;
    while (world.state.distance < 1150 && guard < 300 / STEP) {
      world.step(STEP, pilotPress(world.state, 'good'), true);
      guard += 1;
    }
    runSteps(world, 6, (state) => pilotPress(state, 'good'), false);
    const over = world.state.escaped;
    return { screen: over ? SCREEN_ESCAPED : SCREEN_PLAY, best: world.state.score, banner: null };
  }
  // start: the title screen over a gently scrolling farmyard.
  runSteps(world, 5, () => NO_PRESS, true);
  return { screen: SCREEN_TITLE, best: 0, banner: null };
}
