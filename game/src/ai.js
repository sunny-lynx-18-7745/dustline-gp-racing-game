// Rival pilots: chase a point on the racing line, brake for corners
// by curvature ahead, and rubber-band gently so the pack stays close.
import { STEP } from './config.js';

export function driveAI(car, rival, track, player, dt) {
  const top = car.spec.topSpeed * rival.skill;
  const ahead = 26 + Math.abs(car.speed) * 0.22;
  const look = Math.round(ahead / (track.length / track.count));
  const [tx, ty] = track.racingPoint(car.trackIndex, look);
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let dh = want - car.heading;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;

  // Rubber-band: a rival behind the player gains a little pace, one
  // ahead loses a little, so the field never strings out.
  let pace = top;
  if (player && !player.finished) {
    const gap = player.raceDist - car.raceDist;
    if (gap > 300) pace *= 1.06;
    else if (gap < -300) pace *= 0.94;
  }

  const cornerSpeed = track.targetSpeed(car.trackIndex, 60, pace);
  const wantSpeed = Math.min(pace, cornerSpeed);
  const ctrl = { up: false, down: false, left: false, right: false, handbrake: false };
  if (car.speed < wantSpeed) ctrl.up = true;
  else if (car.speed > wantSpeed + 12) ctrl.down = true;
  const steerDead = 0.06;
  if (dh > steerDead) ctrl.right = true;
  else if (dh < -steerDead) ctrl.left = true;
  // Nerve: bolder rivals hold the throttle into a corner they cannot make.
  if (Math.abs(dh) > 0.9 && car.speed > wantSpeed * rival.nerve) ctrl.down = true;
  return ctrl;
}
