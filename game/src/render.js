// Canvas renderer: desert, track with kerbs and the chequered start,
// cars told apart by silhouette, dust and tyre marks, HUD kept off the
// road, title / select / result screens.
import {
  FIELD_W, FIELD_H, WORLD_W, WORLD_H, LAPS, TRACK_HALF_WIDTH,
  CAR_LENGTH, CAR_WIDTH, PALETTE, FONT, FONT_BODY, CAR_TYPES,
} from './config.js';
import { mulberry32 } from './random.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cam = { x: 800, y: 520, zoom: 1 };
    this.decor = this.makeDecor();
  }

  makeDecor() {
    const rng = mulberry32(7);
    const items = [];
    for (let i = 0; i < 90; i++) {
      items.push({
        x: rng() * WORLD_W, y: rng() * WORLD_H,
        kind: rng() < 0.45 ? 'rock' : rng() < 0.75 ? 'cactus' : 'tuft',
        s: 6 + rng() * 16, r: rng() * Math.PI * 2,
      });
    }
    return items;
  }

  // Camera: follow the player in a race, wide static framing for the
  // cover shot and the title screen so the whole Hook reads at once.
  updateCamera(world, mode) {
    if (mode === 'cover' || world.mode === 'title' || world.mode === 'select') {
      this.cam.x = 800; this.cam.y = 520; this.cam.zoom = 0.66;
    } else {
      const p = world.player;
      this.cam.x = p.x; this.cam.y = p.y; this.cam.zoom = 1;
    }
  }

  draw(world) {
    const ctx = this.ctx;
    const { cam } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    const scale = cam.zoom;
    const ox = FIELD_W / 2 - cam.x * scale;
    const oy = FIELD_H / 2 - cam.y * scale;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    this.drawSand(ctx);
    this.drawTrack(ctx, world);
    this.drawTyreMarks(ctx, world);
    this.drawDust(ctx, world);
    this.drawCars(ctx, world);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (world.mode === 'title') this.drawTitle(ctx, world);
    else if (world.mode === 'select') this.drawSelect(ctx, world);
    else if (world.mode === 'race' || world.mode === 'result' || world.mode === 'cover') this.drawHUD(ctx, world);
    if (world.mode === 'result') this.drawResult(ctx, world);
    if (world.bannerT > 0 && world.banner) this.drawBanner(ctx, world);
    if (world.mode === 'race' && world.countdown > 0) this.drawCountdown(ctx, world);
  }

  drawSand(ctx) {
    // Desert floor with subtle patches, then rocks/cacti clear of the road.
    ctx.fillStyle = PALETTE.sand;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = PALETTE.sandLight;
    for (let i = 0; i < 60; i++) {
      const d = this.decor[i % this.decor.length];
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.s * 2.2, d.s * 1.2, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const d of this.decor) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.r);
      if (d.kind === 'rock') {
        ctx.fillStyle = PALETTE.rock;
        ctx.beginPath();
        ctx.ellipse(0, 0, d.s, d.s * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,220,170,0.35)';
        ctx.beginPath();
        ctx.ellipse(-d.s * 0.25, -d.s * 0.25, d.s * 0.5, d.s * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'cactus') {
        ctx.strokeStyle = PALETTE.cactus;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, d.s); ctx.lineTo(0, -d.s);
        ctx.moveTo(0, 0); ctx.lineTo(-d.s * 0.7, -d.s * 0.2);
        ctx.moveTo(0, -d.s * 0.4); ctx.lineTo(d.s * 0.7, -d.s * 0.7);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#a86f33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-d.s, 0); ctx.lineTo(-d.s * 0.4, -d.s);
        ctx.moveTo(0, 0); ctx.lineTo(0, -d.s * 1.1);
        ctx.moveTo(d.s, 0); ctx.lineTo(d.s * 0.4, -d.s);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawTrack(ctx, world) {
    const t = world.track;
    const n = t.count;
    // Asphalt ribbon.
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = t.pointAt(i);
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 10;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK_HALF_WIDTH * 2;
    ctx.stroke();
    // Kerbs: red/white dashes along both edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i += 6) {
        const p = t.pointAt(i);
        const h = t.headingAt(i);
        const nx = -Math.sin(h) * side;
        const ny = Math.cos(h) * side;
        const x = p[0] + nx * (TRACK_HALF_WIDTH + 1);
        const y = p[1] + ny * (TRACK_HALF_WIDTH + 1);
        const seg = Math.floor(i / 6) % 2 === 0;
        ctx.fillStyle = seg ? PALETTE.kerbRed : PALETTE.kerbWhite;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(h);
        ctx.fillRect(-7, -4, 14, 8);
        ctx.restore();
      }
    }
    // Faded centre line.
    ctx.beginPath();
    for (let i = 0; i <= n; i += 4) {
      const p = t.pointAt(i);
      if (i === 0) ctx.moveTo(p[0], p[1]);
      else ctx.lineTo(p[0], p[1]);
    }
    ctx.closePath();
    ctx.strokeStyle = PALETTE.lineYellow;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 22]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    // Chequered start/finish across the full width of the main straight.
    const s = t.startPoint();
    const h = t.startHeading();
    ctx.save();
    ctx.translate(s[0], s[1]);
    ctx.rotate(h);
    const cell = 11.5;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.startWhite : PALETTE.startBlack;
        ctx.fillRect(-cell, -TRACK_HALF_WIDTH + c * cell * 2, cell * 2, cell * 2);
      }
    }
    ctx.restore();
    // Boost pads: glowing strips on the straight.
    for (const pad of world.boostPads ?? []) this.drawBoostPad(ctx, t, pad);
  }

  drawBoostPad(ctx, t, pad) {
    const idx = Math.floor(pad.at * t.count);
    const p = t.pointAt(idx);
    const h = t.headingAt(idx);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(h);
    ctx.fillStyle = 'rgba(64,220,255,0.85)';
    ctx.fillRect(-14, -TRACK_HALF_WIDTH + 8, 28, TRACK_HALF_WIDTH * 2 - 16);
    ctx.fillStyle = '#dff8ff';
    ctx.font = `bold 13px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('BOOST', 0, 5);
    ctx.restore();
  }

  drawTyreMarks(ctx, world) {
    ctx.fillStyle = PALETTE.tyre;
    for (const m of world.tyreMarks) {
      if (m.life <= 0) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(0.5, m.life * 0.5);
      ctx.translate(m.x, m.y);
      ctx.rotate(m.h);
      ctx.fillRect(-13, -8, 26, 3);
      ctx.fillRect(-13, 5, 26, 3);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawDust(ctx, world) {
    for (const d of world.dustPuffs) {
      ctx.fillStyle = PALETTE.dust;
      ctx.globalAlpha = Math.max(0, d.life) * 0.7;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawCars(ctx, world) {
    for (const car of world.cars) this.drawCar(ctx, car);
  }

  drawCar(ctx, car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 4, CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    const type = car.spec;
    // Silhouette per car type so each car reads by shape.
    ctx.fillStyle = car.color;
    ctx.beginPath();
    if (car.spec === CAR_TYPES.comet) {
      ctx.moveTo(CAR_LENGTH / 2, 0);
      ctx.lineTo(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2);
      ctx.lineTo(-CAR_LENGTH / 2 + 6, -CAR_WIDTH / 2 + 2);
      ctx.lineTo(-CAR_LENGTH / 2, 0);
      ctx.lineTo(-CAR_LENGTH / 2 + 6, CAR_WIDTH / 2 - 2);
      ctx.lineTo(CAR_LENGTH / 2 - 8, CAR_WIDTH / 2);
    } else if (car.spec === CAR_TYPES.tortoise) {
      ctx.moveTo(CAR_LENGTH / 2 - 4, -CAR_WIDTH / 2);
      ctx.lineTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2);
      ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2);
      ctx.lineTo(CAR_LENGTH / 2 - 4, CAR_WIDTH / 2);
      ctx.lineTo(CAR_LENGTH / 2 + 2, 0);
    } else {
      ctx.moveTo(CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 1);
      ctx.lineTo(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 1);
      ctx.quadraticCurveTo(-CAR_LENGTH / 2 - 4, 0, -CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 - 1);
      ctx.lineTo(CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 1);
      ctx.quadraticCurveTo(CAR_LENGTH / 2 + 3, 0, CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 1);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Cockpit + windscreen.
    ctx.fillStyle = 'rgba(20,24,32,0.9)';
    ctx.beginPath();
    ctx.ellipse(1, 0, 7, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(140,220,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(7, 0, 3.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Player marker.
    if (car.isPlayer) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(0, -CAR_WIDTH / 2 - 12);
      ctx.lineTo(-5, -CAR_WIDTH / 2 - 20);
      ctx.lineTo(5, -CAR_WIDTH / 2 - 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Name tag above rivals.
    if (!car.isPlayer) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.font = `bold 11px ${FONT_BODY}`;
      ctx.textAlign = 'center';
      const w = ctx.measureText(car.name).width + 8;
      ctx.fillRect(car.x - w / 2, car.y - 34, w, 14);
      ctx.fillStyle = '#fff';
      ctx.fillText(car.name, car.x, car.y - 23);
    }
  }

  drawHUD(ctx, world) {
    const p = world.player;
    const pos = world.positionOf(p);
    ctx.textAlign = 'left';
    // Top-left: lap + position.
    this.panel(ctx, 16, 14, 210, 86);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `32px ${FONT}`;
    ctx.fillText(`LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 30, 48);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `26px ${FONT}`;
    ctx.fillText(`POS ${pos}/6`, 30, 82);
    // Top-centre: race timer.
    ctx.textAlign = 'center';
    this.panel(ctx, FIELD_W / 2 - 90, 14, 180, 46);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `26px ${FONT}`;
    ctx.fillText(fmtTime(world.raceTime), FIELD_W / 2, 46);
    // Top-right: speed + best/last lap.
    ctx.textAlign = 'right';
    this.panel(ctx, FIELD_W - 236, 14, 220, 86);
    const kmh = Math.round(Math.abs(p.speed) * 1.9);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `32px ${FONT}`;
    ctx.fillText(`${kmh}`, FIELD_W - 96, 48);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `15px ${FONT_BODY}`;
    ctx.fillText('km/h', FIELD_W - 30, 48);
    ctx.fillStyle = p.boost > 0 ? '#40dcff' : PALETTE.hudText;
    ctx.font = `bold 14px ${FONT_BODY}`;
    ctx.fillText(p.boost > 0 ? 'BOOST!' : `BEST ${world.bestLap ? fmtTime(world.bestLap) : '--:--.-'}`, FIELD_W - 30, 72);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`LAST ${world.lastLap ? fmtTime(world.lastLap) : '--:--.-'}`, FIELD_W - 30, 90);
    // Speed bar under the speed panel.
    const frac = Math.min(1, Math.abs(p.speed) / 240);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(FIELD_W - 226, 106, 200, 8);
    ctx.fillStyle = PALETTE.speedBar;
    ctx.fillRect(FIELD_W - 226, 106, 200 * frac, 8);
    // Bottom-right minimap: the whole Hook + six dots.
    this.drawMinimap(ctx, world);
    // Wrong-way warning.
    if (p.wrongWay) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff3b30';
      ctx.font = `bold 30px ${FONT}`;
      ctx.fillText('WRONG WAY!', FIELD_W / 2, 150);
    }
  }

  panel(ctx, x, y, w, h) {
    ctx.fillStyle = PALETTE.hudBg;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  drawMinimap(ctx, world) {
    const mw = 210;
    const mh = 132;
    const x0 = FIELD_W - mw - 16;
    const y0 = FIELD_H - mh - 16;
    this.panel(ctx, x0, y0, mw, mh);
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;
    const t = world.track;
    ctx.strokeStyle = '#e8e2d2';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= t.count; i += 6) {
      const p = t.pointAt(i);
      const x = x0 + p[0] * sx;
      const y = y0 + p[1] * sy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    for (const c of world.cars) {
      ctx.fillStyle = c.isPlayer ? '#fff' : c.color;
      ctx.beginPath();
      ctx.arc(x0 + c.x * sx, y0 + c.y * sy, c.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (c.isPlayer) {
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  drawBanner(ctx, world) {
    ctx.textAlign = 'center';
    ctx.font = `52px ${FONT}`;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(world.banner, FIELD_W / 2 + 3, FIELD_H / 2 - 73);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(world.banner, FIELD_W / 2, FIELD_H / 2 - 76);
  }

  drawCountdown(ctx, world) {
    const n = Math.ceil(world.countdown);
    ctx.textAlign = 'center';
    ctx.font = `90px ${FONT}`;
    ctx.fillStyle = n === 0 ? '#37d67a' : '#ff5040';
    ctx.fillText(n === 0 ? 'GO!' : String(n), FIELD_W / 2, FIELD_H / 2 + 30);
  }

  drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(20,12,6,0.45)';
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb02e';
    ctx.font = `76px ${FONT}`;
    ctx.fillText('DUSTLINE GP', FIELD_W / 2, 130);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = `24px ${FONT}`;
    ctx.fillText('SIX CARS · THREE LAPS · ONE HOOK', FIELD_W / 2, 168);
    ctx.fillStyle = '#fff';
    ctx.font = `20px ${FONT_BODY}`;
    ctx.fillText('Arrows / WASD to drive · SPACE handbrake · R back on track · P pause', FIELD_W / 2, 205);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('CHOOSE YOUR CAR — press ENTER to race', FIELD_W / 2, 640);
    this.drawCarCards(ctx, world);
  }

  drawCarCards(ctx, world) {
    const types = ['comet', 'mule', 'tortoise'];
    const colors = ['#ffc21c', '#2f9e6e', '#c96a2e'];
    types.forEach((key, i) => {
      const spec = CAR_TYPES[key];
      const x = 250 + i * 260;
      const y = 250;
      const sel = world.selected === key;
      ctx.fillStyle = sel ? 'rgba(255,176,46,0.92)' : 'rgba(12,10,8,0.72)';
      ctx.beginPath();
      ctx.roundRect(x, y, 230, 330, 14);
      ctx.fill();
      ctx.strokeStyle = sel ? '#fff' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = sel ? 4 : 2;
      ctx.stroke();
      // Car silhouette, drawn big.
      ctx.save();
      ctx.translate(x + 115, y + 90);
      ctx.rotate(-0.12);
      const fake = { spec, color: colors[i], x: 0, y: 0, heading: 0, isPlayer: false, name: '' };
      const s = 2.2;
      ctx.scale(s, s);
      this.drawCarShapeOnly(ctx, fake);
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.fillStyle = sel ? '#1c1206' : '#ffe9b8';
      ctx.font = `30px ${FONT}`;
      ctx.fillText(spec.name.toUpperCase(), x + 115, y + 190);
      ctx.font = `17px ${FONT_BODY}`;
      ctx.fillText(spec.desc, x + 115, y + 220);
      ctx.font = `bold 16px ${FONT_BODY}`;
      ctx.fillText(`TOP ${Math.round(spec.topSpeed * 1.9)} km/h`, x + 115, y + 258);
      ctx.fillText(`GRIP ${spec.grip.toFixed(2)}`, x + 115, y + 284);
      ctx.fillText(`ACCEL ${spec.accel}`, x + 115, y + 310);
    });
  }

  drawCarShapeOnly(ctx, car) {
    const type = car.spec;
    ctx.fillStyle = car.color;
    ctx.beginPath();
    if (type === CAR_TYPES.comet) {
      ctx.moveTo(CAR_LENGTH / 2, 0);
      ctx.lineTo(CAR_LENGTH / 2 - 8, -CAR_WIDTH / 2);
      ctx.lineTo(-CAR_LENGTH / 2 + 6, -CAR_WIDTH / 2 + 2);
      ctx.lineTo(-CAR_LENGTH / 2, 0);
      ctx.lineTo(-CAR_LENGTH / 2 + 6, CAR_WIDTH / 2 - 2);
      ctx.lineTo(CAR_LENGTH / 2 - 8, CAR_WIDTH / 2);
    } else if (type === CAR_TYPES.tortoise) {
      ctx.moveTo(CAR_LENGTH / 2 - 4, -CAR_WIDTH / 2);
      ctx.lineTo(-CAR_LENGTH / 2, -CAR_WIDTH / 2);
      ctx.lineTo(-CAR_LENGTH / 2, CAR_WIDTH / 2);
      ctx.lineTo(CAR_LENGTH / 2 - 4, CAR_WIDTH / 2);
      ctx.lineTo(CAR_LENGTH / 2 + 2, 0);
    } else {
      ctx.moveTo(CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 1);
      ctx.lineTo(-CAR_LENGTH / 2 + 2, -CAR_WIDTH / 2 + 1);
      ctx.quadraticCurveTo(-CAR_LENGTH / 2 - 4, 0, -CAR_LENGTH / 2 + 2, CAR_WIDTH / 2 - 1);
      ctx.lineTo(CAR_LENGTH / 2 - 2, CAR_WIDTH / 2 - 1);
      ctx.quadraticCurveTo(CAR_LENGTH / 2 + 3, 0, CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2 + 1);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(20,24,32,0.9)';
    ctx.beginPath();
    ctx.ellipse(1, 0, 7, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSelect(ctx, world) {
    this.drawTitle(ctx, world);
  }

  drawResult(ctx, world) {
    ctx.fillStyle = 'rgba(10,8,6,0.55)';
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    const res = world.result || [];
    const mine = res.find((r) => r.player);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb02e';
    ctx.font = `58px ${FONT}`;
    ctx.fillText(mine ? `FINISH — ${ordinal(mine.place)} PLACE` : 'FINISH', FIELD_W / 2, 120);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = `24px ${FONT}`;
    ctx.fillText(mine ? `TOTAL ${fmtTime(mine.time)}   ·   BEST LAP ${world.bestLap ? fmtTime(world.bestLap) : '--'}` : '', FIELD_W / 2, 162);
    const y0 = 210;
    res.forEach((r, i) => {
      const y = y0 + i * 46;
      ctx.fillStyle = r.player ? 'rgba(255,176,46,0.9)' : 'rgba(12,10,8,0.72)';
      ctx.beginPath();
      ctx.roundRect(FIELD_W / 2 - 260, y, 520, 38, 8);
      ctx.fill();
      ctx.fillStyle = r.player ? '#1c1206' : '#ffe9b8';
      ctx.font = `bold 20px ${FONT_BODY}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${r.place}. ${r.name}`, FIELD_W / 2 - 244, y + 26);
      ctx.textAlign = 'right';
      ctx.fillText(fmtTime(r.time), FIELD_W / 2 + 244, y + 26);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('Press ENTER to race again', FIELD_W / 2, y0 + res.length * 46 + 40);
  }
}

export function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
