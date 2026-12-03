// Copper Hook track: closed Catmull-Rom spline through the control
// points, sampled densely; progress, checkpoints, racing line and the
// distance-to-track query the physics and AI both use.
import { CONTROL_POINTS, TRACK_HALF_WIDTH } from './config.js';

const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export class Track {
  constructor() {
    const pts = CONTROL_POINTS;
    const n = pts.length;
    this.points = [];
    this.cum = [0];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      const segs = Math.max(8, Math.round(SAMPLES / n));
      for (let s = 0; s < segs; s++) {
        const t = s / segs;
        this.points.push([
          catmullRom(p0[0], p1[0], p2[0], p3[0], t),
          catmullRom(p0[1], p1[1], p2[1], p3[1], t),
        ]);
      }
    }
    this.count = this.points.length;
    for (let i = 1; i <= this.count; i++) {
      const a = this.points[i - 1];
      const b = this.points[i % this.count];
      this.cum.push(this.cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.length = this.cum[this.count];
    // Heading + curvature per sample, for the racing line and braking.
    this.headings = new Float32Array(this.count);
    this.curv = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) {
      const a = this.points[(i - 1 + this.count) % this.count];
      const b = this.points[(i + 1) % this.count];
      this.headings[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
      let dh = this.headings[(i + 2) % this.count] - this.headings[(i - 2 + this.count) % this.count];
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      this.curv[i] = dh;
    }
    // Checkpoint every ~1/24th of the lap; start/finish is index 0.
    this.checkpointEvery = Math.floor(this.count / 24);
    this.checkpointCount = 24;
  }

  pointAt(i) {
    return this.points[((i % this.count) + this.count) % this.count];
  }

  headingAt(i) {
    return this.headings[((i % this.count) + this.count) % this.count];
  }

  progressAt(i) {
    const j = ((i % this.count) + this.count) % this.count;
    return this.cum[j] / this.length;
  }

  // Racing line: pull toward the inside of each corner (curvature
  // sign tells which side is inside), capped so the line stays on road.
  racingPoint(i, lookAhead = 0) {
    const j = ((i + lookAhead) % this.count + this.count) % this.count;
    const p = this.points[j];
    const h = this.headings[j];
    const off = Math.max(-26, Math.min(26, -this.curv[j] * 900));
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    return [p[0] + nx * off, p[1] + ny * off];
  }

  // Nearest sample index to (x, y) + signed lateral offset (positive =
  // left of travel direction) + distance from centreline. Scans a
  // window around a hint index first; falls back to a full scan.
  nearest(x, y, hint = 0) {
    let best = hint;
    let bestD = Infinity;
    const win = 40;
    for (let k = -win; k <= win; k++) {
      const i = ((hint + k) % this.count + this.count) % this.count;
      const p = this.points[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (bestD > TRACK_HALF_WIDTH * TRACK_HALF_WIDTH * 4) {
      for (let i = 0; i < this.count; i += 2) {
        const p = this.points[i];
        const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    const p = this.points[best];
    const h = this.headings[best];
    const dx = x - p[0];
    const dy = y - p[1];
    const lateral = dx * -Math.sin(h) + dy * Math.cos(h);
    return { index: best, dist: Math.sqrt(bestD), lateral, progress: this.cum[best] / this.length };
  }

  // Speed a car should target this far ahead, from curvature.
  targetSpeed(i, lookAhead, baseTop) {
    let worst = 0;
    for (let k = 0; k < lookAhead; k += 4) {
      const c = Math.abs(this.curv[((i + k) % this.count + this.count) % this.count]);
      if (c > worst) worst = c;
    }
    // Curvature ~0.05 rad/sample is a hairpin: slow to ~95 px/s.
    const corner = 95 + (1 - Math.min(1, worst / 0.055)) * (baseTop - 95);
    return corner;
  }

  startPoint() { return this.points[0]; }
  startHeading() { return this.headings[0]; }
}
