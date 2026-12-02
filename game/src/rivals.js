// DUSTLINE GP — the field. One job: who races, in what order they line up,
// and what makes each car tellable apart at a glance (colour, number, roof
// shape, spoiler). The physics numbers live with the drivers in config.js.
import { DRIVERS } from './config.js';

// The player starts at the back of the grid (P6) and fights through the
// field — the race reads as a comeback from the first screenshot on.
export function gridOrder() {
  const rivals = DRIVERS.filter((d) => !d.player);
  return [...rivals, DRIVERS.find((d) => d.player)];
}

// Silhouette variants: each car reads differently even in a small frame.
export function silhouette(number) {
  const shapes = {
    7: { roof: 'round', spoiler: true, stripe: true },
    23: { roof: 'flat', spoiler: true, stripe: false },
    11: { roof: 'round', spoiler: false, stripe: true },
    44: { roof: 'flat', spoiler: true, stripe: true },
    8: { roof: 'round', spoiler: false, stripe: false },
    31: { roof: 'flat', spoiler: false, stripe: true },
  };
  return shapes[number] || { roof: 'round', spoiler: false, stripe: false };
}

export function driverByNumber(number) {
  return DRIVERS.find((d) => d.number === number);
}
