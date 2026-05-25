export type EnemyType = 'husk' | 'mote' | 'echo' | 'splinter' | 'effigy';

interface ScheduleEntry {
  type: EnemyType;
  unlockTime: number; // seconds since run start
}

const SCHEDULE: readonly ScheduleEntry[] = [
  { type: 'husk',     unlockTime: 0 },
  { type: 'mote',     unlockTime: 60 },   // 1:00
  { type: 'echo',     unlockTime: 150 },  // 2:30
  { type: 'splinter', unlockTime: 240 },  // 4:00
  { type: 'effigy',   unlockTime: 330 },  // 5:30
];

const SPAWN_INTERVAL_BASE = 3.0;       // seconds between spawns at start
const RAMP_START_TIME = 330;           // 5:30 — density ramp begins
const DENSITY_DOUBLE_INTERVAL = 30;    // every 30s past ramp start, density doubles
const SPAWN_WINDOW_END = 390;          // 6:30 — Stillness begins, no more spawns

export function eligibleEnemyTypes(time: number): EnemyType[] {
  if (!isSpawnWindowOpen(time)) return [];
  return SCHEDULE.filter((e) => time >= e.unlockTime).map((e) => e.type);
}

export function currentSpawnInterval(time: number): number {
  if (time < RAMP_START_TIME) return SPAWN_INTERVAL_BASE;
  const rampElapsed = time - RAMP_START_TIME;
  const doublings = Math.floor(rampElapsed / DENSITY_DOUBLE_INTERVAL) + 1;
  return SPAWN_INTERVAL_BASE / Math.pow(2, doublings);
}

export function isSpawnWindowOpen(time: number): boolean {
  return time < SPAWN_WINDOW_END;
}
