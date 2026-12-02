// DUSTLINE GP — one car. One job: how a car moves (arcade physics with drift)
// and how a driver steers it (the autopilot every AI car and every staged
// screenshot uses; the human driver replaces it with keys).
import { DT, MAX_SPEED, CAR_LEN, CAR_WID, ROAD_HALF } from './config.js';
import { TRACK, nearestSample, sampleAt } from './track.js';

export function makeCar(def, pose) {
  return {
    def,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    sample: 0,
    s: 0,
    lap: 0,
    gate: 0,
    prevS: 0,
    seenFar: false,
    pace: 1,
    position: 0,
    progress: 0,
    finished: false,
    finishTime: 0,
    lapTimes: [],
    lapStart: 0,
    offroad: false,
    drifting: false,
    boost: 0,
    boostCooldown: 0,
    smoke: 0,
    lane: (def.number * 37) % 40 - 20,
    wobble: 0,
  };
}

// Steering helper: angle difference wrapped to [-PI, PI].
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// The autopilot: aim at a point ahead on the centreline, brake early for
// corners, and never hold full throttle into a hairpin. `others` lets it
// dodge the car directly ahead instead of sitting in its slipstream.
export function autopilot(car, dt, time, others) {
  const ahead = sampleAt(car.s + 150 + car.speed * 0.35);
  let lane = car.lane + Math.sin(time * 0.7 + car.def.number) * 8;
  if (others) {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    let nearest = null;
    let nearestD = 110;
    for (const o of others) {
      if (o === car) continue;
      const dx = o.x - car.x;
      const dy = o.y - car.y;
      const forward = dx * fx + dy * fy;
      const lateral = dx * -fy + dy * fx;
      if (forward > 10 && forward < 110 && Math.abs(lateral) < 34) {
        const d = Math.hypot(dx, dy);
        if (d < nearestD) {
          nearestD = d;
          nearest = { lateral };
        }
      }
    }
    if (nearest) lane += nearest.lateral >= 0 ? -26 : 26;
  }
  const nx = Math.cos(ahead.angle + Math.PI / 2);
  const ny = Math.sin(ahead.angle + Math.PI / 2);
  const tx = ahead.x + nx * lane;
  const ty = ahead.y + ny * lane;
  const want = Math.atan2(ty - car.y, tx - car.x);
  const steer = Math.max(-1, Math.min(1, angDiff(want, car.angle) * 2.2));
  // Look further ahead for the corner: brake when the road bends hard.
  const far = sampleAt(car.s + 260 + car.speed * 0.5);
  const bend = Math.abs(far.curv);
  const cornerSpeed = 620 - Math.min(1, bend * 900) * 380;
  const pace = car.pace || 1;
  const targetSpeed = Math.min(car.def.top * car.def.skill * pace, cornerSpeed);
  const throttle = car.speed < targetSpeed ? 1 : 0;
  const brake = car.speed > targetSpeed + 40 ? 1 : 0;
  return { steer, throttle, brake, handbrake: 0 };
}

export function stepCar(car, input, dt) {
  const def = car.def;
  const top = def.top * (car.boost > 0 ? 1.18 : 1);
  if (car.boost > 0) car.boost -= dt;
  if (car.boostCooldown > 0) car.boostCooldown -= dt;

  // Longitudinal: throttle pulls forward, brake sheds speed fast.
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const fSpeed = car.vx * forwardX + car.vy * forwardY;
  let accel = 0;
  if (input.throttle) accel += def.accel;
  if (input.brake) accel -= def.accel * 1.9;
  accel -= fSpeed * 0.12; // drag grows with speed
  let newSpeed = fSpeed + accel * dt;
  if (newSpeed > top) newSpeed = top;
  if (newSpeed < -120) newSpeed = -120;

  // Steering: sharper at low speed, and a handbrake breaks the rear loose.
  const steerAuthority = 2.6 * Math.min(1, Math.abs(newSpeed) / 160 + 0.25);
  const handbrake = input.handbrake ? 1 : 0;
  car.angle += input.steer * steerAuthority * dt * Math.sign(newSpeed || 1) * (handbrake ? 1.5 : 1);

  // Split velocity into forward and lateral; grip kills lateral slide, unless
  // the handbrake is down (drift) or the car is off the asphalt.
  const latX = -forwardY;
  const latY = forwardX;
  let lSpeed = car.vx * latX + car.vy * latY;
  const grip = def.grip * (handbrake ? 0.45 : 1) * (car.offroad ? 0.6 : 1);
  lSpeed *= Math.max(0, 1 - grip * dt * 2.2);
  car.drifting = handbrake && Math.abs(lSpeed) > 40;
  if (car.drifting) car.smoke += dt * 30;

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const nlx = -nfy;
  const nly = nfx;
  car.vx = nfx * newSpeed + nlx * lSpeed;
  car.vy = nfy * newSpeed + nly * lSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  // Off-road: dirt drags the car down hard.
  const near = nearestSample(car.x, car.y, car.sample);
  car.sample = near.index;
  car.s = near.s;
  car.offroad = near.dist > ROAD_HALF + CAR_WID * 0.4;
  if (car.offroad) {
    car.vx *= Math.max(0, 1 - 1.4 * dt);
    car.vy *= Math.max(0, 1 - 1.4 * dt);
    car.speed = Math.hypot(car.vx, car.vy);
  }
  return car;
}

// Rubber-band: a rival far behind the player gains a little pace, one far
// ahead loses a little — the field stays close for a whole race.
export function rubberBand(car, playerProgress) {
  if (car.def.player) return 1;
  const gap = playerProgress - car.progress;
  if (gap > 400) return 1.06;
  if (gap < -400) return 0.96;
  return 1;
}

export { DT, MAX_SPEED, CAR_LEN, CAR_WID };
