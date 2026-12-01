// The day clock: one full day is DAY_LENGTH seconds. Dawn, day, dusk and night
// each change what is safe: wolves only hunt after dusk, and the light level
// drives the darkness the renderer paints over the world.
export const DAY_LENGTH = 120;
export const DAWN_END = 15;
export const DAY_END = 75;
export const DUSK_END = 90;

export class DayClock {
  constructor() {
    this.time = 30; // seconds into the current day; start mid-morning
    this.day = 1;
    this.paused = false;
  }

  get phase() {
    if (this.time < DAWN_END) return 'dawn';
    if (this.time < DAY_END) return 'day';
    if (this.time < DUSK_END) return 'dusk';
    return 'night';
  }

  get isNight() {
    return this.phase === 'night';
  }

  get isDay() {
    return this.phase === 'day' || this.phase === 'dawn';
  }

  // 1.0 at noon, ~0.22 in deep night. Smooth through dawn and dusk.
  get light() {
    const t = this.time;
    if (t < DAWN_END) return 0.45 + 0.55 * (t / DAWN_END);
    if (t < DAY_END) return 1;
    if (t < DUSK_END) return 1 - 0.78 * ((t - DAY_END) / (DUSK_END - DAY_END));
    return 0.22;
  }

  get phaseLabel() {
    return { dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' }[this.phase];
  }

  update(dt) {
    if (this.paused) return;
    this.time += dt;
    if (this.time >= DAY_LENGTH) {
      this.time -= DAY_LENGTH;
      this.day += 1;
    }
  }

  setTime(seconds, day = 1) {
    this.time = seconds;
    this.day = day;
  }
}
