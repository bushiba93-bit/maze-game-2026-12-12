// Boot and the one loop: input every frame, the world in fixed 1/60 s
// steps, the renderer painting whatever state the run is in. Screens:
// title, play, pause, help, level clear, game over and the dawn tally.
// ?seed=N grows a fixed hedge; ?shot=play|deep|gate|end stages a scene
// for screenshots and sets window.__shotReady when it has painted.

import { BEST_KEY, STEP } from './config.js';
import { createWorld, EVENT_CLEAR, EVENT_FLARE, EVENT_GEM, EVENT_HURT, EVENT_KEY, EVENT_OVER, EVENT_PICKUP, EVENT_UNLOCK } from './world.js';
import { ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { BUTTONS, createRenderer, mazeRect, SCREEN_CLEAR, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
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
    // Storage can be off; the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let helpFrom = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function noteScore() {
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  const input = createInput(canvas, (point, kind) => {
    audio.unlock();
    if (kind === 'down') {
      for (const button of BUTTONS) {
        if (point.x >= button.x && point.x <= button.x + button.w &&
            point.y >= button.y && point.y <= button.y + button.h) {
          audio.click();
          if (button.id === 'flare') pendingFlare = true;
          if (button.id === 'pause') input.queueConfirm(), togglePause();
          if (button.id === 'mute') announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
          if (button.id === 'restart') restartLevel();
          return true;
        }
      }
      return false;
    }
    // A click: confirm on menu screens, walk there during play.
    if (screen !== SCREEN_PLAY) {
      input.queueConfirm();
      return true;
    }
    const rect = mazeRect(world.state);
    const cellX = Math.floor((point.x - rect.x) / rect.cell);
    const cellY = Math.floor((point.y - rect.y) / rect.cell);
    if (world.setWaypoint(cellX, cellY)) {
      audio.click();
      announce('Walking to the marked corridor.');
    }
    return true;
  });

  let pendingFlare = false;

  function togglePause() {
    if (screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function restartLevel() {
    world.retryLevel();
    screen = SCREEN_PLAY;
    announce(`Level ${world.state.levelIndex + 1} restarted.`);
  }

  function confirm() {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      world.restartRun();
      screen = SCREEN_PLAY;
      announce('Level 1. Find the sun keys.');
    } else if (screen === SCREEN_HELP) {
      screen = helpFrom;
    } else if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
    } else if (screen === SCREEN_CLEAR) {
      if (world.nextLevel()) {
        screen = SCREEN_PLAY;
        announce(`Level ${world.state.levelIndex + 1}. ${world.state.level.name}.`);
      } else {
        screen = SCREEN_WON;
        noteScore();
      }
    } else if (screen === SCREEN_OVER) {
      restartLevel();
    } else if (screen === SCREEN_WON) {
      world.restartRun();
      screen = SCREEN_PLAY;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (!actions) return;
    audio.unlock();
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    if (actions & ACTION_HELP) {
      if (screen === SCREEN_HELP) screen = helpFrom;
      else if (screen === SCREEN_PLAY || screen === SCREEN_TITLE || screen === SCREEN_PAUSED) {
        helpFrom = screen;
        screen = SCREEN_HELP;
      }
    }
    if (actions & ACTION_RESTART) {
      if (screen === SCREEN_OVER || screen === SCREEN_WON || screen === SCREEN_TITLE) {
        world.restartRun();
        screen = SCREEN_PLAY;
      } else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_CLEAR) {
        restartLevel();
      }
    }
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      togglePause();
    } else if (actions & ACTION_CONFIRM) {
      confirm();
    }
  }

  function react(events) {
    if (events & EVENT_GEM) audio.gem();
    if (events & EVENT_KEY) audio.key();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_FLARE) audio.flare();
    if (events & EVENT_UNLOCK) audio.unlock();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_CLEAR) {
      audio.clear();
      noteScore();
      screen = SCREEN_CLEAR;
      announce(`Level cleared. Score ${world.state.score}.`);
    }
    if (events & EVENT_OVER) {
      audio.over();
      noteScore();
      screen = SCREEN_OVER;
      announce(`Game over. ${world.state.overReason}`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const vector = input.vector();
        if (pendingFlare) {
          vector.flare = true;
          pendingFlare = false;
        }
        react(world.step(STEP, vector));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      input.vector();
    }
    renderer.draw(world.state, screen, best, world);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Deep. Press Enter or click to start. H for help.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
