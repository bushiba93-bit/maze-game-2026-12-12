// Deterministic screenshot scenes. Each one plays the real game forward
// with click-to-walk routes (toward a key, across the garden, to the gate)
// so the cover shows a run genuinely in progress: explored map, trail,
// sentinels mid-patrol and a clock that has honestly ticked down.

import { STEP } from './config.js';
import { findPath } from './maze.js';
import { SCREEN_CLEAR, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function walkTo(world, cell, maxSeconds) {
  const state = world.state;
  world.setWaypoint(cell.x, cell.y);
  let elapsed = 0;
  while (state.path.length && elapsed < maxSeconds && !state.over && !state.cleared) {
    const hunterNear = state.sentinels.some((s) =>
      s.stun <= 0 && Math.hypot(s.x - state.player.x, s.y - state.player.y) < 2.6);
    world.step(STEP, { x: 0, y: 0, sprint: true, dash: false, flare: hunterNear && state.oil > 0 });
    elapsed += STEP;
  }
  return elapsed;
}

function idle(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    world.step(STEP, { x: 0, y: 0, sprint: false, dash: false, flare: false });
  }
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'title') {
    walkTo(world, state.keys[0], 6);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Cover: mid-run on level 1, one key in hand, map partly filled,
    // heading for the second key with a sentinel somewhere in frame.
    walkTo(world, state.keys[0], 30);
    const next = state.keys.find((k) => !k.got) || state.exit;
    const path = findPath(state.grid, Math.floor(state.player.x), Math.floor(state.player.y), next.x, next.y);
    if (path.length > 4) walkTo(world, path[Math.floor(path.length * 0.45)], 12);
    state.bannerTime = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'deep') {
    // Level 3, bigger hedge, three sentinels, flare just spent so the
    // lantern pool and the explored map both read at a glance.
    world.loadLevel(2, false);
    state.score = 2450;
    walkTo(world, state.keys[0], 30);
    const next = state.keys.find((k) => !k.got) || state.exit;
    const path = findPath(state.grid, Math.floor(state.player.x), Math.floor(state.player.y), next.x, next.y);
    if (path.length > 4) walkTo(world, path[Math.floor(path.length * 0.5)], 12);
    world.step(STEP, { x: 0, y: 0, sprint: false, dash: false, flare: true });
    idle(world, 0.4);
    state.bannerTime = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'gate') {
    // The moment the last key turns: beacon lit, EXIT OPEN, keeper
    // already moving for the gate with the clock still healthy.
    for (const key of state.keys.slice()) walkTo(world, key, 40);
    const path = findPath(state.grid, Math.floor(state.player.x), Math.floor(state.player.y),
      state.exit.x, state.exit.y);
    if (path.length > 3) walkTo(world, path[Math.max(0, path.length - 4)], 30);
    state.bannerTime = 1.6;
    state.banner = 'The exit gate is open!';
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (const key of state.keys.slice()) walkTo(world, key, 40);
    walkTo(world, state.exit, 40);
    idle(world, 0.3);
    return { screen: SCREEN_CLEAR, best: 3200 };
  }
  walkTo(world, state.keys[0], 6);
  return { screen: SCREEN_PLAY, best: 0 };
}
