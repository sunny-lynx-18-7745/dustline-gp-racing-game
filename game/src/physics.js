// Arcade car physics: throttle/brake, speed-proportional steering,
// grip that bleeds lateral slide into dust and tyre marks, sand that
// drags a car off the road, and soft car-to-car bumps.
import { STEP, TRACK_HALF_WIDTH } from './config.js';

export function makeCar(spec, color, name, isPlayer) {
  return {
    spec, color, name, isPlayer: !!isPlayer,
    x: 0, y: 0, heading: 0, speed: 0,
    vx: 0, vy: 0, // velocity components, kept for slide feel
    steer: 0, offTrack: false, drifting: false,
    boost: 0, // seconds of boost left
    lap: 1, checkpoint: 0, trackIndex: 0, progress: 0, passedLast: false,
    raceDist: 0, // total distance along track, for positions
    wrongWay: false, finished: false, finishTime: 0,
    dust: 0, slip: 0,
  };
}

export function stepCar(car, ctrl, track, dt) {
  const s = car.spec;
  const maxSpeed = s.topSpeed * (car.boost > 0 ? 1.35 : 1);
  const onSand = car.offTrack;

  // Longitudinal: throttle, brake/reverse, drag, sand drag. Sand slows
  // a car a lot but never traps it: sand accel still beats sand drag.
  if (ctrl.up) car.speed += s.accel * dt * (onSand ? 0.6 : 1);
  if (ctrl.down) {
    if (car.speed > 8) car.speed -= 260 * dt;
    else car.speed -= 90 * dt; // reverse, capped below
  }
  if (!ctrl.up && !ctrl.down) car.speed -= Math.sign(car.speed) * 42 * dt;
  if (onSand) car.speed -= Math.sign(car.speed) * 55 * dt;
  car.speed -= car.speed * 0.12 * dt;
  if (car.speed > maxSpeed) car.speed = maxSpeed;
  if (car.speed < -70) car.speed = -70;
  if (Math.abs(car.speed) < 2 && !ctrl.up && !ctrl.down) car.speed = 0;

  // Steering: sharper at low speed, handbrake kills grip for a slide.
  const steerInput = (ctrl.left ? -1 : 0) + (ctrl.right ? 1 : 0);
  const grip = s.grip * (ctrl.handbrake ? 0.45 : 1);
  const steerRate = 2.6 * (1 - Math.min(0.55, Math.abs(car.speed) / maxSpeed * 0.55));
  car.steer += (steerInput - car.steer) * Math.min(1, dt * 10);
  car.heading += car.steer * steerRate * dt * Math.sign(car.speed || 1) * (Math.abs(car.speed) > 4 ? 1 : 0);

  // Velocity follows heading, with a lateral slide that grip bleeds off.
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const fwd = car.vx * fx + car.vy * fy;
  const lat = car.vx * -fy + car.vy * fx;
  const newFwd = fwd + (car.speed - fwd) * Math.min(1, dt * 8);
  const latBleed = Math.exp(-dt * (ctrl.handbrake ? 1.6 : 7.5) * grip);
  const newLat = lat * latBleed;
  car.vx = fx * newFwd - fy * newLat;
  car.vy = fy * newFwd + fx * newLat;
  car.slip = Math.abs(newLat);
  car.drifting = Math.abs(newLat) > 26 || (ctrl.handbrake && Math.abs(car.speed) > 60);
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  if (car.boost > 0) car.boost -= dt;

  // Track query: off-track when beyond the asphalt edge.
  const near = track.nearest(car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = near.dist > TRACK_HALF_WIDTH - 4;
  car.progress = near.progress;
  car.dust = car.drifting || car.offTrack ? 1 : Math.max(0, car.dust - dt * 3);
}

// Soft bump: push two overlapping cars apart, swap a little speed.
export function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 26;
  if (d >= min || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  const wa = a.spec.mass / (a.spec.mass + b.spec.mass);
  const wb = 1 - wa;
  a.x -= nx * push * wb * 2; a.y -= ny * push * wb * 2;
  b.x += nx * push * wa * 2; b.y += ny * push * wa * 2;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.96; b.speed = avg * 0.96;
}
