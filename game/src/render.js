// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Shades are glowing diamonds in their own colour, shards gold stars, hearts pink;
// the ship is a white-ringed prism in its current colour. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import { CYAN, FIELD, FONT, LIVES_MAX, PALETTE, SHIP } from './config.js';
import { KIND_HEART, KIND_SHADE, KIND_SHARD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 880, top: 150, line: 34, bottom: 76 };
const HEART_SIZE = 11;
const HEART_GAP = 10;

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

function colourOf(colour) {
  return colour === CYAN ? PALETTE.cyan : PALETTE.magenta;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const multLabel = cachedLabel('x');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');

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
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawBackground() {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.globalAlpha = 0.35;
    for (let x = 80; x < FIELD.width; x += 80) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
      context.stroke();
    }
    for (let y = 80; y < FIELD.height; y += 80) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function drawDiamond(x, y, radius, color) {
    context.save();
    context.shadowColor = color;
    context.shadowBlur = 18;
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x, y - radius);
    context.lineTo(x + radius, y);
    context.lineTo(x, y + radius);
    context.lineTo(x - radius, y);
    context.closePath();
    context.fill();
    context.restore();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.arc(x, y, radius * 0.28, 0, Math.PI * 2);
    context.fill();
  }

  function drawStar(x, y, radius, color) {
    context.save();
    context.shadowColor = color;
    context.shadowBlur = 16;
    context.fillStyle = color;
    context.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const angle = (point / 8) * Math.PI * 2 - Math.PI / 2;
      const r = point % 2 === 0 ? radius : radius * 0.45;
      const px = x + Math.cos(angle) * r;
      const py = y + Math.sin(angle) * r;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawHeartShape(x, y, size, color, filled) {
    context.save();
    context.translate(x, y);
    context.scale(size / 16, size / 16);
    context.beginPath();
    context.moveTo(0, 5);
    context.bezierCurveTo(-11, -4, -6, -12, 0, -6);
    context.bezierCurveTo(6, -12, 11, -4, 0, 5);
    context.closePath();
    if (filled) {
      context.shadowColor = color;
      context.shadowBlur = 10;
      context.fillStyle = color;
      context.fill();
    } else {
      context.strokeStyle = PALETTE.muted;
      context.lineWidth = 1.5;
      context.stroke();
    }
    context.restore();
  }

  function drawShip(ship, time) {
    const color = colourOf(ship.colour);
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (ship.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) return;
    const pulse = 1 + Math.sin(time * 6) * 0.06;
    const r = ship.radius * pulse;
    context.save();
    context.shadowColor = color;
    context.shadowBlur = 22;
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(ship.x, ship.y - r * 1.25);
    context.lineTo(ship.x + r, ship.y + r * 0.9);
    context.lineTo(ship.x - r, ship.y + r * 0.9);
    context.closePath();
    context.fill();
    context.restore();
    context.strokeStyle = PALETTE.shipRing;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(ship.x, ship.y, r * 1.45, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(ship.x, ship.y, r * 0.32, 0, Math.PI * 2);
    context.fill();
  }

  function drawField(state, time) {
    drawBackground();
    for (let index = 0; index < state.entities.length; index += 1) {
      const entity = state.entities[index];
      if (!entity.active) continue;
      if (entity.kind === KIND_SHADE) drawDiamond(entity.x, entity.y, entity.radius, colourOf(entity.colour));
      else if (entity.kind === KIND_SHARD) drawStar(entity.x, entity.y, entity.radius, PALETTE.gold);
      else if (entity.kind === KIND_HEART) drawHeartShape(entity.x, entity.y, entity.radius * 1.6, PALETTE.heart, true);
    }
    drawShip(state.ship, time);
  }

  function drawHud(state, multiplier) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 30, PALETTE.text, 'left');
    if (multiplier > 1) text(`${multLabel(multiplier)} STREAK`, 24, 54, 20, PALETTE.gold, 'left');
    text(waveLabel(state.wave), FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    const firstHeart = FIELD.width - 24 - LIVES_MAX * (HEART_SIZE * 2 + HEART_GAP) + HEART_GAP;
    text('LIVES', firstHeart - 14, 18, 22, PALETTE.muted, 'right');
    for (let life = 0; life < LIVES_MAX; life += 1) {
      drawHeartShape(firstHeart + life * (HEART_SIZE * 2 + HEART_GAP) + HEART_SIZE, 30, HEART_SIZE * 2, PALETTE.heart, life < state.lives);
    }
    text('SPACE / CLICK — FLIP COLOUR', FIELD.width / 2, FIELD.height - 28, 16, PALETTE.muted, 'center');
  }

  function drawBanner(state) {
    if (state.banner === '' || state.elapsed > state.bannerUntil) return;
    const remain = state.bannerUntil - state.elapsed;
    context.globalAlpha = Math.min(1, remain);
    context.textBaseline = 'alphabetic';
    const color = state.banner === 'WRONG COLOUR!' ? PALETTE.danger : PALETTE.gold;
    text(state.banner, FIELD.width / 2, 150, 44, color, 'center');
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      const color = lines[index].startsWith('CYAN') || lines[index].startsWith('MAGENTA') ? colourOf(lines[index].startsWith('CYAN') ? CYAN : 1) : PALETTE.muted;
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, color, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Absorb shades of YOUR colour. The other colour hurts.',
    'CYAN eats cyan. MAGENTA eats magenta.',
    'Flip: SPACE, CLICK or SHIFT.',
    'Steer: ARROWS, WASD or MOUSE.',
    'Gold stars +50. Pink hearts +1 life. Streaks multiply score.',
    '',
  ];
  const PAUSED_LINES = ['The shades will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, multiplier, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('CHROMA SURGE', TITLE_LINES, 'Press SPACE or CLICK to start');
      return;
    }
    drawHud(state, multiplier);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `WAVE ${state.wave}  ·  STREAK x${multiplier}`;
      drawPanel('Game over', OVER_LINES, 'Press SPACE or CLICK to play again');
    }
    if (state.flash > 0) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = `rgba(255, 59, 78, ${state.flash * 0.45})`;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a point in canvas pixels to field coordinates, for mouse steering. */
    toField(point) {
      return { x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale };
    },
  };
}
