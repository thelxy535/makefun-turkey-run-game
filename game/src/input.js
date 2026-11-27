// Keyboard and pointer input. Held keys steer nothing here — the turkey always runs
// forward — so every press is a one-shot action, queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_JUMP = 1;
export const ACTION_SLIDE = 2;
export const ACTION_DASH = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;
export const ACTION_MUTE = 32;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const DASH = new Set(['ShiftLeft', 'ShiftRight', 'KeyX']);
const CONFIRM = new Set(['Enter', 'KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let actions = 0;

  function queue(flag, event) {
    if (!event.repeat) actions |= flag;
    event.preventDefault();
  }

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) queue(ACTION_JUMP, event);
    else if (SLIDE.has(event.code)) queue(ACTION_SLIDE, event);
    else if (DASH.has(event.code)) queue(ACTION_DASH, event);
    else if (CONFIRM.has(event.code)) queue(ACTION_CONFIRM, event);
    else if (PAUSE.has(event.code)) queue(ACTION_PAUSE, event);
    else if (MUTE.has(event.code)) queue(ACTION_MUTE, event);
  });

  // A tap or click is a jump; the on-screen buttons below are real buttons, so a
  // click on one of them starts, pauses or restarts instead of jumping.
  target.addEventListener('pointerdown', (event) => {
    if (event.target === target) actions |= ACTION_JUMP;
  });

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Queue an action from a button (used by the on-screen controls). */
    press(flag) {
      actions |= flag;
    },
  };
}
