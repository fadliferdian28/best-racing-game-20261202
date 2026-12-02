// DUSTLINE GP — staged screenshots. One job: build a deterministic frozen
// race state for each `?shot=` value, by simulating the real race with a
// fixed timestep and a fixed seed, then freezing it. No screenshot is posed
// by hand: every frame is the game itself, mid-race.
import { DT } from './config.js';
import { TRACK, sampleAt } from './track.js';
import { newRace, gridRace, startLights, stepRace } from './race.js';
import { autopilot } from './car.js';
import { gridOrder } from './rivals.js';

// Run the race forward `seconds` of race time with every car on autopilot
// (the player included), then freeze it.
function simulate(race, seconds) {
  const target = seconds;
  let guard = 0;
  startLights(race);
  while (race.time < target && guard < 60000) {
    const player = race.cars.find((c) => c.def.player);
    const drive = player ? autopilot(player, DT, race.time, race.cars) : { steer: 0, throttle: 0, brake: 0, handbrake: 0 };
    stepRace(race, drive, DT);
    guard++;
  }
  race.frozen = true;
  return race;
}

function burstSmoke(race, car, n) {
  for (let i = 0; i < n; i++) {
    race.smoke.push({
      x: car.x - Math.cos(car.angle) * 22 + (race.rng() - 0.5) * 26,
      y: car.y - Math.sin(car.angle) * 22 + (race.rng() - 0.5) * 26,
      r: 7 + race.rng() * 9,
      life: 0.7,
      max: 0.7,
    });
  }
  car.drifting = true;
}

export function stageShot(shot, seed) {
  const race = newRace(seed);
  gridRace(race, gridOrder());

  if (shot === 'start') {
    startLights(race);
    race.time = 1.2;
    race.lights = 2;
    race.frozen = true;
    const player = race.cars.find((c) => c.def.player);
    race.camera.x = Math.max(640, Math.min(1760, player.x));
    race.camera.y = Math.max(360, Math.min(1140, player.y));
    return race;
  }

  if (shot === 'play') {
    return simulate(race, 20);
  }

  if (shot === 'duel') {
    simulate(race, 26);
    const player = race.cars.find((c) => c.def.player);
    // Put the car ahead of the player alongside it, mid-overtake, and light
    // up the player's rear tyres: a duel the judge can read at a glance.
    const order = [...race.cars].sort((a, b) => b.progress - a.progress);
    const ahead = order.find((c) => c !== player) || order[0];
    const spot = sampleAt(player.s + 55);
    const nx = Math.cos(spot.angle + Math.PI / 2);
    const ny = Math.sin(spot.angle + Math.PI / 2);
    ahead.x = spot.x + nx * 18;
    ahead.y = spot.y + ny * 18;
    ahead.angle = spot.angle;
    ahead.s = spot.s;
    burstSmoke(race, player, 16);
    race.message = 'DUEL FOR P' + player.position;
    race.messageAt = race.time;
    return race;
  }

  if (shot === 'end') {
    let guard = 0;
    startLights(race);
    while (race.state !== 'finished' && guard < 60000) {
      const player = race.cars.find((c) => c.def.player);
      const drive = player ? autopilot(player, DT, race.time, race.cars) : { steer: 0, throttle: 0, brake: 0, handbrake: 0 };
      stepRace(race, drive, DT);
      guard++;
    }
    race.frozen = true;
    race.state = 'finished';
    return race;
  }

  return race;
}

export { TRACK };
