// DUSTLINE GP — the circuit. One job: the track's shape, its samples, and
// everything that answers "where on the track is this?" (nearest point, lap
// progress, sections, boost pads, grid slots). Nothing here draws or drives.
import { ROAD_HALF, BOOST_S, BOOST_LANE } from './config.js';

// Control points of the closed loop, in world units. The loop runs east along
// the bottom straight, up the right side through the sweeper, west along the
// top through the esses, and back down the left side through the hairpin.
const CONTROL = [
  [480, 1240], [950, 1285], [1500, 1265], [1900, 1200],
  [2140, 950], [2050, 640], [1700, 470], [1400, 520],
  [1200, 370], [950, 500], [700, 410], [420, 600],
  [380, 900], [420, 1150],
];

const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1
    + (-p0 + p2) * t
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function rawSamples() {
  const n = CONTROL.length;
  const dense = [];
  const PER = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < PER; k++) {
      const t = k / PER;
      dense.push({
        x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }
  // Resample to equal arc-length spacing so `s` is honest distance.
  const cum = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = cum[dense.length];
  const step = total / SAMPLES;
  const out = [];
  let j = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const target = i * step;
    while (j < dense.length - 1 && cum[j + 1] < target) j++;
    const segLen = cum[j + 1] - cum[j] || 1;
    const f = (target - cum[j]) / segLen;
    const a = dense[j];
    const b = dense[(j + 1) % dense.length];
    const x = a.x + (b.x - a.x) * f;
    const y = a.y + (b.y - a.y) * f;
    const nx = dense[(j + 2) % dense.length];
    const px = dense[(j - 1 + dense.length) % dense.length];
    const angle = Math.atan2(nx.y - px.y, nx.x - px.x);
    out.push({ x, y, angle, s: target, curv: 0 });
  }
  for (let i = 0; i < SAMPLES; i++) {
    const prev = out[(i - 1 + SAMPLES) % SAMPLES];
    const next = out[(i + 1) % SAMPLES];
    let d = next.angle - prev.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    out[i].curv = d / (step * 2);
  }
  return { samples: out, length: total };
}

export const TRACK = rawSamples();

// Named stretches of the lap, as fractions of total length. The HUD flashes
// the name when a driver enters a new stretch.
const SECTIONS = [
  [0.0, 0.16, 'SUNSET STRAIGHT'],
  [0.16, 0.34, 'COYOTE SWEEPER'],
  [0.34, 0.56, 'COPPER ESSES'],
  [0.56, 0.74, 'JACKRABBIT HAIRPIN'],
  [0.74, 0.9, 'REDROCK RISE'],
  [0.9, 1.01, 'SUNSET STRAIGHT'],
];

export function sectionAt(sFrac) {
  for (const [lo, hi, name] of SECTIONS) {
    if (sFrac >= lo && sFrac < hi) return name;
  }
  return 'SUNSET STRAIGHT';
}

export function sampleAt(s) {
  const L = TRACK.length;
  let wrapped = ((s % L) + L) % L;
  const idx = Math.floor((wrapped / L) * SAMPLES) % SAMPLES;
  return TRACK.samples[idx];
}

// Nearest centreline sample to (x, y). `hint` is the last known sample index;
// the search stays local around it (cars move continuously), with a full scan
// when there is no hint yet.
export function nearestSample(x, y, hint) {
  const pts = TRACK.samples;
  let best = -1;
  let bestD = Infinity;
  const consider = (i) => {
    const p = pts[((i % SAMPLES) + SAMPLES) % SAMPLES];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) {
      bestD = d;
      best = ((i % SAMPLES) + SAMPLES) % SAMPLES;
    }
  };
  if (hint == null) {
    for (let i = 0; i < SAMPLES; i += 2) consider(i);
  } else {
    for (let k = -48; k <= 48; k++) consider(hint + k);
  }
  return { index: best, dist: Math.sqrt(bestD), s: pts[best].s };
}

export function roadHalf() {
  return ROAD_HALF;
}

// Boost pads: positions on the main straight, one per lane offset.
export function boostPads() {
  return BOOST_S.map((frac, i) => {
    const p = sampleAt(frac * TRACK.length);
    const nx = Math.cos(p.angle + Math.PI / 2);
    const ny = Math.sin(p.angle + Math.PI / 2);
    return {
      x: p.x + nx * BOOST_LANE[i],
      y: p.y + ny * BOOST_LANE[i],
      angle: p.angle,
      s: p.s,
      lit: 0,
    };
  });
}

// Grid slot `i` (0 = pole): two columns behind the start line, staggered.
export function gridPose(i) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const back = 70 + row * 62;
  const p = sampleAt(TRACK.length - back);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const lane = col === 0 ? -24 : 24;
  return { x: p.x + nx * lane, y: p.y + ny * lane, angle: p.angle };
}
