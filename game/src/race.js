// DUSTLINE GP — the race itself. One job: states (title, lights, racing,
// finished), lap counting, positions, times, boost pads, and the particle
// lists (smoke, skid marks, dust) the renderer reads. All randomness comes
// from the race's seeded RNG, so a staged run replays identically.
import { TOTAL_LAPS, DT } from './config.js';
import { TRACK, sectionAt, boostPads, gridPose } from './track.js';
import { makeCar, stepCar, autopilot, rubberBand } from './car.js';
import { mulberry32 } from './random.js';

export function newRace(seed) {
  return {
    seed,
    rng: mulberry32(seed),
    state: 'title',
    time: 0,
    lightAt: 0,
    lights: 0,
    cars: [],
    pads: boostPads(),
    smoke: [],
    skids: [],
    message: '',
    messageAt: -10,
    section: 'SUNSET STRAIGHT',
    camera: { x: 1200, y: 750 },
  };
}

// Line the drivers up on the grid in the given order (index 0 = pole).
export function gridRace(race, drivers) {
  race.cars = drivers.map((def, i) => {
    const car = makeCar(def, gridPose(i));
    // Seed the progress just behind the line so the first crossing starts
    // lap 1 instead of counting one.
    car.sample = 700;
    car.s = TRACK.length - 70 - Math.floor(i / 2) * 62;
    car.prevS = car.s;
    car.lap = 0;
    car.seenFar = false;
    car.pace = 1;
    car.position = i + 1;
    car.progress = car.s;
    return car;
  });
  return race;
}

export function startLights(race) {
  race.state = 'lights';
  race.lightAt = race.time;
  race.lights = 0;
}

export function beginRace(race) {
  race.state = 'race';
  race.cars.forEach((car) => {
    car.lapStart = 0;
    car.lapTimes = [];
  });
}

function updateLaps(race, car) {
  // "Seen far" only counts when the car crosses the lap's midpoint going
  // forward from the start side — a car sitting just behind the line (s near
  // the full length) is past halfway in raw `s` but has not covered any lap.
  if (car.prevS < TRACK.length * 0.5 && car.s >= TRACK.length * 0.5) car.seenFar = true;
  const crossed = car.prevS > TRACK.length * 0.85 && car.s < TRACK.length * 0.15;
  if (crossed && car.seenFar) {
    car.seenFar = false;
    car.lap += 1;
    const lapTime = race.time - car.lapStart;
    car.lapTimes.push(lapTime);
    car.lapStart = race.time;
    if (car.def.player) {
      race.message = car.lap >= TOTAL_LAPS ? 'FINISH!' : `LAP ${Math.min(car.lap + 1, TOTAL_LAPS)} / ${TOTAL_LAPS}`;
      race.messageAt = race.time;
    }
    if (car.lap >= TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
    }
  }
  car.prevS = car.s;
  car.progress = car.lap * TRACK.length + car.s;
}

function updatePads(race, car) {
  if (car.boostCooldown > 0) return;
  for (const pad of race.pads) {
    const dx = car.x - pad.x;
    const dy = car.y - pad.y;
    if (dx * dx + dy * dy < 34 * 34) {
      car.boost = 1.1;
      car.boostCooldown = 4;
      pad.lit = 1;
      break;
    }
  }
}

function spawnParticles(race, car, dt) {
  const rng = race.rng;
  if (car.drifting || car.smoke > 0) {
    if (car.smoke > 0) car.smoke -= dt * 30;
    if (rng() < 0.6) {
      race.smoke.push({
        x: car.x - Math.cos(car.angle) * 20 + (rng() - 0.5) * 14,
        y: car.y - Math.sin(car.angle) * 20 + (rng() - 0.5) * 14,
        r: 6 + rng() * 8,
        life: 0.7,
        max: 0.7,
      });
    }
    race.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 2.2, max: 2.2 });
    if (race.skids.length > 420) race.skids.splice(0, race.skids.length - 420);
  }
  if (car.offroad && car.speed > 120 && rng() < 0.5) {
    race.smoke.push({
      x: car.x + (rng() - 0.5) * 24,
      y: car.y + (rng() - 0.5) * 24,
      r: 8 + rng() * 10, life: 0.6, max: 0.6, dust: true,
    });
  }
}

// Standings: finishers rank by finish time; everyone else by progress.
export function standings(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function stepRace(race, input, dt) {
  race.time += dt;
  if (race.state === 'lights') {
    const elapsed = race.time - race.lightAt;
    race.lights = Math.min(3, Math.floor(elapsed / 0.8) + 1);
    if (elapsed >= 2.6) beginRace(race);
    return;
  }
  if (race.state !== 'race') return;

  const player = race.cars.find((c) => c.def.player);
  for (const car of race.cars) {
    if (car.finished) continue;
    const drive = car.def.player ? input : autopilot(car, dt, race.time, race.cars);
    if (!car.def.player) car.pace = rubberBand(car, player ? player.progress : 0);
    stepCar(car, drive, dt);
    updateLaps(race, car);
    updatePads(race, car);
    spawnParticles(race, car, dt);
  }

  // Positions: most progress leads.
  const order = standings(race.cars);
  order.forEach((car, i) => { car.position = i + 1; });

  // Cars are solid: push apart any pair that overlaps, and scrub a little
  // speed off both so a shunt costs momentum.
  for (let i = 0; i < race.cars.length; i++) {
    for (let j = i + 1; j < race.cars.length; j++) {
      const a = race.cars[i];
      const b = race.cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 42 * 42 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = (42 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        a.vx *= 0.998;
        a.vy *= 0.998;
        b.vx *= 0.998;
        b.vy *= 0.998;
      }
    }
  }

  // Section name flashes when the player enters a new stretch.
  const frac = player ? player.s / TRACK.length : 0;
  const sec = sectionAt(frac);
  if (sec !== race.section) {
    race.section = sec;
    if (player) {
      race.message = sec;
      race.messageAt = race.time;
    }
  }

  for (const pad of race.pads) if (pad.lit > 0) pad.lit = Math.max(0, pad.lit - dt * 0.8);
  for (const p of race.smoke) p.life -= dt;
  race.smoke = race.smoke.filter((p) => p.life > 0);
  for (const s of race.skids) s.life -= dt;
  race.skids = race.skids.filter((s) => s.life > 0);

  // Camera follows the player, clamped to the world.
  if (player) {
    const tx = Math.max(640, Math.min(2400 - 640, player.x));
    const ty = Math.max(360, Math.min(1500 - 360, player.y));
    race.camera.x += (tx - race.camera.x) * Math.min(1, dt * 4);
    race.camera.y += (ty - race.camera.y) * Math.min(1, dt * 4);
  }

  if (player && player.finished) race.state = 'finished';
}

export function formatTime(t) {
  if (!isFinite(t) || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export { DT };
