// Skylark Ridge Run — the game loop. Owns the screens (title, play, paused,
// over, done), steps the flight model on a fixed tick, and hands every frame
// to the renderer. Play it with keyboard and mouse; ?shot=start|play|end
// stages one deterministic scene for screenshots instead of playing.

import { FIELD_HEIGHT, FIELD_WIDTH, MISSIONS, STEP } from './config.js';
import { createAudio, crashThud, ringChime, startAudio, updateAudio } from './audio.js';
import { attachInput, createInput, pressed, readSticks, KEYS } from './input.js';
import { createPlane, EVENT_CRASH, EVENT_LANDED, EVENT_RING, landingBonus, stepPlane } from './plane.js';
import { drawFrame } from './render.js';
import { makeCourse, nextRing } from './rings.js';
import { stageShot } from './shots.js';
import { makeTerrain } from './terrain.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

/** Fit the canvas to the window, keeping the game's own 1280x800 frame. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD_WIDTH, window.innerHeight / FIELD_HEIGHT);
  canvas.width = Math.round(FIELD_WIDTH * scale * window.devicePixelRatio);
  canvas.height = Math.round(FIELD_HEIGHT * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(FIELD_WIDTH * scale)}px`;
  canvas.style.height = `${Math.round(FIELD_HEIGHT * scale)}px`;
  ctx.setTransform(canvas.width / FIELD_WIDTH, 0, 0, canvas.height / FIELD_HEIGHT, 0, 0);
}

/** A fresh world for sortie `missionIndex`: terrain, course, plane, audio. */
function createWorld(missionIndex) {
  const mission = MISSIONS[missionIndex];
  const terrain = makeTerrain(mission.seed);
  const course = makeCourse(mission, terrain);
  return {
    missions: MISSIONS,
    missionIndex,
    mission,
    terrain,
    course,
    plane: createPlane(mission),
    screen: 'title',
    message: '',
    messageAge: 99,
    audio: createAudio(),
    best: 0,
  };
}

let world = createWorld(0);
const input = createInput();
attachInput(input, canvas);
fitCanvas();
window.addEventListener('resize', fitCanvas);

function say(text) {
  if (statusEl) statusEl.textContent = text;
}

/** Start the selected sortie: engine on, wheels rolling. */
function launchSortie() {
  world.screen = 'play';
  startAudio(world.audio);
  say(`${world.mission.name}: fly through ${world.course.rings.length} rings, then land on the strip.`);
}

/** Back to the title screen with a fresh plane for the same sortie. */
function resetSortie() {
  const index = world.missionIndex;
  const best = world.best;
  world = createWorld(index);
  world.best = best;
  world.screen = 'title';
}

/** One fixed tick of play: read the sticks, step the plane, ring the bell. */
function tick(dt) {
  const plane = world.plane;
  const sticks = readSticks(input, dt);
  const ring = nextRing(world.course, plane);
  const events = stepPlane(
    plane,
    sticks,
    dt,
    world.mission.wind,
    world.terrain.groundAt(plane.x, plane.z),
    ring,
    ring === null ? world.course.runway : null,
  );
  if (ring !== null && events & EVENT_RING) {
    ring.passed = true;
    world.message = `RING ${plane.ringsPassed} OF ${world.course.rings.length} — +100`;
    world.messageAge = 0;
    ringChime(world.audio);
    say(`Ring ${plane.ringsPassed} of ${world.course.rings.length}. Score ${plane.score}.`);
  }
  if (events & EVENT_CRASH) {
    world.screen = 'over';
    world.message = '';
    crashThud(world.audio);
    say(`Crashed. Score ${plane.score}. Press R to fly again.`);
  }
  if (events & EVENT_LANDED) {
    plane.score += landingBonus(plane);
    world.best = Math.max(world.best, plane.score);
    world.screen = 'done';
    ringChime(world.audio);
    say(`Landed. Total score ${plane.score}. Press R to fly again.`);
  }
  world.messageAge += dt;
  updateAudio(world.audio, plane);
}

let last = performance.now();
let accumulator = 0;

/** The loop: fixed ticks for the physics, one frame of picture per rAF. */
function loop(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (world.screen === 'play') {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      tick(STEP);
      accumulator -= STEP;
      if (world.screen !== 'play') {
        accumulator = 0;
        break;
      }
    }
  }
  handleKeys();
  drawFrame(ctx, world, world.screen);
  requestAnimationFrame(loop);
}

/** Menu keys: pick a sortie, pause, restart. Checked once per frame. */
function handleKeys() {
  if (pressed(input, KEYS.restart) && world.screen !== 'title') {
    resetSortie();
    return;
  }
  if (pressed(input, KEYS.pause) && (world.screen === 'play' || world.screen === 'paused')) {
    world.screen = world.screen === 'play' ? 'paused' : 'play';
    return;
  }
  if (world.screen === 'title') {
    for (let i = 0; i < MISSIONS.length; i += 1) {
      if (input.keys.has(`Digit${i + 1}`) || input.keys.has(`Numpad${i + 1}`)) {
        input.keys.delete(`Digit${i + 1}`);
        input.keys.delete(`Numpad${i + 1}`);
        world = createWorld(i);
        launchSortie();
        return;
      }
    }
    if (pressed(input, KEYS.confirm)) {
      launchSortie();
    }
    return;
  }
  if ((world.screen === 'over' || world.screen === 'done') && pressed(input, KEYS.confirm)) {
    resetSortie();
  }
}

/** Click a sortie card on the title screen to fly it. */
canvas.addEventListener('click', () => {
  if (world.screen !== 'title') return;
  const y = input.pointerY * FIELD_HEIGHT;
  for (let i = 0; i < MISSIONS.length; i += 1) {
    const top = 250 + i * 96 - 34;
    if (y >= top && y <= top + 78 && input.pointerX * FIELD_WIDTH >= FIELD_WIDTH / 2 - 330 && input.pointerX * FIELD_WIDTH <= FIELD_WIDTH / 2 + 330) {
      world = createWorld(i);
      launchSortie();
      return;
    }
  }
});

// A screenshot scene (?shot=start|play|end&seed=1) renders one staged frame
// and stops: the same seed always gives the same picture.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seedIndex = Math.max(0, Math.min(MISSIONS.length - 1, (Number(params.get('seed')) || 1) - 1));
  world = createWorld(seedIndex);
  world.screen = stageShot(shot, world);
  drawFrame(ctx, world, world.screen);
  window.__shotReady = true;
} else {
  requestAnimationFrame(loop);
}
