// DUSTLINE GP boot: fixed-step 60 Hz loop, canvas scaling, title /
// select / race / result flow, and the deterministic ?shot= mode.
import { FIELD_W, FIELD_H, STEP, CAR_TYPES } from './config.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { AudioSynth } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotKind = params.get('shot');
const seed = Number(params.get('seed') || 1);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD_W, window.innerHeight / FIELD_H);
  canvas.style.width = `${Math.floor(FIELD_W * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD_H * scale)}px`;
  canvas.width = FIELD_W;
  canvas.height = FIELD_H;
}

let world;
let renderer;
let input;
let audio;
let cameraMode = 'follow';

function boot() {
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  input = new Input();
  audio = new AudioSynth();
  if (shotKind) {
    const staged = stageShot(shotKind, seed);
    world = staged.world;
    cameraMode = staged.camera;
    renderer = new Renderer(canvas);
    renderer.updateCamera(world, cameraMode === 'wide' ? 'cover' : 'race');
    renderer.draw(world);
    window.__shotReady = true;
    return;
  }
  world = new World(seed);
  renderer = new Renderer(canvas);
  let acc = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      tick();
      acc -= STEP;
    }
    renderer.updateCamera(world, 'race');
    renderer.draw(world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function tick() {
  // Global keys.
  if (input.take('KeyM')) world.muted = audio.toggleMute();
  if (input.take('KeyP') && world.mode === 'race') {
    world.paused = !world.paused;
  }
  if (world.paused) return;
  if (world.mode === 'title' || world.mode === 'select') {
    const types = ['comet', 'mule', 'tortoise'];
    const i = types.indexOf(world.selected);
    if (input.take('ArrowLeft') || input.take('KeyA')) {
      world.selected = types[(i + 2) % 3];
    }
    if (input.take('ArrowRight') || input.take('KeyD')) {
      world.selected = types[(i + 1) % 3];
    }
    if (input.takeClick()) {
      const mx = input.mouse.x;
      const my = input.mouse.y;
      types.forEach((t, j) => {
        const x = 250 + j * 260;
        if (mx >= x && mx <= x + 230 && my >= 250 && my <= 580) {
          world.selected = t;
          world.mode = 'select';
        }
      });
      if (my >= 610 && my <= 670) world.mode = 'select';
    }
    if (input.take('Enter') || input.take('Space')) {
      world.buildGrid();
      world.mode = 'select';
      world.startRace();
    }
    return;
  }
  if (world.mode === 'result') {
    if (input.take('Enter') || input.take('Space') || input.takeClick()) {
      world.buildGrid();
      world.startRace();
    }
    return;
  }
  // Race.
  audio.ensure();
  audio.setSpeed(world.player.speed, world.player.spec.topSpeed);
  world.update(input, STEP);
  const p = world.player;
  if (p.boost > 0 && !p._boostSounded) { audio.boost(); p._boostSounded = true; }
  if (p.boost <= 0) p._boostSounded = false;
  if (world.finished && world.mode === 'race') audio.finish();
  statusEl.textContent = `Lap ${Math.min(p.lap, 3)} of 3, position ${world.positionOf(p)} of 6, ${Math.round(Math.abs(p.speed) * 1.9)} km/h.`;
}

boot();
