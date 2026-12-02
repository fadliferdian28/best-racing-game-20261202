// DUSTLINE GP — rendering. One job: draw the world (sand, canyon, track,
// kerbs, start line, boost pads, skid marks, smoke, cars) and the mini-map.
// The HUD and the screens live in hud.js. Drawing reads state only.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, CAR_LEN, CAR_WID, ROAD_HALF, KMH_PER_UNIT } from './config.js';
import { TRACK } from './track.js';
import { silhouette } from './rivals.js';
import { mulberry32, range } from './random.js';

// Canyon rocks and sand speckles, placed once from a fixed seed so the
// world looks the same in every run.
const decor = (() => {
  const rng = mulberry32(20261202);
  const rocks = [];
  for (let i = 0; i < 90; i++) {
    rocks.push({ x: range(rng, 40, WORLD_W - 40), y: range(rng, 40, WORLD_H - 40), r: range(rng, 14, 46) });
  }
  const speckles = [];
  for (let i = 0; i < 700; i++) {
    speckles.push({ x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H), r: range(rng, 1, 2.6) });
  }
  return { rocks, speckles };
})();

function pathOf(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function drawSand(ctx, cam) {
  ctx.fillStyle = '#d9a066';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2);
  // Speckles.
  ctx.fillStyle = 'rgba(120, 70, 30, 0.18)';
  for (const s of decor.speckles) {
    if (Math.abs(s.x - cam.x) > 700 || Math.abs(s.y - cam.y) > 420) continue;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  // Canyon rocks: only the ones far enough from the asphalt to read as scenery.
  for (const r of decor.rocks) {
    if (Math.abs(r.x - cam.x) > 720 || Math.abs(r.y - cam.y) > 440) continue;
    ctx.fillStyle = '#b07a45';
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c98f57';
    ctx.beginPath();
    ctx.arc(r.x - r.r * 0.25, r.y - r.r * 0.3, r.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrack(ctx, cam) {
  const pts = TRACK.samples;
  ctx.save();
  ctx.translate(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2);
  // Asphalt: one wide stroke along the centreline.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = ROAD_HALF * 2;
  pathOf(ctx, pts);
  ctx.stroke();
  // Shoulder: a darker edge so the road reads against the sand.
  ctx.strokeStyle = '#2c3038';
  ctx.lineWidth = ROAD_HALF * 2 + 10;
  ctx.globalAlpha = 0.55;
  pathOf(ctx, pts);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = ROAD_HALF * 2;
  pathOf(ctx, pts);
  ctx.stroke();
  // Centre dashes.
  ctx.strokeStyle = 'rgba(240, 200, 90, 0.85)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  pathOf(ctx, pts);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs: red/white blocks along both edges, every 8th sample.
  for (let i = 0; i < pts.length; i += 8) {
    const p = pts[i];
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    const red = (i / 8) % 2 === 0;
    ctx.fillStyle = red ? '#d23b2e' : '#f2ead8';
    for (const side of [-1, 1]) {
      const cx = p.x + nx * side * (ROAD_HALF + 2);
      const cy = p.y + ny * side * (ROAD_HALF + 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.angle);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    }
  }
  // Start/finish: a checkered band across the road at s = 0.
  const s0 = pts[0];
  const nx = Math.cos(s0.angle + Math.PI / 2);
  const ny = Math.sin(s0.angle + Math.PI / 2);
  for (let row = -2; row < 2; row++) {
    for (let col = -4; col < 4; col++) {
      const black = (row + col) % 2 === 0;
      ctx.fillStyle = black ? '#141414' : '#f5f2e8';
      const cx = s0.x + Math.cos(s0.angle) * row * 9 + nx * col * 11;
      const cy = s0.y + Math.sin(s0.angle) * row * 9 + ny * col * 11;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s0.angle);
      ctx.fillRect(-4.5, -5.5, 9, 11);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawPads(ctx, cam, pads) {
  ctx.save();
  ctx.translate(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2);
  for (const pad of pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = pad.lit > 0 ? '#ffe066' : 'rgba(80, 220, 255, 0.75)';
    ctx.shadowColor = '#50dcff';
    ctx.shadowBlur = pad.lit > 0 ? 22 : 10;
    ctx.fillRect(-26, -16, 52, 32);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10, 30, 40, 0.85)';
    ctx.font = '900 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BOOST', 0, 1);
    ctx.restore();
  }
  ctx.restore();
}

function drawSkids(ctx, cam, skids) {
  ctx.save();
  ctx.translate(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2);
  ctx.fillStyle = '#1c1a18';
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, (s.life / s.max) * 0.5);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillRect(-CAR_LEN / 2, -CAR_WID / 2 + 2, CAR_LEN, 4);
    ctx.fillRect(-CAR_LEN / 2, CAR_WID / 2 - 6, CAR_LEN, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawSmoke(ctx, cam, smoke) {
  ctx.save();
  ctx.translate(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2);
  for (const p of smoke) {
    const a = Math.max(0, p.life / p.max) * (p.dust ? 0.5 : 0.42);
    ctx.fillStyle = p.dust ? `rgba(214, 164, 110, ${a})` : `rgba(235, 235, 235, ${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1.6 - p.life / p.max * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCar(ctx, cam, car) {
  const { def } = car;
  ctx.save();
  ctx.translate(-cam.x + VIEW_W / 2, -cam.y + VIEW_H / 2);
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-CAR_LEN / 2 + 2, -CAR_WID / 2 + 3, CAR_LEN, CAR_WID, 7);
  ctx.fill();
  // Body.
  const sil = silhouette(def.number);
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.roundRect(-CAR_LEN / 2, -CAR_WID / 2, CAR_LEN, CAR_WID, 7);
  ctx.fill();
  if (sil.stripe) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-CAR_LEN / 2 + 6, -3, CAR_LEN - 12, 6);
  }
  // Spoiler.
  if (sil.spoiler) {
    ctx.fillStyle = '#1d1d22';
    ctx.fillRect(-CAR_LEN / 2 - 4, -CAR_WID / 2 - 2, 6, CAR_WID + 4);
  }
  // Roof + windshield.
  ctx.fillStyle = def.roof;
  ctx.beginPath();
  if (sil.roof === 'round') {
    ctx.roundRect(-8, -CAR_WID / 2 + 4, 18, CAR_WID - 8, 6);
  } else {
    ctx.rect(-10, -CAR_WID / 2 + 4, 20, CAR_WID - 8);
  }
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.9)';
  ctx.fillRect(8, -CAR_WID / 2 + 5, 7, CAR_WID - 10);
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(def.number), -1, 1);
  ctx.restore();
  // Off-track dust ring is drawn by particles; a boost glow here:
  if (car.boost > 0) {
    ctx.save();
    ctx.translate(-cam.x + VIEW_W / 2 + car.x, -cam.y + VIEW_H / 2 + car.y);
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawMinimap(ctx, race) {
  const mw = 218;
  const mh = 136;
  const mx = VIEW_W - mw - 16;
  const my = VIEW_H - mh - 16;
  const sx = mw / WORLD_W;
  const sy = mh / WORLD_H;
  ctx.save();
  ctx.fillStyle = 'rgba(12, 14, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(mx - 8, my - 8, mw + 16, mh + 16, 10);
  ctx.fill();
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= TRACK.samples.length; i++) {
    const p = TRACK.samples[i % TRACK.samples.length];
    const px = mx + p.x * sx;
    const py = my + p.y * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, car.def.player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c0e12';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWorld(ctx, race) {
  const cam = race.camera;
  drawSand(ctx, cam);
  drawTrack(ctx, cam);
  drawSkids(ctx, cam, race.skids);
  drawPads(ctx, cam, race.pads);
  drawSmoke(ctx, cam, race.smoke);
  // Cars behind the player draw first so the player sits on top.
  const sorted = [...race.cars].sort((a, b) => (a.def.player ? 1 : 0) - (b.def.player ? 1 : 0));
  for (const car of sorted) drawCar(ctx, cam, car);
  drawMinimap(ctx, race);
}

export { KMH_PER_UNIT };
