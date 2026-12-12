// The run itself: one keeper, one lantern, five hedged gardens. The world
// owns movement and collision, sentinel patrols and chases, thorn traps,
// pickups, the countdown, the explored map and the score. It never draws;
// render.js reads state, main.js feeds it input, shots.js stages it.

import {
  FLARE_RADIUS, LANTERN_RADIUS, LEVELS, MAX_HEARTS, PLAYER_RADIUS,
  PLAYER_SPEED, SCORE, SPRINT_SPEED, START_OIL,
} from './config.js';
import { cellKey, distanceMap, farthestCell, findPath, floorCells, growMaze, isFloor, spreadSpots } from './maze.js';
import { createRandom, hashSeed } from './random.js';

export const EVENT_KEY = 1;
export const EVENT_GEM = 2;
export const EVENT_HURT = 4;
export const EVENT_UNLOCK = 8;
export const EVENT_CLEAR = 16;
export const EVENT_OVER = 32;
export const EVENT_PICKUP = 64;
export const EVENT_FLARE = 128;

export function createWorld(seed) {
  const state = {
    seed,
    levelIndex: 0,
    level: LEVELS[0],
    grid: [],
    cols: 0,
    rows: 0,
    player: { x: 1.5, y: 1.5, vx: 0, vy: 0, face: 1, walk: 0, hurt: 0, invuln: 0 },
    exit: { x: 1, y: 1 },
    keys: [],
    gems: [],
    traps: [],
    pickups: [],
    sentinels: [],
    explored: new Set(),
    trail: [],
    particles: [],
    floaters: [],
    path: [],
    waypoint: null,
    score: 0,
    scoreAtLevelStart: 0,
    hearts: MAX_HEARTS,
    oil: START_OIL,
    keysHeld: 0,
    gemsGot: 0,
    steps: 0,
    lastCell: '',
    timeLeft: 0,
    timeUsed: 0,
    totalTime: 0,
    stamina: 1,
    dashCooldown: 0,
    dashTime: 0,
    flareTime: 0,
    shake: 0,
    banner: '',
    bannerTime: 0,
    message: '',
    messageTime: 0,
    cleared: false,
    over: false,
    overReason: '',
    won: false,
    tick: 0,
  };

  function say(text, seconds = 2.6) {
    state.message = text;
    state.messageTime = seconds;
  }

  function announce(text, seconds = 2.2) {
    state.banner = text;
    state.bannerTime = seconds;
  }

  function burst(x, y, color, count, speed = 2.2) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      state.particles.push({
        x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 0.6,
        life: 0.55 + Math.random() * 0.6, age: 0, color, size: 0.05 + Math.random() * 0.09,
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, age: 0 });
  }

  function loadLevel(index, keepScore) {
    const level = LEVELS[index];
    const rng = createRandom(hashSeed(seed, index));
    state.rng = createRandom(hashSeed(seed, 900 + index));
    state.levelIndex = index;
    state.level = level;
    state.cols = level.cols;
    state.rows = level.rows;
    state.grid = growMaze(level.cols, level.rows, level.braid, rng);
    const start = { x: 1, y: 1 };
    const taken = new Set([cellKey(start.x, start.y)]);
    state.exit = farthestCell(state.grid, start.x, start.y, taken);
    taken.add(cellKey(state.exit.x, state.exit.y));
    state.keys = spreadSpots(state.grid, start, level.keys, taken, rng, true)
      .map((c) => ({ ...c, got: false }));
    state.keys.forEach((k) => taken.add(cellKey(k.x, k.y)));
    const gemSpots = spreadSpots(state.grid, start, level.gems, taken, rng, false);
    state.gems = gemSpots.map((c) => ({ ...c, got: false }));
    state.gems.forEach((g) => taken.add(cellKey(g.x, g.y)));
    const trapSpots = spreadSpots(state.grid, start, level.traps, taken, rng, false);
    state.traps = trapSpots.map((c) => ({ ...c, sprung: 0 }));
    state.traps.forEach((t) => taken.add(cellKey(t.x, t.y)));
    const kinds = ['oil', 'hourglass', 'heart', 'oil'];
    state.pickups = spreadSpots(state.grid, start, 3, taken, rng, true)
      .map((c, i) => ({ ...c, kind: kinds[i % kinds.length], got: false }));
    state.pickups.forEach((p) => taken.add(cellKey(p.x, p.y)));
    const guardSpots = spreadSpots(state.grid, start, level.sentinels, taken, rng, false);
    state.sentinels = guardSpots.map((c, i) => ({
      x: c.x + 0.5, y: c.y + 0.5, home: c, path: [], repath: i * 0.13,
      stun: 0, chase: false, walk: Math.random() * 6, face: 1,
    }));
    state.player = { x: 1.5, y: 1.5, vx: 0, vy: 0, face: 1, walk: 0, hurt: 0, invuln: 0 };
    state.explored = new Set();
    state.trail = [];
    state.particles = [];
    state.floaters = [];
    state.path = [];
    state.waypoint = null;
    if (!keepScore) state.score = 0;
    state.scoreAtLevelStart = state.score;
    state.hearts = MAX_HEARTS;
    state.oil = START_OIL;
    state.keysHeld = 0;
    state.gemsGot = 0;
    state.steps = 0;
    state.lastCell = cellKey(1, 1);
    state.timeLeft = level.seconds;
    state.timeUsed = 0;
    state.stamina = 1;
    state.dashCooldown = 0;
    state.dashTime = 0;
    state.flareTime = 0;
    state.shake = 0;
    state.cleared = false;
    state.over = false;
    state.overReason = '';
    reveal(LANTERN_RADIUS);
    announce(`Level ${index + 1} · ${level.name}`);
    say(`Find ${level.keys} sun keys, then reach the exit gate.`);
  }

  function reveal(radius) {
    const px = Math.floor(state.player.x);
    const py = Math.floor(state.player.y);
    const r = Math.ceil(radius);
    for (let y = py - r; y <= py + r; y++) {
      for (let x = px - r; x <= px + r; x++) {
        if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) continue;
        const dx = x + 0.5 - state.player.x;
        const dy = y + 0.5 - state.player.y;
        if (dx * dx + dy * dy <= radius * radius) state.explored.add(cellKey(x, y));
      }
    }
  }

  function mapPercent() {
    const total = floorCells(state.grid).length;
    let seen = 0;
    for (const key of state.explored) {
      const [x, y] = key.split(',').map(Number);
      if (isFloor(state.grid, x, y)) seen++;
    }
    return total ? Math.round((seen / total) * 100) : 0;
  }

  function collides(x, y) {
    const r = PLAYER_RADIUS;
    const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    return corners.some(([cx, cy]) => !isFloor(state.grid, Math.floor(cx), Math.floor(cy)));
  }

  function movePlayer(dt, input) {
    const p = state.player;
    let mx = input.x;
    let my = input.y;
    if (mx || my) {
      state.path = [];
      state.waypoint = null;
    } else if (state.path.length) {
      const target = state.path[0];
      const dx = target.x + 0.5 - p.x;
      const dy = target.y + 0.5 - p.y;
      if (Math.hypot(dx, dy) < 0.09) state.path.shift();
      else { mx = dx; my = dy; }
    }
    const length = Math.hypot(mx, my);
    const sprinting = input.sprint && state.stamina > 0.02 && length > 0;
    if (sprinting) state.stamina = Math.max(0, state.stamina - dt * 0.34);
    else state.stamina = Math.min(1, state.stamina + dt * 0.22);
    let speed = sprinting ? SPRINT_SPEED : PLAYER_SPEED;
    if (state.dashTime > 0) speed *= 1.85;
    if (length > 0) {
      mx /= length;
      my /= length;
      p.face = mx < -0.1 ? -1 : mx > 0.1 ? 1 : p.face;
      p.walk += dt * speed * 2.4;
      const nx = p.x + mx * speed * dt;
      if (!collides(nx, p.y)) p.x = nx;
      const ny = p.y + my * speed * dt;
      if (!collides(p.x, ny)) p.y = ny;
      p.vx = mx * speed;
      p.vy = my * speed;
    } else {
      p.vx = 0;
      p.vy = 0;
    }
    const cell = cellKey(Math.floor(p.x), Math.floor(p.y));
    if (cell !== state.lastCell) {
      state.lastCell = cell;
      state.steps++;
      state.trail.push({ x: p.x, y: p.y, age: 0 });
      if (state.trail.length > 90) state.trail.shift();
    }
  }

  function hurt(sourceX, sourceY) {
    const p = state.player;
    if (p.invuln > 0 || state.over || state.cleared) return 0;
    state.hearts--;
    p.invuln = 2.0;
    p.hurt = 0.45;
    state.shake = 0.55;
    burst(p.x, p.y, '#ff5d73', 16, 2.6);
    const dx = p.x - sourceX;
    const dy = p.y - sourceY;
    const len = Math.hypot(dx, dy) || 1;
    const nx = p.x + (dx / len) * 0.55;
    const ny = p.y + (dy / len) * 0.55;
    if (!collides(nx, p.y)) p.x = nx;
    if (!collides(p.x, ny)) p.y = ny;
    if (state.hearts <= 0) {
      state.over = true;
      state.overReason = 'The sentinels snuffed your lantern.';
      return EVENT_HURT | EVENT_OVER;
    }
    say(state.hearts === 1 ? 'One heart left — flare (F) stuns sentinels!' : 'Caught! A heart is lost.');
    return EVENT_HURT;
  }

  function moveSentinels(dt) {
    let events = 0;
    const p = state.player;
    const pcx = Math.floor(p.x);
    const pcy = Math.floor(p.y);
    const dist = distanceMap(state.grid, pcx, pcy);
    for (const s of state.sentinels) {
      if (s.stun > 0) { s.stun -= dt; continue; }
      const scx = Math.floor(s.x);
      const scy = Math.floor(s.y);
      const walkingDist = dist[scy] ? dist[scy][scx] : Infinity;
      s.chase = walkingDist <= 6;
      s.repath -= dt;
      if (s.repath <= 0) {
        s.repath = 0.45;
        if (s.chase) {
          s.path = findPath(state.grid, scx, scy, pcx, pcy);
        } else if (!s.path.length) {
          const cells = floorCells(state.grid);
          const far = cells.filter((c) => Math.abs(c.x - scx) + Math.abs(c.y - scy) > 7);
          const target = far.length ? far[Math.floor(state.rng.next() * far.length)] : s.home;
          s.path = findPath(state.grid, scx, scy, target.x, target.y);
        }
      }
      const speed = s.chase ? 1.95 + state.levelIndex * 0.12 : 1.35;
      if (s.path.length) {
        const target = s.path[0];
        const dx = target.x + 0.5 - s.x;
        const dy = target.y + 0.5 - s.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.08) s.path.shift();
        else {
          s.x += (dx / len) * speed * dt;
          s.y += (dy / len) * speed * dt;
          s.face = dx < 0 ? -1 : 1;
          s.walk += dt * speed * 2.6;
        }
      }
      if (Math.hypot(s.x - p.x, s.y - p.y) < 0.52) {
        const before = state.hearts;
        events |= hurt(s.x, s.y);
        if (state.hearts < before) s.stun = 2.2; // the sentinel recoils from the lantern
      }
    }
    return events;
  }

  function collect() {
    let events = 0;
    const p = state.player;
    const near = (item, r = 0.55) => Math.hypot(item.x + 0.5 - p.x, item.y + 0.5 - p.y) < r;
    for (const key of state.keys) {
      if (!key.got && near(key)) {
        key.got = true;
        state.keysHeld++;
        state.score += SCORE.key;
        burst(key.x + 0.5, key.y + 0.5, '#ffc94d', 22, 2.4);
        floater(key.x + 0.5, key.y, `Sun key ${state.keysHeld}/${state.level.keys}  +${SCORE.key}`, '#ffc94d');
        if (state.keysHeld >= state.level.keys) {
          events |= EVENT_UNLOCK;
          announce('The exit gate is open!');
          say('Follow the gold beacon to the gate.');
        } else {
          say(`Sun key found — ${state.level.keys - state.keysHeld} to go.`);
        }
        events |= EVENT_KEY;
      }
    }
    for (const gem of state.gems) {
      if (!gem.got && near(gem, 0.5)) {
        gem.got = true;
        state.gemsGot++;
        state.score += SCORE.gem;
        burst(gem.x + 0.5, gem.y + 0.5, '#35d0ba', 10, 1.7);
        floater(gem.x + 0.5, gem.y, `+${SCORE.gem}`, '#35d0ba');
        events |= EVENT_GEM;
      }
    }
    for (const item of state.pickups) {
      if (!item.got && near(item)) {
        item.got = true;
        if (item.kind === 'oil') {
          state.oil++;
          state.score += SCORE.oil;
          floater(item.x + 0.5, item.y, 'Lantern oil +1 flare', '#ff8a3d');
        } else if (item.kind === 'hourglass') {
          state.timeLeft = Math.min(state.level.seconds, state.timeLeft + 25);
          state.score += SCORE.hourglass;
          floater(item.x + 0.5, item.y, '+25 seconds', '#b18cff');
        } else {
          state.hearts = Math.min(MAX_HEARTS, state.hearts + 1);
          state.score += SCORE.heart;
          floater(item.x + 0.5, item.y, 'Heart restored', '#ff5d73');
        }
        burst(item.x + 0.5, item.y + 0.5, '#f4e3b2', 12, 1.8);
        events |= EVENT_PICKUP;
      }
    }
    for (const trap of state.traps) {
      trap.sprung = Math.max(0, trap.sprung - 0.016);
      trap.cooldown = Math.max(0, (trap.cooldown || 0) - 0.016);
      if (near(trap, 0.42) && trap.cooldown <= 0) {
        // Thorns do not wound: they tangle the keeper and steal light.
        trap.sprung = 1;
        trap.cooldown = 4;
        state.timeLeft = Math.max(0, state.timeLeft - 6);
        state.shake = Math.max(state.shake, 0.3);
        burst(trap.x + 0.5, trap.y + 0.5, '#9fe870', 14, 2.2);
        floater(trap.x + 0.5, trap.y, 'Thorns! -6s', '#9fe870');
        say('Thorn trap — six seconds of light lost. Pale tiles warn you.');
        events |= EVENT_HURT;
      }
    }
    if (near(state.exit, 0.6)) {
      if (state.keysHeld >= state.level.keys) {
        state.cleared = true;
        const timeBonus = Math.round(state.timeLeft) * SCORE.perSecondLeft;
        const mapBonus = mapPercent() * SCORE.perMapPercent;
        state.score += SCORE.level + timeBonus + mapBonus;
        state.lastClear = { timeBonus, mapBonus };
        burst(state.exit.x + 0.5, state.exit.y + 0.5, '#ffc94d', 46, 3.4);
        events |= EVENT_CLEAR;
      } else if (!state.gateWarned || state.tick - state.gateWarned > 180) {
        state.gateWarned = state.tick;
        say(`The gate needs ${state.level.keys - state.keysHeld} more sun key(s).`);
      }
    }
    return events;
  }

  function step(dt, input) {
    state.tick++;
    state.bannerTime = Math.max(0, state.bannerTime - dt);
    state.messageTime = Math.max(0, state.messageTime - dt);
    state.shake = Math.max(0, state.shake - dt * 1.8);
    state.dashCooldown = Math.max(0, state.dashCooldown - dt);
    state.dashTime = Math.max(0, state.dashTime - dt);
    state.flareTime = Math.max(0, state.flareTime - dt);
    state.player.invuln = Math.max(0, state.player.invuln - dt);
    state.player.hurt = Math.max(0, state.player.hurt - dt);
    for (const particle of state.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += dt * 1.4;
    }
    state.particles = state.particles.filter((p) => p.age < p.life);
    for (const f of state.floaters) { f.age += dt; f.y -= dt * 0.55; }
    state.floaters = state.floaters.filter((f) => f.age < 1.5);
    for (const t of state.trail) t.age += dt;
    if (state.over || state.cleared) return 0;

    let events = 0;
    if (input.dash && state.dashCooldown <= 0 && (input.x || input.y || state.path.length)) {
      state.dashTime = 0.22;
      state.dashCooldown = 1.1;
      burst(state.player.x, state.player.y, '#f4e3b2', 8, 1.2);
    }
    if (input.flare && state.oil > 0) {
      state.oil--;
      state.flareTime = 2.4;
      reveal(FLARE_RADIUS);
      for (const s of state.sentinels) {
        if (Math.hypot(s.x - state.player.x, s.y - state.player.y) < 4.5) s.stun = 2.6;
      }
      burst(state.player.x, state.player.y, '#ffc94d', 34, 3.6);
      say('Lantern flare! Nearby sentinels are stunned, the map blooms.');
      events |= EVENT_FLARE;
    } else if (input.flare && state.oil <= 0) {
      say('No lantern oil left — find an orange flask.');
    }

    movePlayer(dt, input);
    reveal(state.flareTime > 0 ? FLARE_RADIUS : LANTERN_RADIUS);
    events |= moveSentinels(dt);
    events |= collect();

    state.timeUsed += dt;
    state.totalTime += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0 && !state.cleared) {
      state.timeLeft = 0;
      state.over = true;
      state.overReason = 'Dusk fell and the hedge closed over the path.';
      events |= EVENT_OVER;
    }
    if (state.timeLeft <= 30 && state.timeLeft + dt > 30) say('Thirty seconds of light left!');
    return events;
  }

  function setWaypoint(cellX, cellY) {
    if (!isFloor(state.grid, cellX, cellY)) return false;
    const path = findPath(
      state.grid,
      Math.floor(state.player.x), Math.floor(state.player.y),
      cellX, cellY,
    );
    if (!path.length) return false;
    state.path = path;
    state.waypoint = { x: cellX, y: cellY };
    return true;
  }

  loadLevel(0, false);
  return {
    state,
    step,
    setWaypoint,
    mapPercent,
    reveal,
    burst,
    say,
    announce,
    restartRun() {
      state.totalTime = 0;
      state.won = false;
      loadLevel(0, false);
    },
    retryLevel() {
      state.score = state.scoreAtLevelStart;
      loadLevel(state.levelIndex, true);
      state.score = state.scoreAtLevelStart;
    },
    nextLevel() {
      if (state.levelIndex + 1 >= LEVELS.length) {
        state.won = true;
        return false;
      }
      loadLevel(state.levelIndex + 1, true);
      return true;
    },
    loadLevel,
  };
}
