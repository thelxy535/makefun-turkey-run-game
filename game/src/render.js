// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Flat shapes and canvas text: a hand-drawn turkey, the
// farmer closing in behind it, three zones from farmyard to kitchen, and the
// panels for the title, pause and end screens. Text that holds a number is
// rebuilt only when the number changes, so a frame allocates nothing.

import { ESCAPE_DISTANCE, FIELD, FONT, LIVES, PALETTE, TURKEY, ZONES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 660, top: 110, line: 36, bottom: 76 };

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

/** A deterministic wobble for scenery: the same distance always draws the same tree. */
function hash(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const distanceLabel = cachedLabel('');
  const bestLabel = cachedLabel('BEST ');
  const finalLabel = cachedLabel('SCORE ');
  const finalDistanceLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function panel(lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, PANEL.top, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = 'rgba(255, 243, 214, 0.35)';
    context.lineWidth = 2;
    context.stroke();
    let y = PANEL.top + 58;
    for (const line of lines) {
      text(line.text, FIELD.width / 2, y, line.size, line.color, 'center');
      y += line.size + 14;
    }
    if (prompt) text(prompt, FIELD.width / 2, PANEL.top + height - 26, 22, PALETTE.muted, 'center');
  }

  /** The turkey: a fan of tail feathers, a round body, a head with a red wattle. */
  function drawTurkey(player, elapsed, sliding, dashing) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const runPhase = elapsed * 14;
    const wag = Math.sin(runPhase) * 3;
    if (player.invulnerable > 0 && Math.floor(elapsed * 12) % 2 === 0) return;
    // Tail fan, wagging as it runs.
    for (let index = 0; index < 4; index += 1) {
      context.fillStyle = PALETTE.turkeyTail[index];
      context.beginPath();
      context.arc(cx - 14 + wag, base - 12, player.width * (0.58 - index * 0.1), Math.PI * 1.05, Math.PI * 1.95);
      context.fill();
    }
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 22, 30, sliding ? 16 : 26, 0, 0, Math.PI * 2);
    context.fill();
    // Wing.
    context.fillStyle = '#6e3f22';
    context.beginPath();
    context.ellipse(cx - 4, base - 22, 16, 10, -0.4 + wag * 0.02, 0, Math.PI * 2);
    context.fill();
    // Head and beak.
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(cx + 22, base - 52, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(cx + 32, base - 54);
    context.lineTo(cx + 46, base - 49);
    context.lineTo(cx + 32, base - 44);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.turkeyWattle;
    context.fillRect(cx + 26, base - 42, 6, 12);
    context.fillStyle = '#222';
    context.beginPath();
    context.arc(cx + 26, base - 56, 2.5, 0, Math.PI * 2);
    context.fill();
    // Legs, running.
    const legSwing = Math.sin(runPhase) * 10;
    context.strokeStyle = '#f2a33c';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(cx - 8, base - 4);
    context.lineTo(cx - 8 + legSwing, base + 10);
    context.moveTo(cx + 8, base - 4);
    context.lineTo(cx + 8 - legSwing, base + 10);
    context.stroke();
    // Shield ring from a golden feather.
    if (player.shield) {
      context.strokeStyle = 'rgba(255, 212, 59, 0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(cx, base - 26, 52 + Math.sin(elapsed * 5) * 3, 0, Math.PI * 2);
      context.stroke();
    }
    // Dash streaks.
    if (dashing > 0) {
      context.strokeStyle = 'rgba(255, 243, 214, 0.7)';
      context.lineWidth = 3;
      for (let index = 0; index < 3; index += 1) {
        const y = base - 14 - index * 16;
        context.beginPath();
        context.moveTo(cx - 40, y);
        context.lineTo(cx - 78 - index * 12, y);
        context.stroke();
      }
    }
  }

  /** The farmer, closing in from the left as the gap shrinks. */
  function drawFarmer(gap, elapsed) {
    const closeness = 1 - gap / 100;
    const x = -120 + closeness * 270;
    if (x < -110) return;
    const base = FIELD.groundY;
    const bob = Math.abs(Math.sin(elapsed * 10)) * 6;
    context.save();
    context.translate(x, base - bob);
    // Legs and overalls.
    context.fillStyle = PALETTE.farmerOveralls;
    context.fillRect(-14, -58, 12, 58);
    context.fillRect(4, -58, 12, 58);
    context.fillRect(-16, -92, 34, 38);
    // Shirt and arms, one holding a pitchfork.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(-20, -118, 42, 30);
    context.strokeStyle = '#8a5a2b';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(18, -112);
    context.lineTo(34, -170);
    context.stroke();
    context.strokeStyle = '#d7dce3';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(34, -170);
    context.lineTo(28, -184);
    context.moveTo(34, -170);
    context.lineTo(34, -186);
    context.moveTo(34, -170);
    context.lineTo(40, -184);
    context.stroke();
    // Head, hat and beard.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(2, -132, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8e8e8';
    context.fillRect(-12, -122, 28, 8);
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(-18, -152, 40, 8);
    context.fillRect(-10, -168, 24, 18);
    context.restore();
    if (gap < 30) {
      const flash = Math.floor(elapsed * 4) % 2 === 0;
      text('!', x + 60, FIELD.groundY - 190, 56, flash ? PALETTE.danger : PALETTE.text, 'center');
      text('HE IS RIGHT BEHIND YOU!', x + 60, FIELD.groundY - 210, 18, PALETTE.danger, 'center');
    }
  }

  function drawObstacle(item, elapsed) {
    if (item.kind === 'fence') {
      context.fillStyle = '#7a4a26';
      context.fillRect(item.x, item.y, item.width, item.height);
      context.fillStyle = '#9c6b3f';
      context.fillRect(item.x - 6, item.y + 8, item.width + 12, 10);
      context.fillRect(item.x - 6, item.y + 40, item.width + 12, 10);
    } else if (item.kind === 'bale') {
      // A rolled hay bale lying on its side: a wide golden ellipse with bands.
      context.fillStyle = '#e8b93c';
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 2, item.height / 2, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b98a1e';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, item.width / 4, item.height / 4, 0, 0, Math.PI * 2);
      context.stroke();
      context.beginPath();
      context.moveTo(item.x + item.width * 0.3, item.y + 4);
      context.lineTo(item.x + item.width * 0.3, item.y + item.height - 4);
      context.moveTo(item.x + item.width * 0.7, item.y + 4);
      context.lineTo(item.x + item.width * 0.7, item.y + item.height - 4);
      context.stroke();
    } else if (item.kind === 'branch') {
      context.fillStyle = '#5c3a1e';
      context.fillRect(item.x, item.y, item.width, 16);
      context.fillStyle = '#4e7a2e';
      for (let index = 0; index < 5; index += 1) {
        context.beginPath();
        context.arc(item.x + 10 + index * 18, item.y + 26, 12, 0, Math.PI * 2);
        context.fill();
      }
    } else if (item.kind === 'pumpkin') {
      const spin = elapsed * 6;
      context.fillStyle = '#e8590c';
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, 28, 26, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b64a08';
      context.lineWidth = 3;
      context.beginPath();
      context.ellipse(item.x + item.width / 2, item.y + item.height / 2, 16, 26, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#2b1a08';
      context.beginPath();
      context.arc(item.x + 18, item.y + 22 + Math.sin(spin) * 2, 3, 0, Math.PI * 2);
      context.arc(item.x + 38, item.y + 22 + Math.sin(spin) * 2, 3, 0, Math.PI * 2);
      context.fill();
    } else if (item.kind === 'oven') {
      context.fillStyle = PALETTE.ovenBody;
      context.fillRect(item.x, item.y, item.width, item.height);
      context.fillStyle = '#2b2b31';
      context.fillRect(item.x + 12, item.y + 18, item.width - 24, 52);
      const flicker = 0.6 + Math.sin(elapsed * 9 + item.phase) * 0.4;
      context.fillStyle = PALETTE.ovenFire;
      context.globalAlpha = flicker;
      context.beginPath();
      context.moveTo(item.x + 22, item.y + 62);
      context.lineTo(item.x + item.width / 2, item.y + 26);
      context.lineTo(item.x + item.width - 22, item.y + 62);
      context.closePath();
      context.fill();
      context.fillStyle = '#ffe066';
      context.beginPath();
      context.moveTo(item.x + 34, item.y + 62);
      context.lineTo(item.x + item.width / 2, item.y + 40);
      context.lineTo(item.x + item.width - 34, item.y + 62);
      context.closePath();
      context.fill();
      context.globalAlpha = 1;
      context.fillStyle = '#c9ced6';
      context.fillRect(item.x + 12, item.y + 82, item.width - 24, 8);
    } else if (item.kind === 'knife') {
      // A carving knife stuck in the ground, blade up, glinting.
      context.fillStyle = PALETTE.knifeBlade;
      context.beginPath();
      context.moveTo(item.x, item.y + item.height);
      context.lineTo(item.x + item.width, item.y + item.height);
      context.lineTo(item.x + item.width / 2, item.y);
      context.closePath();
      context.fill();
      context.fillStyle = 'rgba(255, 255, 255, 0.7)';
      context.beginPath();
      context.moveTo(item.x + 8, item.y + item.height - 20);
      context.lineTo(item.x + item.width / 2, item.y + 14);
      context.lineTo(item.x + item.width / 2 + 4, item.y + 30);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.knifeHandle;
      context.fillRect(item.x + item.width / 2 - 4, item.y - 26, 8, 30);
    }
  }

  function drawPickup(item, elapsed) {
    const bob = Math.sin(elapsed * 4 + item.x * 0.01) * 4;
    const cx = item.x + item.size / 2;
    const cy = item.y + item.size / 2 + bob;
    if (item.kind === 'corn') {
      context.fillStyle = '#5d7a2e';
      context.beginPath();
      context.ellipse(cx, cy + 12, 8, 14, -0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.corn;
      context.beginPath();
      context.ellipse(cx, cy, 11, 16, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#d9a41e';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 6, cy - 8);
      context.lineTo(cx - 6, cy + 8);
      context.moveTo(cx, cy - 10);
      context.lineTo(cx, cy + 10);
      context.moveTo(cx + 6, cy - 8);
      context.lineTo(cx + 6, cy + 8);
      context.stroke();
    } else if (item.kind === 'feather') {
      context.fillStyle = PALETTE.feather;
      context.beginPath();
      context.ellipse(cx, cy, 9, 18, 0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff3bf';
      context.beginPath();
      context.ellipse(cx, cy, 4, 12, 0.5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = '#c98a3c';
      context.beginPath();
      context.ellipse(cx, cy, 18, 10, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#8a5a2b';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx - 12, cy - 6);
      context.lineTo(cx + 12, cy + 6);
      context.moveTo(cx + 12, cy - 6);
      context.lineTo(cx - 12, cy + 6);
      context.stroke();
      context.fillStyle = '#e03131';
      context.beginPath();
      context.arc(cx, cy - 4, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawBackground(state) {
    const zone = state.zone;
    const sky = zone === 0 ? PALETTE.farmSky : zone === 1 ? PALETTE.barnSky : PALETTE.kitchenSky;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, sky[0]);
    gradient.addColorStop(1, sky[1]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    context.fillStyle = 'rgba(255, 236, 170, 0.9)';
    context.beginPath();
    context.arc(1100, 110, 46, 0, Math.PI * 2);
    context.fill();
    // Distant silhouettes, parallaxed by distance.
    const offset = (state.distance * 50) % 320;
    context.fillStyle = zone === 2 ? 'rgba(60, 24, 16, 0.55)' : 'rgba(90, 50, 20, 0.45)';
    for (let index = -1; index < 6; index += 1) {
      const x = index * 320 - offset * 0.3;
      if (zone === 2) {
        // Kitchen cabinets: tall doors with a rail and two knobs each.
        context.fillRect(x + 30, 330, 200, 270);
        context.strokeStyle = 'rgba(255, 220, 180, 0.25)';
        context.lineWidth = 3;
        context.strokeRect(x + 48, 350, 76, 230);
        context.strokeRect(x + 136, 350, 76, 230);
        context.fillStyle = 'rgba(255, 220, 180, 0.5)';
        context.beginPath();
        context.arc(x + 116, 470, 5, 0, Math.PI * 2);
        context.arc(x + 144, 470, 5, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = zone === 2 ? 'rgba(60, 24, 16, 0.55)' : 'rgba(90, 50, 20, 0.45)';
      } else {
        context.fillRect(x + 60, 420, 120, 180);
        context.beginPath();
        context.moveTo(x + 40, 420);
        context.lineTo(x + 120, 350);
        context.lineTo(x + 200, 420);
        context.closePath();
        context.fill();
      }
    }
    // Ground.
    context.fillStyle = zone === 0 ? PALETTE.farmGround : zone === 1 ? PALETTE.barnGround : PALETTE.kitchenGround;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = zone === 0 ? PALETTE.farmGrass : zone === 1 ? PALETTE.barnGrass : PALETTE.kitchenGrass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 14);
    // Fence posts scrolling past, one per 160 px of world.
    const wrap = (worldX) => ((worldX % 1440) + 1440) % 1440 - 80;
    const start = Math.floor((state.distance * 50) / 160);
    for (let index = start; index < start + 10; index += 1) {
      const x = wrap(index * 160 - state.distance * 50);
      context.fillStyle = '#6b4423';
      context.fillRect(x, FIELD.groundY - 52, 10, 52);
      context.fillRect(x + 10, FIELD.groundY - 44, 34, 8);
    }
    // Pumpkins and hay tufts dotted along the ground.
    for (let index = start; index < start + 10; index += 1) {
      const x = wrap(index * 160 + 90 - state.distance * 50);
      if (hash(index) < 0.4) {
        context.fillStyle = '#e8590c';
        context.beginPath();
        context.arc(x, FIELD.groundY - 8, 12, Math.PI, 0);
        context.fill();
      }
    }
  }

  function drawHud(state, best) {
    context.fillStyle = 'rgba(32, 20, 12, 0.55)';
    context.fillRect(0, 0, FIELD.width, 64);
    text(scoreLabel(state.score), 24, 42, 28, PALETTE.text, 'left');
    text(distanceLabel(Math.floor(state.distance)) + ' m  ·  ' + ZONES[state.zone].name, 300, 42, 24, PALETTE.text, 'left');
    text(bestLabel(best), 640, 42, 22, PALETTE.muted, 'left');
    // Lives as hearts.
    for (let index = 0; index < LIVES; index += 1) {
      const x = 860 + index * 34;
      context.fillStyle = index < state.lives ? '#ff6b81' : 'rgba(255, 255, 255, 0.25)';
      context.beginPath();
      context.arc(x, 30, 10, 0, Math.PI * 2);
      context.arc(x + 14, 30, 10, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.moveTo(x - 8, 32);
      context.lineTo(x + 22, 32);
      context.lineTo(x + 7, 50);
      context.closePath();
      context.fill();
    }
    // Farmer gap bar: how far behind the farmer is.
    context.fillStyle = 'rgba(255, 255, 255, 0.25)';
    context.fillRect(990, 22, 150, 16);
    context.fillStyle = state.farmerGap < 30 ? PALETTE.danger : PALETTE.good;
    context.fillRect(990, 22, 150 * (state.farmerGap / 100), 16);
    text('FARMER', 1065, 58, 13, PALETTE.muted, 'center');
    // Dash cooldown.
    const dashReady = state.player.dashCooldown <= 0;
    context.fillStyle = 'rgba(255, 255, 255, 0.25)';
    context.fillRect(1160, 22, 96, 16);
    context.fillStyle = dashReady ? '#74c0fc' : '#868e96';
    context.fillRect(1160, 22, 96 * (dashReady ? 1 : 1 - state.player.dashCooldown / 2.5), 16);
    text('DASH', 1208, 58, 13, PALETTE.muted, 'center');
    // Escape progress: a thin bar under the HUD.
    context.fillStyle = 'rgba(255, 255, 255, 0.25)';
    context.fillRect(0, 64, FIELD.width, 6);
    context.fillStyle = PALETTE.good;
    context.fillRect(0, 64, FIELD.width * Math.min(1, state.distance / ESCAPE_DISTANCE), 6);
  }

  function draw(state, screen, best, banner) {
    resize();
    context.save();
    context.scale(view.scale, view.scale);
    context.translate(view.x / view.scale, view.y / view.scale);
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      for (const item of state.obstacles) {
        if (item.active) drawObstacle(item, state.elapsed);
      }
      drawTurkey(state.player, state.elapsed, false, false);
      drawFarmer(55, state.elapsed);
      panel(
        [
          { text: '🦃  TURKEY RUN', size: 54, color: PALETTE.text },
          { text: 'The Great Escape', size: 30, color: '#ffd43b' },
          { text: 'Thanksgiving is coming. The farmer is coming too.', size: 22, color: PALETTE.text },
          { text: 'SPACE jump · ↓ slide · SHIFT dash · P pause · M mute', size: 20, color: PALETTE.muted },
          { text: 'Grab corn to keep the farmer back. Escape at 1200 m!', size: 20, color: PALETTE.muted },
        ],
        best > 0 ? `Best score ${best} — press SPACE or click to run` : 'Press SPACE or click to run',
      );
    } else {
      for (const item of state.pickups) if (item.active) drawPickup(item, state.elapsed);
      for (const item of state.obstacles) if (item.active) drawObstacle(item, state.elapsed);
      drawFarmer(state.farmerGap, state.elapsed);
      drawTurkey(state.player, state.elapsed, state.player.sliding > 0, state.player.dashing > 0);
      drawHud(state, best);
      if (banner) {
        context.fillStyle = 'rgba(32, 20, 12, 0.6)';
        context.fillRect(340, 150, 600, 64);
        text(banner, FIELD.width / 2, 196, 34, '#ffd43b', 'center');
      }
      if (screen === SCREEN_PAUSED) {
        panel(
          [
            { text: 'PAUSED', size: 44, color: PALETTE.text },
            { text: 'The farmer waits for no turkey.', size: 22, color: PALETTE.muted },
          ],
          'Press P or click Resume to keep running',
        );
      } else if (screen === SCREEN_OVER) {
        panel(
          [
            { text: '😱  CAUGHT!', size: 48, color: PALETTE.danger },
            { text: 'The farmer got you before the kitchen door.', size: 22, color: PALETTE.text },
            { text: finalLabel(state.score) + '   ·   ' + finalDistanceLabel(Math.floor(state.distance)) + ' m', size: 26, color: '#ffd43b' },
            { text: 'Best ' + best, size: 20, color: PALETTE.muted },
          ],
          'Press R or SPACE to run again',
        );
      } else if (screen === SCREEN_ESCAPED) {
        panel(
          [
            { text: '🎉  ESCAPED!', size: 48, color: PALETTE.good },
            { text: 'You slipped out the kitchen door — no turkey dinner today!', size: 22, color: PALETTE.text },
            { text: finalLabel(state.score) + '   ·   ' + finalDistanceLabel(Math.floor(state.distance)) + ' m', size: 26, color: '#ffd43b' },
            { text: 'Best ' + best, size: 20, color: PALETTE.muted },
          ],
          'Press R or SPACE to run again',
        );
      }
    }
    context.restore();
  }

  return { draw };
}
