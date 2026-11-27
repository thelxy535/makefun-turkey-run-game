// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, caught and escaped.
//
// ?seed=N fixes the obstacle pattern. ?shot=start|play|kitchen|end|escape
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, ZONES } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CORN, EVENT_DASH, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIT, EVENT_OVER, EVENT_PIE, EVENT_ZONE } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, ACTION_SLIDE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    renderer.draw(world.state, scene.screen, scene.best, scene.banner);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let bannerUntil = 0;
  let bannerText = null;
  let pending = { jump: false, slide: false, dash: false };

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    bannerUntil = 0;
    bannerText = null;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Running! Jump the fences, slide under the branches, grab the corn.');
  }

  function finishGame(escaped) {
    screen = escaped ? SCREEN_ESCAPED : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (escaped) {
      audio.escaped();
      announce(`Escaped! Score ${world.state.score}. Best ${best}.`);
    } else {
      audio.caught();
      announce(`Caught. Score ${world.state.score}. Best ${best}.`);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_CORN) audio.corn();
    if (events & EVENT_FEATHER) audio.feather();
    if (events & EVENT_PIE) audio.pie();
    if (events & EVENT_DASH) audio.dash();
    if (events & EVENT_ZONE) {
      audio.zone();
      bannerText = 'NOW ENTERING: ' + ZONES[world.state.zone].name;
      bannerUntil = world.state.elapsed + 1.8;
      announce(bannerText);
    }
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.shield ? 'The golden feather saved you!' : `Hit. ${world.state.lives} lives left. The farmer is closer.`);
    }
    if (events & EVENT_OVER) finishGame(false);
    else if (events & EVENT_ESCAPED) finishGame(true);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED) {
      if (actions & (ACTION_CONFIRM | ACTION_JUMP)) startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Running!');
      }
      return;
    }
    if (screen === SCREEN_PAUSED && actions & ACTION_CONFIRM) {
      screen = SCREEN_PLAY;
      announce('Running!');
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_JUMP) pending.jump = true;
      if (actions & ACTION_SLIDE) pending.slide = true;
      if (actions & ACTION_DASH) pending.dash = true;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, slide: false, dash: false }, true);
      return;
    }
    const press = pending;
    pending = { jump: false, slide: false, dash: false };
    // A jump press also makes a sound here, before the world answers it, so the
    // feedback is instant even when the press lands between steps.
    if (press.jump && world.state.player.grounded) audio.jump();
    else if (press.jump) audio.doubleJump();
    handleEvents(world.step(STEP, press, false));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const banner = world.state.elapsed < bannerUntil ? bannerText : null;
    renderer.draw(world.state, screen, best, banner);
  }

  // Leaving the tab pauses a running game rather than letting the farmer win unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The on-screen buttons do the same jobs as the keys.
  const startButton = document.getElementById('btn-start');
  const pauseButton = document.getElementById('btn-pause');
  const muteButton = document.getElementById('btn-mute');
  if (startButton) startButton.addEventListener('click', () => input.press(ACTION_CONFIRM | ACTION_JUMP));
  if (pauseButton) pauseButton.addEventListener('click', () => input.press(ACTION_PAUSE));
  if (muteButton) muteButton.addEventListener('click', () => input.press(ACTION_MUTE));

  announce('Turkey Run. Press Space or click Start to run.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
