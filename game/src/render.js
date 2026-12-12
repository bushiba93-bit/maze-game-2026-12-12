// Painting Lantern Deep: a hedged garden at dusk, the keeper's lantern
// pool, a sidebar map that fills cell by cell as the maze is explored,
// and a HUD that always shows the clock, the keys and the way out.

import { MAX_HEARTS, PALETTE, VIEW_H, VIEW_W } from './config.js';
import { cellKey, isFloor } from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

export const BUTTONS = [
  { id: 'flare', x: 948, y: 548, w: 142, h: 40, label: '✦ Flare (F)' },
  { id: 'pause', x: 1102, y: 548, w: 134, h: 40, label: '❚❚ Pause' },
  { id: 'mute', x: 948, y: 596, w: 142, h: 36, label: '♪ Sound (M)' },
  { id: 'restart', x: 1102, y: 596, w: 134, h: 36, label: '↺ Restart (R)' },
];

export function mazeRect(state) {
  const area = { x: 24, y: 82, w: 884, h: 562 };
  const cell = Math.min(area.w / state.cols, area.h / state.rows);
  return {
    x: area.x + (area.w - cell * state.cols) / 2,
    y: area.y + (area.h - cell * state.rows) / 2,
    w: cell * state.cols,
    h: cell * state.rows,
    cell,
  };
}

