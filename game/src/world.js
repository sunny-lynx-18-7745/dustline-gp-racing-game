// Race state: modes, grid, laps via checkpoints, positions, boost
// pads, wrong-way flag, timer and the result table.
import {
  LAPS, TRACK_HALF_WIDTH, BOOST_PADS, CAR_TYPES, RIVALS, PLAYER_COLOR,
} from './config.js';
import { makeCar, stepCar, collide } from './physics.js';
import { driveAI } from './ai.js';
import { Track } from './track.js';

export class World {
  constructor(seed = 1) {
    this.track = new Track();
    this.boostPads = BOOST_PADS;
    this.seed = seed;
    this.mode = 'title'; // title | select | race | result
    this.selected = 'mule';
    this.cars = [];
    this.time = 0;
    this.raceTime = 0;
    this.countdown = 0;
    this.banner = '';
    this.bannerT = 0;
    this.bestLap = null;
    this.lastLap = null;
    this.lapStart = 0;
    this.player = null;
    this.finished = false;
    this.result = null;
    this.tyreMarks = [];
    this.dustPuffs = [];
    this.muted = false;
    this.buildGrid();
  }

  buildGrid() {
    const t = this.track;
    const specs = ['comet', 'mule', 'tortoise'];
    const grid = [
      { type: this.selected, color: PLAYER_COLOR, name: 'YOU', player: true },
      ...RIVALS.map((r) => ({ type: r.type, color: r.color, name: r.name, player: false, rival: r })),
    ];
    // Stagger the grid along the track itself (a few samples behind
    // the start line, two abreast) so every car starts on asphalt.
    this.cars = grid.map((g, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2 === 0 ? -1 : 1;
      const idx = (((t.count - 14 - row * 16) % t.count) + t.count) % t.count;
      const pt = t.pointAt(idx);
      const h = t.headingAt(idx);
      const nx = -Math.sin(h);
      const ny = Math.cos(h);
      const car = makeCar(CAR_TYPES[g.type], g.color, g.name, g.player);
      car.x = pt[0] + nx * col * 24;
      car.y = pt[1] + ny * col * 24;
      car.heading = h;
      car.trackIndex = idx;
      car.rival = g.rival || null;
      return car;
    });
    this.player = this.cars[0];
  }

  startRace() {
    this.mode = 'race';
    this.raceTime = 0;
    this.countdown = 3.2;
    this.lapStart = 0;
    this.bestLap = null;
    this.lastLap = null;
    this.finished = false;
    this.result = null;
    this.banner = 'LIGHTS OUT!';
    this.bannerT = 1.4;
    for (const c of this.cars) {
      c.speed = 0; c.vx = 0; c.vy = 0;
      c.lap = 1; c.checkpoint = 0; c.raceDist = 0; c.passedLast = false;
      c.finished = false; c.finishTime = 0;
    }
  }

  resetPlayerToTrack() {
    const p = this.player;
    const pt = this.track.pointAt(p.trackIndex);
    const h = this.track.headingAt(p.trackIndex);
    p.x = pt[0]; p.y = pt[1];
    p.heading = h; p.speed = 0; p.vx = 0; p.vy = 0;
  }

  positionOf(car) {
    let rank = 1;
    for (const c of this.cars) {
      if (c === car) continue;
      if (c.raceDist > car.raceDist) rank++;
    }
    return rank;
  }

