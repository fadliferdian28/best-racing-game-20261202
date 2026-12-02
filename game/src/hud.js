// DUSTLINE GP — the interface. One job: everything drawn on top of the
// world (HUD, start lights, title, finish) — kept off the road so the track
// stays readable. All text is canvas text; no DOM HUD, so screenshots show
// exactly what a player sees.
import { VIEW_W, VIEW_H, TOTAL_LAPS, KMH_PER_UNIT } from './config.js';
import { formatTime, standings } from './race.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 14, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function big(ctx, text, x, y, size, color = '#f5f2e8') {
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function small(ctx, text, x, y, size, color = '#f5f2e8', align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, race) {
  const player = race.cars.find((c) => c.def.player);
  if (!player) return;
  const lap = Math.min(player.lap + 1, TOTAL_LAPS);
  const speedKmh = Math.round(Math.abs(player.speed) * KMH_PER_UNIT);

  // Top-left: lap + section.
  panel(ctx, 14, 12, 210, 64);
  small(ctx, 'LAP', 30, 30, 13, '#e8b64c', 'left');
  big(ctx, `${lap} / ${TOTAL_LAPS}`, 118, 34, 26);
  small(ctx, race.section, 30, 60, 12, '#c9c2b2', 'left');

  // Top-centre: position + time.
  panel(ctx, VIEW_W / 2 - 130, 12, 260, 64);
  small(ctx, 'POSITION', VIEW_W / 2 - 112, 30, 13, '#e8b64c', 'left');
  big(ctx, `P${player.position} / ${race.cars.length}`, VIEW_W / 2, 34, 26);
  small(ctx, formatTime(race.time), VIEW_W / 2, 60, 14, '#c9c2b2');

  // Top-right: speed, big enough to read when shrunk.
  panel(ctx, VIEW_W - 224, 12, 210, 64);
  big(ctx, String(speedKmh), VIEW_W - 132, 32, 30);
  small(ctx, 'km/h', VIEW_W - 62, 38, 13, '#c9c2b2', 'left');
  if (player.boost > 0) small(ctx, 'BOOST!', VIEW_W - 119, 60, 13, '#ffe066');
  else if (player.offroad) small(ctx, 'OFF TRACK', VIEW_W - 119, 60, 13, '#ff9d5c');

  // Centre flash: lap / section / finish messages, fading after 2.5 s.
  const age = race.time - race.messageAt;
  if (race.message && age < 2.5) {
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, age - 1.5));
    big(ctx, race.message, VIEW_W / 2, 130, 34, '#ffe066');
    ctx.globalAlpha = 1;
  }
}

export function drawLights(ctx, race) {
  // Three lamps above the road: red while waiting, all green at the gun.
  const cy = 120;
  const cx = VIEW_W / 2;
  panel(ctx, cx - 120, cy - 34, 240, 68);
  for (let i = 0; i < 3; i++) {
    const lit = race.lights > i;
    const green = race.state === 'race';
    ctx.fillStyle = lit ? (green ? '#39d353' : '#ff3b30') : '#3a3f4a';
    ctx.beginPath();
    ctx.arc(cx - 64 + i * 64, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 234, 216, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  small(ctx, race.state === 'race' ? 'GO!' : 'GET READY…', cx, cy + 52, 16, '#ffe066');
}

export function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(20, 12, 6, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  big(ctx, 'DUSTLINE GP', VIEW_W / 2, 180, 72, '#f5a623');
  small(ctx, 'A DESERT CANYON CIRCUIT RACE · 3 LAPS · 6 CARS', VIEW_W / 2, 240, 18, '#f5f2e8');
  small(ctx, 'Brake early into the corners. Drift the hairpin. Take the boost pads.', VIEW_W / 2, 278, 16, '#c9c2b2');
  panel(ctx, VIEW_W / 2 - 260, 330, 520, 120);
  small(ctx, 'ARROWS / WASD — drive', VIEW_W / 2, 356, 17);
  small(ctx, 'SPACE — handbrake drift', VIEW_W / 2, 384, 17);
  small(ctx, 'MOUSE — hold to steer at the pointer', VIEW_W / 2, 412, 17);
  small(ctx, 'R — restart · M — mute', VIEW_W / 2, 438, 15, '#c9c2b2');
  big(ctx, 'PRESS ENTER TO RACE', VIEW_W / 2, 520, 26, '#ffe066');
  small(ctx, 'Best lap wins the bragging rights. The field stays close — earn it.', VIEW_W / 2, 566, 14, '#c9c2b2');
}

export function drawFinish(ctx, race) {
  const player = race.cars.find((c) => c.def.player);
  if (!player) return;
  const order = standings(race.cars);
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : 0;
  ctx.fillStyle = 'rgba(20, 12, 6, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  big(ctx, 'FINISH', VIEW_W / 2, 120, 64, '#f5a623');
  big(ctx, `P${player.position} OF ${race.cars.length}`, VIEW_W / 2, 200, 44, '#ffe066');
  small(ctx, `TOTAL TIME  ${formatTime(player.finishTime)}`, VIEW_W / 2, 258, 19);
  small(ctx, `BEST LAP  ${formatTime(best)}`, VIEW_W / 2, 290, 19);
  panel(ctx, VIEW_W / 2 - 210, 330, 420, 200);
  order.forEach((car, i) => {
    const y = 360 + i * 28;
    small(ctx, `P${i + 1}`, VIEW_W / 2 - 180, y, 16, car.def.player ? '#ffe066' : '#f5f2e8', 'left');
    small(ctx, `#${car.def.number} ${car.def.name}`, VIEW_W / 2 - 130, y, 16, car.def.player ? '#ffe066' : '#f5f2e8', 'left');
    small(ctx, car.finished ? formatTime(car.finishTime) : '—', VIEW_W / 2 + 180, y, 16, '#c9c2b2', 'right');
  });
  big(ctx, 'PRESS R TO RACE AGAIN', VIEW_W / 2, 590, 22, '#ffe066');
}