function hash(x, y) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }
  fit();
  window.addEventListener('resize', fit);

  function beginFrame(state) {
    const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate((canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
    ctx.scale(scale, scale);
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 14);
    }
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, '#0a1c2b');
    grad.addColorStop(0.55, '#071521');
    grad.addColorStop(1, '#050d16');
    ctx.fillStyle = grad;
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    // Fireflies drifting over the garden.
    for (let i = 0; i < 42; i++) {
      const fx = (hash(i, 7) * VIEW_W + Math.sin(state.tick / 90 + i) * 14 + VIEW_W) % VIEW_W;
      const fy = (hash(i, 13) * VIEW_H + Math.cos(state.tick / 110 + i * 1.7) * 10 + VIEW_H) % VIEW_H;
      const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(state.tick / 40 + i * 2.1));
      ctx.fillStyle = `rgba(255, 214, 120, ${twinkle * 0.5})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function panel(x, y, w, h, title) {
    ctx.fillStyle = 'rgba(13, 27, 38, 0.92)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.stroke();
    if (title) {
      ctx.fillStyle = PALETTE.parchmentDim;
      ctx.font = '700 13px Verdana, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title, x + 16, y + 24);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawHeart(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 20, size / 20);
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-11, -3, -6, -11, 0, -5);
    ctx.bezierCurveTo(6, -11, 11, -3, 0, 7);
    ctx.fillStyle = filled ? PALETTE.rose : 'rgba(255,93,115,0.22)';
    ctx.fill();
    ctx.restore();
  }

  function drawKeyIcon(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = filled ? PALETTE.gold : 'rgba(255,201,77,0.3)';
    ctx.lineWidth = Math.max(2, size * 0.14);
    ctx.beginPath();
    ctx.arc(-size * 0.28, 0, size * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-size * 0.02, 0);
    ctx.lineTo(size * 0.55, 0);
    ctx.moveTo(size * 0.38, 0);
    ctx.lineTo(size * 0.38, size * 0.28);
    ctx.moveTo(size * 0.55, 0);
    ctx.lineTo(size * 0.55, size * 0.36);
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(state, world) {
    panel(16, 12, VIEW_W - 32, 56);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText('🏮 Lantern Deep', 36, 49);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '700 16px Verdana, sans-serif';
    ctx.fillText(`Level ${state.levelIndex + 1}/5 · ${state.level.name}`, 252, 48);
    // Countdown, red and pulsing under thirty seconds.
    const urgent = state.timeLeft <= 30;
    ctx.textAlign = 'center';
    ctx.fillStyle = urgent && Math.sin(state.tick / 6) > 0 ? PALETTE.rose : PALETTE.parchment;
    ctx.font = '700 30px Verdana, sans-serif';
    ctx.fillText(`⏱ ${formatTime(state.timeLeft)}`, 640, 50);
    ctx.font = '700 11px Verdana, sans-serif';
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.fillText('TIME LEFT', 640, 64);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '700 18px Verdana, sans-serif';
    ctx.fillText(`Score ${state.score.toLocaleString('en-US')}`, 742, 48);
    for (let i = 0; i < MAX_HEARTS; i++) drawHeart(922 + i * 30, 40, 24, i < state.hearts);
    for (let i = 0; i < state.level.keys; i++) {
      drawKeyIcon(1032 + i * 34, 40, 24, i < state.keysHeld);
    }
    ctx.fillStyle = PALETTE.ember;
    ctx.font = '700 16px Verdana, sans-serif';
    ctx.fillText(`✦ oil ${state.oil}`, 1168, 48);
    void world;
  }

  function drawMaze(state) {
    const rect = mazeRect(state);
    const { cell } = rect;
    const hue = state.level.hue;
    panel(rect.x - 10, rect.y - 10, rect.w + 20, rect.h + 20);
    const px = rect.x + state.player.x * cell;
    const py = rect.y + state.player.y * cell;

    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        const cx = rect.x + x * cell;
        const cy = rect.y + y * cell;
        const seen = state.explored.has(cellKey(x, y));
        if (isFloor(state.grid, x, y)) {
          ctx.fillStyle = seen
            ? ((x + y) % 2 ? '#23566b' : '#1f4c5e')
            : ((x + y) % 2 ? '#122b3d' : '#102635');
          ctx.fillRect(cx, cy, cell + 0.5, cell + 0.5);
          if (seen && hash(x, y) > 0.82) {
            ctx.fillStyle = 'rgba(244,227,178,0.16)';
            ctx.beginPath();
            ctx.arc(cx + cell * (0.25 + hash(y, x) * 0.5), cy + cell * 0.5, cell * 0.05, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const light = seen ? 30 : 17;
          ctx.fillStyle = `hsl(${hue} 42% ${light - 8}%)`;
          ctx.fillRect(cx, cy, cell + 0.5, cell + 0.5);
          ctx.fillStyle = `hsl(${hue} 48% ${light + 9}%)`;
          roundRect(cx + 1.5, cy + 1.5, cell - 3, cell - 6, Math.min(7, cell * 0.22));
          ctx.fill();
          // Leaf speckle, fixed per cell so the hedge never shimmers.
          ctx.fillStyle = `hsla(${hue + 24} 70% ${light + 26}% / 0.75)`;
          for (let i = 0; i < 3; i++) {
            const lx = cx + cell * (0.18 + hash(x * 3 + i, y) * 0.64);
            const ly = cy + cell * (0.16 + hash(x, y * 3 + i) * 0.5);
            ctx.beginPath();
            ctx.arc(lx, ly, Math.max(1.4, cell * 0.055), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Golden trail of where the keeper has actually walked.
    for (const t of state.trail) {
      ctx.fillStyle = `rgba(255, 201, 77, ${Math.max(0, 0.34 - t.age * 0.012)})`;
      ctx.beginPath();
      ctx.arc(rect.x + t.x * cell, rect.y + t.y * cell, cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }

    // Click-to-walk route.
    if (state.path.length) {
      ctx.strokeStyle = 'rgba(244,227,178,0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([2, 7]);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (const stepCell of state.path) {
        ctx.lineTo(rect.x + (stepCell.x + 0.5) * cell, rect.y + (stepCell.y + 0.5) * cell);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (state.waypoint) {
        ctx.strokeStyle = PALETTE.parchment;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rect.x + (state.waypoint.x + 0.5) * cell, rect.y + (state.waypoint.y + 0.5) * cell,
          cell * 0.3 + Math.sin(state.tick / 8) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawExit(state, rect);
    for (const trap of state.traps) drawTrap(state, rect, trap);
    for (const gem of state.gems) if (!gem.got) drawGem(state, rect, gem);
    for (const item of state.pickups) if (!item.got) drawPickup(state, rect, item);
    for (const key of state.keys) if (!key.got) drawSunKey(state, rect, key);
    for (const sentinel of state.sentinels) drawSentinel(state, rect, sentinel);
    drawKeeper(state, rect);

    // Lantern pool of light over everything, wider while a flare burns.
    const radius = cell * (state.flareTime > 0 ? 6.5 : 3.2);
    const glow = ctx.createRadialGradient(px, py, cell * 0.4, px, py, radius);
    glow.addColorStop(0, 'rgba(255, 205, 105, 0.30)');
    glow.addColorStop(0.55, 'rgba(255, 170, 70, 0.12)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    if (state.player.hurt > 0) {
      ctx.fillStyle = `rgba(255, 60, 80, ${state.player.hurt * 0.35})`;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
    return rect;
  }

  function drawExit(state, rect) {
    const { cell } = rect;
    const cx = rect.x + (state.exit.x + 0.5) * cell;
    const cy = rect.y + (state.exit.y + 0.5) * cell;
    const open = state.keysHeld >= state.level.keys;
    // Beacon so the goal is findable from anywhere once keys are held.
    if (open) {
      const beam = ctx.createLinearGradient(cx, rect.y, cx, cy);
      beam.addColorStop(0, 'rgba(255,201,77,0)');
      beam.addColorStop(1, 'rgba(255,201,77,0.4)');
      ctx.fillStyle = beam;
      ctx.fillRect(cx - cell * 0.22, rect.y, cell * 0.44, cy - rect.y);
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = open ? '#3a2a08' : '#1b2733';
    roundRect(-cell * 0.42, -cell * 0.46, cell * 0.84, cell * 0.92, cell * 0.34);
    ctx.fill();
    ctx.strokeStyle = open ? PALETTE.gold : '#5b7183';
    ctx.lineWidth = Math.max(2.5, cell * 0.09);
    ctx.stroke();
    if (open) {
      const swirl = ctx.createRadialGradient(0, 0, 2, 0, 0, cell * 0.42);
      swirl.addColorStop(0, 'rgba(255,240,190,0.95)');
      swirl.addColorStop(0.6, 'rgba(255,170,60,0.75)');
      swirl.addColorStop(1, 'rgba(255,120,40,0.15)');
      ctx.fillStyle = swirl;
      ctx.beginPath();
      ctx.arc(0, 0, cell * (0.34 + Math.sin(state.tick / 10) * 0.03), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#8fa6b8';
      ctx.lineWidth = Math.max(2, cell * 0.07);
      for (const offset of [-0.18, 0, 0.18]) {
        ctx.beginPath();
        ctx.moveTo(offset * cell, -cell * 0.4);
        ctx.lineTo(offset * cell, cell * 0.4);
        ctx.stroke();
      }
      drawKeyIcon(0, cell * 0.05, cell * 0.5, false);
    }
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.max(11, cell * 0.34)}px Verdana, sans-serif`;
    ctx.fillStyle = open ? PALETTE.gold : '#a9bfd1';
    ctx.fillText(open ? 'EXIT OPEN' : `EXIT · ${state.keysHeld}/${state.level.keys} keys`,
      cx, cy - cell * 0.62);
  }

  function drawTrap(state, rect, trap) {
    const { cell } = rect;
    const cx = rect.x + (trap.x + 0.5) * cell;
    const cy = rect.y + (trap.y + 0.5) * cell;
    ctx.fillStyle = 'rgba(214, 232, 190, 0.20)';
    roundRect(cx - cell * 0.42, cy - cell * 0.42, cell * 0.84, cell * 0.84, 5);
    ctx.fill();
    ctx.strokeStyle = trap.sprung > 0 ? '#d8ff9e' : '#7fae5a';
    ctx.lineWidth = Math.max(1.8, cell * 0.06);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * cell * 0.24 - cell * 0.1, cy + cell * 0.3);
      ctx.lineTo(cx + i * cell * 0.24, cy - cell * (trap.sprung > 0 ? 0.38 : 0.24));
      ctx.lineTo(cx + i * cell * 0.24 + cell * 0.1, cy + cell * 0.3);
      ctx.stroke();
    }
  }

  function drawGem(state, rect, gem) {
    const { cell } = rect;
    const bob = Math.sin(state.tick / 14 + gem.x * 1.3 + gem.y) * cell * 0.05;
    const cx = rect.x + (gem.x + 0.5) * cell;
    const cy = rect.y + (gem.y + 0.5) * cell + bob;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    const s = cell * 0.2;
    ctx.fillStyle = PALETTE.teal;
    ctx.shadowColor = PALETTE.teal;
    ctx.shadowBlur = 10;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(-s / 2, -s / 2, s * 0.45, s * 0.45);
    ctx.restore();
  }

  function drawPickup(state, rect, item) {
    const { cell } = rect;
    const bob = Math.sin(state.tick / 12 + item.x) * cell * 0.05;
    const cx = rect.x + (item.x + 0.5) * cell;
    const cy = rect.y + (item.y + 0.5) * cell + bob;
    ctx.save();
    ctx.translate(cx, cy);
    if (item.kind === 'heart') {
      drawHeart(0, 0, cell * 0.62, true);
    } else if (item.kind === 'hourglass') {
      ctx.strokeStyle = PALETTE.violet;
      ctx.lineWidth = Math.max(2, cell * 0.07);
      ctx.beginPath();
      ctx.moveTo(-cell * 0.2, -cell * 0.3);
      ctx.lineTo(cell * 0.2, -cell * 0.3);
      ctx.lineTo(-cell * 0.2, cell * 0.3);
      ctx.lineTo(cell * 0.2, cell * 0.3);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = PALETTE.violet;
      ctx.beginPath();
      ctx.moveTo(-cell * 0.11, cell * 0.24);
      ctx.lineTo(cell * 0.11, cell * 0.24);
      ctx.lineTo(0, 0);
      ctx.fill();
    } else {
      // Lantern oil flask.
      ctx.fillStyle = PALETTE.ember;
      roundRect(-cell * 0.17, -cell * 0.08, cell * 0.34, cell * 0.4, cell * 0.1);
      ctx.fill();
      ctx.fillRect(-cell * 0.07, -cell * 0.3, cell * 0.14, cell * 0.24);
      ctx.fillStyle = '#ffe2b0';
      ctx.beginPath();
      ctx.arc(0, cell * 0.12, cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSunKey(state, rect, key) {
    const { cell } = rect;
    const bob = Math.sin(state.tick / 11 + key.x * 2 + key.y) * cell * 0.07;
    const cx = rect.x + (key.x + 0.5) * cell;
    const cy = rect.y + (key.y + 0.5) * cell + bob;
    const pulse = cell * (0.52 + Math.sin(state.tick / 9) * 0.06);
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, pulse);
    halo.addColorStop(0, 'rgba(255,201,77,0.5)');
    halo.addColorStop(1, 'rgba(255,201,77,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = PALETTE.gold;
    ctx.shadowBlur = 12;
    drawKeyIcon(cx, cy, cell * 0.72, true);
    ctx.restore();
  }

  function drawSentinel(state, rect, s) {
    const { cell } = rect;
    const cx = rect.x + s.x * cell;
    const cy = rect.y + s.y * cell + Math.sin(s.walk * 2) * cell * 0.03;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, cell * 0.34, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hooded cloak.
    ctx.fillStyle = s.chase ? '#5b1f3d' : '#33254d';
    ctx.beginPath();
    ctx.moveTo(0, -cell * 0.46);
    ctx.quadraticCurveTo(cell * 0.38, -cell * 0.3, cell * 0.32, cell * 0.36);
    ctx.quadraticCurveTo(0, cell * 0.48, -cell * 0.32, cell * 0.36);
    ctx.quadraticCurveTo(-cell * 0.38, -cell * 0.3, 0, -cell * 0.46);
    ctx.fill();
    ctx.strokeStyle = s.chase ? PALETTE.rose : PALETTE.violet;
    ctx.lineWidth = Math.max(1.6, cell * 0.05);
    ctx.stroke();
    // Face shadow and eyes.
    ctx.fillStyle = '#120a1e';
    ctx.beginPath();
    ctx.arc(0, -cell * 0.2, cell * 0.21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.stun > 0 ? '#8fa6b8' : '#ffdf6b';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * cell * 0.09 + s.face * cell * 0.03, -cell * 0.2, Math.max(1.8, cell * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
    if (s.chase && s.stun <= 0) {
      ctx.fillStyle = PALETTE.rose;
      ctx.font = `700 ${Math.max(14, cell * 0.5)}px Verdana, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -cell * 0.58);
    }
    if (s.stun > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `${Math.max(12, cell * 0.4)}px Verdana, sans-serif`;
      ctx.textAlign = 'center';
      for (let i = 0; i < 3; i++) {
        const a = state.tick / 9 + (i * Math.PI * 2) / 3;
        ctx.fillText('✦', Math.cos(a) * cell * 0.34, -cell * 0.5 + Math.sin(a) * cell * 0.1);
      }
    }
    ctx.restore();
  }

  function drawKeeper(state, rect) {
    const { cell } = rect;
    const p = state.player;
    if (p.invuln > 0 && Math.sin(state.tick / 3) > 0.35 && p.hurt <= 0) {
      // Blink while untouchable, but never fully vanish in a screenshot.
      ctx.globalAlpha = 0.45;
    }
    const cx = rect.x + p.x * cell;
    const cy = rect.y + p.y * cell + Math.abs(Math.sin(p.walk)) * -cell * 0.045;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, cell * 0.36, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = '#0f766e';
    ctx.beginPath();
    ctx.moveTo(0, -cell * 0.44);
    ctx.quadraticCurveTo(cell * 0.36, -cell * 0.26, cell * 0.3, cell * 0.38);
    ctx.quadraticCurveTo(0, cell * 0.5, -cell * 0.3, cell * 0.38);
    ctx.quadraticCurveTo(-cell * 0.36, -cell * 0.26, 0, -cell * 0.44);
    ctx.fill();
    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = Math.max(1.6, cell * 0.05);
    ctx.stroke();
    // Hood and face.
    ctx.fillStyle = '#f2c99a';
    ctx.beginPath();
    ctx.arc(0, -cell * 0.22, cell * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#134e4a';
    ctx.lineWidth = Math.max(2.4, cell * 0.1);
    ctx.beginPath();
    ctx.arc(0, -cell * 0.24, cell * 0.21, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = '#20303c';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * cell * 0.075 + p.face * cell * 0.035, -cell * 0.21, Math.max(1.6, cell * 0.04), 0, Math.PI * 2);
      ctx.fill();
    }
    // The lantern itself, swung ahead of the keeper.
    const lx = p.face * cell * 0.42;
    const ly = cell * 0.08 + Math.sin(p.walk * 1.4) * cell * 0.04;
    ctx.strokeStyle = '#8a6a2f';
    ctx.lineWidth = Math.max(1.6, cell * 0.05);
    ctx.beginPath();
    ctx.moveTo(p.face * cell * 0.16, -cell * 0.02);
    ctx.lineTo(lx, ly - cell * 0.16);
    ctx.stroke();
    const lamp = ctx.createRadialGradient(lx, ly, 1, lx, ly, cell * 0.34);
    lamp.addColorStop(0, 'rgba(255,244,200,1)');
    lamp.addColorStop(0.45, 'rgba(255,190,80,0.9)');
    lamp.addColorStop(1, 'rgba(255,140,40,0.12)');
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(lx, ly, cell * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c431a';
    ctx.lineWidth = Math.max(1.8, cell * 0.055);
    roundRect(lx - cell * 0.13, ly - cell * 0.17, cell * 0.26, cell * 0.34, 3);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawSidebar(state, world) {
    const x = 928;
    panel(x, 82, 328, 252, '🗺  MAP — FILLS AS YOU EXPLORE');
    // Minimap: only explored cells, so it visibly fills during a run.
    const mapX = x + 18;
    const mapY = 118;
    const mapW = 292;
    const mapH = 168;
    const cell = Math.min(mapW / state.cols, mapH / state.rows);
    const ox = mapX + (mapW - cell * state.cols) / 2;
    const oy = mapY + (mapH - cell * state.rows) / 2;
    ctx.fillStyle = '#08141f';
    ctx.fillRect(ox - 4, oy - 4, cell * state.cols + 8, cell * state.rows + 8);
    for (let cy = 0; cy < state.rows; cy++) {
      for (let cx = 0; cx < state.cols; cx++) {
        if (!state.explored.has(cellKey(cx, cy))) continue;
        ctx.fillStyle = isFloor(state.grid, cx, cy) ? '#2b6a80' : '#17452f';
        ctx.fillRect(ox + cx * cell, oy + cy * cell, cell - 0.4, cell - 0.4);
      }
    }
    const dot = (cellX, cellY, color, r = 4) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(ox + (cellX + 0.5) * cell, oy + (cellY + 0.5) * cell, r, 0, Math.PI * 2);
      ctx.fill();
    };
    for (const key of state.keys) {
      if (!key.got && state.explored.has(cellKey(key.x, key.y))) dot(key.x, key.y, PALETTE.gold, 4.5);
    }
    if (state.explored.has(cellKey(state.exit.x, state.exit.y)) || state.keysHeld >= state.level.keys) {
      dot(state.exit.x, state.exit.y, PALETTE.ember, 5.5);
    }
    for (const s of state.sentinels) {
      if (state.explored.has(cellKey(Math.floor(s.x), Math.floor(s.y)))) {
        dot(Math.floor(s.x), Math.floor(s.y), PALETTE.rose, 3.6);
      }
    }
    dot(Math.floor(state.player.x), Math.floor(state.player.y), '#ffffff', 5);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ox + state.player.x * cell, oy + state.player.y * cell, 7.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '700 15px Verdana, sans-serif';
    ctx.fillText(`Explored ${world.mapPercent()}%`, x + 18, 316);
    ctx.fillStyle = PALETTE.parchmentDim;
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText('you · key · exit', x + 196, 316);

    panel(x, 346, 328, 118, '🎯  OBJECTIVE');
    ctx.font = '15px Verdana, sans-serif';
    const rows = [
      [`${state.keysHeld >= state.level.keys ? '✓' : '○'} Sun keys  ${state.keysHeld} / ${state.level.keys}`, PALETTE.gold],
      [`${state.keysHeld >= state.level.keys ? '→' : '○'} Reach the exit gate`, PALETTE.ember],
      [`◆ Gems  ${state.gemsGot} / ${state.level.gems}    👣 Steps ${state.steps}`, PALETTE.teal],
      [`⏱ Used ${formatTime(state.timeUsed)} of ${formatTime(state.level.seconds)}`, PALETTE.parchment],
    ];
    rows.forEach(([text, color], i) => {
      ctx.fillStyle = color;
      ctx.fillText(text, x + 18, 390 + i * 21);
    });

    panel(x, 472, 328, 64, '⚠  DANGER');
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '13.5px Verdana, sans-serif';
    ctx.fillText('Hooded sentinels hunt within 6 cells.', x + 18, 512);
    ctx.fillText('Pale tiles hide thorn traps (-6s). Flare stuns.', x + 18, 530);

    for (const button of BUTTONS) {
      ctx.fillStyle = button.id === 'flare' && state.oil > 0 ? '#3d2c0d' : '#132a3a';
      ctx.strokeStyle = button.id === 'flare' && state.oil > 0 ? PALETTE.gold : PALETTE.panelEdge;
      ctx.lineWidth = 1.5;
      roundRect(button.x, button.y, button.w, button.h, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = '700 14px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 5);
    }
  }

  function drawBottom(state) {
    panel(16, 656, VIEW_W - 32, 52);
    ctx.textAlign = 'left';
    ctx.fillStyle = state.messageTime > 0 ? PALETTE.parchment : PALETTE.parchmentDim;
    ctx.font = '700 16px Verdana, sans-serif';
    const message = state.messageTime > 0
      ? state.message
      : 'WASD / arrows move · Shift sprint · Space dash · F flare · click a corridor to walk there · P pause · H help';
    ctx.fillText(message, 36, 689);
    // Stamina and dash meters on the right.
    const meter = (x, label, value, color) => {
      ctx.fillStyle = PALETTE.parchmentDim;
      ctx.font = '700 11px Verdana, sans-serif';
      ctx.fillText(label, x, 674);
      ctx.fillStyle = '#132a3a';
      roundRect(x, 680, 110, 10, 5);
      ctx.fill();
      ctx.fillStyle = color;
      if (value > 0.02) {
        roundRect(x, 680, 110 * Math.min(1, value), 10, 5);
        ctx.fill();
      }
    };
    meter(972, 'SPRINT', state.stamina, PALETTE.teal);
    meter(1106, 'DASH', 1 - state.dashCooldown / 1.1, PALETTE.gold);
    // Touch pad, bottom-left over the hedge.
    ctx.globalAlpha = 0.5;
    for (const [dx, dy, glyph] of [[0, -1, '▲'], [0, 1, '▼'], [-1, 0, '◀'], [1, 0, '▶']]) {
      const cx = 86 + dx * 38;
      const cy = 618 + dy * 38;
      ctx.fillStyle = '#0d1b26';
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.beginPath();
      ctx.arc(cx, cy, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.parchment;
      ctx.font = '15px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(glyph, cx, cy + 5);
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(state, rect) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(rect.x + p.x * rect.cell, rect.y + p.y * rect.cell, p.size * rect.cell, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - f.age / 1.5);
      ctx.fillStyle = f.color;
      ctx.font = '700 17px Verdana, sans-serif';
      ctx.fillText(f.text, rect.x + f.x * rect.cell, rect.y + f.y * rect.cell);
    }
    ctx.globalAlpha = 1;
  }

  function overlayPanel(w, h) {
    ctx.fillStyle = 'rgba(4, 10, 16, 0.66)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const x = (VIEW_W - w) / 2;
    const y = (VIEW_H - h) / 2;
    ctx.fillStyle = 'rgba(10, 24, 36, 0.97)';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
    return { x, y, w, h };
  }

  function centered(text, y, font, color) {
    ctx.textAlign = 'center';
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, VIEW_W / 2, y);
  }

  function drawScreen(state, screen, best, world) {
    if (screen === SCREEN_PLAY) {
      if (state.bannerTime > 0) {
        ctx.globalAlpha = Math.min(1, state.bannerTime);
        centered(state.banner, 138, '700 34px Georgia, serif', PALETTE.gold);
        ctx.globalAlpha = 1;
      }
      return;
    }
    if (screen === SCREEN_TITLE) {
      const box = overlayPanel(680, 500);
      centered('🏮 Lantern Deep', box.y + 78, '700 54px Georgia, serif', PALETTE.gold);
      centered('Five hedged gardens. Sun keys in the dead ends.', box.y + 118, '17px Verdana, sans-serif', PALETTE.parchment);
      centered('Sentinels on patrol, thorns under pale tiles,', box.y + 144, '17px Verdana, sans-serif', PALETTE.parchment);
      centered('and dusk counting down on every run.', box.y + 170, '17px Verdana, sans-serif', PALETTE.parchment);
      const lines = [
        '🗝  Find every sun key, then reach the exit gate',
        '🗺  Your map fills as you explore — wrong turns cost time',
        '✦  Lantern flare (F) reveals the maze and stuns sentinels',
        '◆  Gems, oil, hearts and hourglasses hide off the path',
        '⌨  WASD / arrows · Shift sprint · Space dash · click to walk',
      ];
      ctx.textAlign = 'left';
      ctx.font = '16px Verdana, sans-serif';
      lines.forEach((line, i) => {
        ctx.fillStyle = PALETTE.parchment;
        ctx.fillText(line, box.x + 72, box.y + 222 + i * 34);
      });
      centered('Press Enter or click to light the lantern', box.y + 430,
        '700 20px Verdana, sans-serif', PALETTE.teal);
      if (best > 0) centered(`Best score ${best.toLocaleString('en-US')}`, box.y + 462,
        '15px Verdana, sans-serif', PALETTE.parchmentDim);
      return;
    }
    if (screen === SCREEN_HELP) {
      const box = overlayPanel(640, 440);
      centered('How to play', box.y + 62, '700 36px Georgia, serif', PALETTE.gold);
      const lines = [
        'Move — WASD, arrow keys, touch pad, swipe, or click a corridor',
        'Sprint — hold Shift (drains the teal meter)',
        'Dash — Space, a short burst on a 1.1 s cooldown',
        'Flare — F spends lantern oil: big reveal + sentinel stun',
        'Pause — P or Esc · Restart level — R · Sound — M',
        '',
        'Keys sit in dead ends; the exit is the farthest cell.',
        'Sentinels chase when within 7 walking cells — break line',
        'of pursuit around corners, or flare them still.',
        'Score: gems 50, keys 250, clear 1000 + time & map bonus.',
      ];
      ctx.textAlign = 'left';
      ctx.font = '16px Verdana, sans-serif';
      ctx.fillStyle = PALETTE.parchment;
      lines.forEach((line, i) => ctx.fillText(line, box.x + 52, box.y + 112 + i * 30));
      centered('Press H or Enter to return', box.y + 404, '700 17px Verdana, sans-serif', PALETTE.teal);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      const box = overlayPanel(460, 240);
      centered('Paused', box.y + 84, '700 40px Georgia, serif', PALETTE.gold);
      centered('The hedge holds its breath.', box.y + 124, '16px Verdana, sans-serif', PALETTE.parchment);
      centered('P / Esc / Enter — resume · R — restart level', box.y + 176,
        '700 16px Verdana, sans-serif', PALETTE.teal);
      return;
    }
    if (screen === SCREEN_CLEAR) {
      const box = overlayPanel(560, 360);
      const last = state.levelIndex >= 4;
      centered(last ? '🌅 Dawn breaks!' : `✓ ${state.level.name} cleared!`,
        box.y + 74, '700 38px Georgia, serif', PALETTE.gold);
      const clear = state.lastClear || { timeBonus: 0, mapBonus: 0 };
      const rows = [
        `Time ${formatTime(state.timeUsed)} · ${formatTime(state.timeLeft)} to spare (+${clear.timeBonus})`,
        `Map explored ${world.mapPercent()}% (+${clear.mapBonus}) · Steps ${state.steps}`,
        `Gems ${state.gemsGot}/${state.level.gems} · Hearts left ${state.hearts}`,
        `Score ${state.score.toLocaleString('en-US')}`,
      ];
      rows.forEach((row, i) => centered(row, box.y + 132 + i * 36,
        '17px Verdana, sans-serif', PALETTE.parchment));
      centered(last ? 'Enter — see your final tally' : 'Enter — next garden',
        box.y + 316, '700 19px Verdana, sans-serif', PALETTE.teal);
      return;
    }
    if (screen === SCREEN_WON) {
      const box = overlayPanel(600, 380);
      centered('🏆 Keeper of the Dawn', box.y + 80, '700 42px Georgia, serif', PALETTE.gold);
      centered('All five gardens crossed before dusk.', box.y + 124, '17px Verdana, sans-serif', PALETTE.parchment);
      centered(`Final score ${state.score.toLocaleString('en-US')}`, box.y + 182,
        '700 26px Verdana, sans-serif', PALETTE.teal);
      centered(`Total time ${formatTime(state.totalTime)} · Best ${Math.max(best, state.score).toLocaleString('en-US')}`,
        box.y + 224, '17px Verdana, sans-serif', PALETTE.parchment);
      centered('Enter — play again with a fresh hedge', box.y + 316,
        '700 19px Verdana, sans-serif', PALETTE.teal);
      return;
    }
    if (screen === SCREEN_OVER) {
      const box = overlayPanel(580, 340);
      centered('🌑 The lantern goes out', box.y + 78, '700 38px Georgia, serif', PALETTE.rose);
      centered(state.overReason || 'The maze keeps its secret this time.',
        box.y + 122, '16px Verdana, sans-serif', PALETTE.parchment);
      centered(`Level ${state.levelIndex + 1} · ${state.level.name} · Map ${world.mapPercent()}% · Steps ${state.steps}`,
        box.y + 172, '16px Verdana, sans-serif', PALETTE.parchment);
      centered(`Score ${state.score.toLocaleString('en-US')} · Best ${Math.max(best, state.score).toLocaleString('en-US')}`,
        box.y + 208, '700 19px Verdana, sans-serif', PALETTE.teal);
      centered('Enter — retry this garden · R — fresh run', box.y + 288,
        '700 18px Verdana, sans-serif', PALETTE.gold);
    }
  }

  return {
    draw(state, screen, best, world) {
      beginFrame(state);
      drawHud(state, world);
      const rect = drawMaze(state);
      drawSidebar(state, world);
      drawBottom(state);
      drawParticles(state, rect);
      drawScreen(state, screen, best, world);
    },
  };
}
