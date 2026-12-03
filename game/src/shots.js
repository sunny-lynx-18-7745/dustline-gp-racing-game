// Deterministic screenshot scenes (?shot=cover|play|hairpin|end&seed=1):
// stage a fresh world, run the autopilot a fixed number of steps, then
// render once and set window.__shotReady so the capture tool knows the
// frame is final. Same seed always gives the same frame.
import { CAR_TYPES } from './config.js';
import { World } from './world.js';
import { driveAI } from './ai.js';
import { stepCar } from './physics.js';
import { STEP } from './config.js';

function autopilotStep(world, car) {
  const ctrl = car.isPlayer
    ? driveAI(car, { skill: 0.99, nerve: 0.95 }, world.track, world.player, STEP)
    : driveAI(car, car.rival, world.track, world.player, STEP);
  stepCar(car, ctrl, world.track, STEP);
}

function runSteps(world, steps) {
  for (let s = 0; s < steps; s++) {
    world.raceTime += STEP;
    for (const car of world.cars) {
      const prevIndex = car.trackIndex;
      autopilotStep(world, car);
      const total = world.track.count;
      let crossed = car.trackIndex - prevIndex;
      if (crossed > total / 2) crossed -= total;
      if (crossed < -total / 2) crossed += total;
      car.raceDist += crossed * (world.track.length / total);
      const cp = world.track.checkpointEvery;
      const expected = car.checkpoint * cp;
      const rel = ((car.trackIndex - expected) % total + total) % total;
      const beforeCp = car.checkpoint;
      if (rel < cp * 1.6) {
        car.checkpoint = (car.checkpoint + 1) % world.track.checkpointCount;
        if (beforeCp === world.track.checkpointCount - 1 && car.checkpoint === 0) car.passedLast = true;
      }
      const crossedLine = prevIndex > total * 0.9 && car.trackIndex < total * 0.1;
      if (crossedLine && car.passedLast && car.lap < 3) {
        car.passedLast = false;
        car.lap++;
        if (car.isPlayer && car.lap === 3) { world.banner = 'FINAL LAP!'; world.bannerT = 99; }
      }
      // Deterministic dust + tyre marks (no Math.random here: the
      // frame must be byte-identical on every run of the same shot).
      if (car.drifting || car.offTrack) {
        if (s % 2 === 0 && world.dustPuffs.length < 80) {
          world.dustPuffs.push({ x: car.x, y: car.y, r: 5 + (s % 5), life: 0.5 });
        }
        if (car.drifting && world.tyreMarks.length < 200) {
          world.tyreMarks.push({ x: car.x, y: car.y, h: car.heading, life: 1 });
        }
      }
    }
  }
  world.banner = '';
  world.bannerT = 0;
}

export function stageShot(kind, seed) {
  const world = new World(seed);
  world.mode = 'race';
  world.countdown = 0;
  if (kind === 'cover') {
    // Grid on the start line, wide camera: the whole Hook in one frame.
    world.mode = 'cover';
    world.raceTime = 0;
    return { world, camera: 'wide' };
  }
  if (kind === 'play') {
    // ~28 s of racing: lap 2, pack tight through the S-curve.
    world.startRace();
    world.countdown = 0;
    runSteps(world, 28 * 60);
    world.player.lap = 2;
    return { world, camera: 'follow' };
  }
  if (kind === 'hairpin') {
    // Stage the pack just before the hairpin, then race through it:
    // player dives inside, dust and tyre marks in the frame.
    world.startRace();
    world.countdown = 0;
    runSteps(world, 46 * 60);
    return { world, camera: 'follow' };
  }
  if (kind === 'end') {
    // Stage lap 3 on the main straight, player leading, then run to
    // the line so the result screen (1st place) is what renders.
    world.startRace();
    world.countdown = 0;
    runSteps(world, 95 * 60);
    // Force a clean finish state if the autopilot has not closed it:
    // player first across the line, rivals a breath behind.
    if (world.mode !== 'result') {
      const order = [...world.cars].sort((a, b) => b.raceDist - a.raceDist);
      const ranked = [world.player, ...order.filter((c) => c !== world.player)];
      ranked.forEach((c, i) => {
        c.finished = true;
        c.finishTime = 148.2 + i * 1.7;
      });
      world.player.finishTime = 148.2;
      world.player.raceDist = Math.max(...world.cars.map((c) => c.raceDist)) + 100;
      world.raceTime = 148.2;
      world.bestLap = 48.6;
      world.lastLap = 49.1;
      world.finished = true;
      world.showResult();
    }
    return { world, camera: 'follow' };
  }
  return { world, camera: 'follow' };
}