  update(input, dt) {
    this.time += dt;
    if (this.bannerT > 0) this.bannerT -= dt;
    if (this.mode === 'race') this.updateRace(input, dt);
    // Fade tyre marks and dust.
    if (this.tyreMarks.length > 220) this.tyreMarks.splice(0, this.tyreMarks.length - 220);
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const d = this.dustPuffs[i];
      d.life -= dt;
      d.r += dt * 26;
      if (d.life <= 0) this.dustPuffs.splice(i, 1);
    }
  }

  updateRace(input, dt) {
    if (this.countdown > 0) {
      this.countdown -= dt;
      // Hold the grid until the lights go out.
      if (this.countdown > 0) {
        for (const c of this.cars) { c.speed = 0; c.vx = 0; c.vy = 0; }
        return;
      }
    }
    this.raceTime += dt;
    const p = this.player;

    for (const car of this.cars) {
      const prevIndex = car.trackIndex;
      const prevLap = car.lap;
      let ctrl;
      if (car.isPlayer) {
        ctrl = {
          up: input.up, down: input.down,
          left: input.left, right: input.right,
          handbrake: input.handbrake,
        };
      } else {
        ctrl = driveAI(car, car.rival, this.track, p, dt);
      }
      stepCar(car, ctrl, this.track, dt);
      // Lap progress: checkpoints in order, then the start line.
      const idx = car.trackIndex;
      const total = this.track.count;
      const cp = this.track.checkpointEvery;
      let crossed = idx - prevIndex;
      if (crossed > total / 2) crossed -= total;
      if (crossed < -total / 2) crossed += total;
      car.raceDist += crossed * (this.track.length / total);
      const expected = car.checkpoint * cp;
      const rel = ((idx - expected) % total + total) % total;
      const beforeCp = car.checkpoint;
      if (rel < cp * 1.6 && rel > -cp) {
        car.checkpoint = (car.checkpoint + 1) % this.track.checkpointCount;
        // Passing the last checkpoint arms the lap: only then does
        // crossing the line complete a lap (the first crossing after
        // the green light is just the race start, not a lap).
        if (beforeCp === this.track.checkpointCount - 1 && car.checkpoint === 0) car.passedLast = true;
      }
      // Crossed start/finish with all checkpoints done: next lap.
      const crossedLine = prevIndex > total * 0.9 && idx < total * 0.1;
      if (crossedLine && car.passedLast && prevLap === car.lap) {
        car.passedLast = false;
        this.crossLine(car);
      }
      // Wrong way: moving backwards along the track for a while.
      if (car.isPlayer) {
        const moved = car.raceDist - (car._lastDist ?? car.raceDist);
        car._wrongAcc = Math.max(0, (car._wrongAcc ?? 0) - moved);
        car.wrongWay = car._wrongAcc > 120;
        car._lastDist = car.raceDist;
      }
      // Boost pads on the main straight.
      const prog = car.progress;
      for (const pad of BOOST_PADS) {
        if (Math.abs(prog - pad.at) < pad.half && car.boost <= 0) car.boost = 1.6;
      }
      // Dust + tyre marks when sliding or on sand.
      if (car.drifting || car.offTrack) {
        if (Math.random() < 0.6) {
          this.dustPuffs.push({ x: car.x, y: car.y, r: 5, life: 0.5 });
        }
        if (car.drifting) {
          this.tyreMarks.push({ x: car.x, y: car.y, h: car.heading, life: 1 });
        }
      }
    }

    // Car-to-car bumps.
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) collide(this.cars[i], this.cars[j]);
    }

    for (const m of this.tyreMarks) m.life -= dt * 0.25;

    if (input.take('KeyR')) this.resetPlayerToTrack();
    if (this.finished && this.cars.every((c) => c.finished)) {
      this.showResult();
    }
  }

  crossLine(car) {
    car.checkpoint = 0;
    if (car.lap >= LAPS) {
      car.finished = true;
      car.finishTime = this.raceTime;
      if (car.isPlayer) {
        this.finished = true;
        this.banner = 'FINISH!';
        this.bannerT = 2.2;
        this.lastLap = this.raceTime - this.lapStart;
        if (this.bestLap === null || this.lastLap < this.bestLap) this.bestLap = this.lastLap;
      }
      return;
    }
    car.lap++;
    if (car.isPlayer) {
      this.lastLap = this.raceTime - this.lapStart;
      if (this.bestLap === null || this.lastLap < this.bestLap) this.bestLap = this.lastLap;
      this.lapStart = this.raceTime;
      if (car.lap === LAPS) { this.banner = 'FINAL LAP!'; this.bannerT = 1.8; }
    }
  }

  showResult() {
    const order = [...this.cars].sort((a, b) => a.finishTime - b.finishTime);
    this.result = order.map((c, i) => ({
      place: i + 1, name: c.name, color: c.color, time: c.finishTime, player: c.isPlayer,
    }));
    this.mode = 'result';
  }
}
