import { describe, it, expect } from 'vitest';
import { eligibleEnemyTypes, currentSpawnInterval, isSpawnWindowOpen, EnemyType } from '../../src/content/waveSchedule';

describe('waveSchedule', () => {
  describe('eligibleEnemyTypes', () => {
    it('returns only husk at t=0', () => {
      expect(eligibleEnemyTypes(0)).toEqual(['husk']);
    });

    it('adds mote at t=60', () => {
      expect(eligibleEnemyTypes(60)).toContain('mote');
      expect(eligibleEnemyTypes(60)).toContain('husk');
      expect(eligibleEnemyTypes(60).length).toBe(2);
    });

    it('adds echo at t=150', () => {
      expect(eligibleEnemyTypes(150)).toContain('echo');
      expect(eligibleEnemyTypes(150).length).toBe(3);
    });

    it('adds splinter at t=240', () => {
      expect(eligibleEnemyTypes(240).length).toBe(4);
    });

    it('all 5 types at t=330 (5:30)', () => {
      const types = eligibleEnemyTypes(330);
      expect(types).toEqual(expect.arrayContaining<EnemyType>(['husk', 'mote', 'echo', 'splinter', 'effigy']));
      expect(types.length).toBe(5);
    });

    it('returns empty when spawn window is closed', () => {
      expect(eligibleEnemyTypes(400)).toEqual([]);
    });
  });

  describe('currentSpawnInterval', () => {
    it('returns base interval before ramp', () => {
      expect(currentSpawnInterval(0)).toBeCloseTo(1.5);
      expect(currentSpawnInterval(329)).toBeCloseTo(1.5);
    });

    it('halves at t=330 (one doubling)', () => {
      expect(currentSpawnInterval(330)).toBeCloseTo(0.75);
    });

    it('quarters at t=360 (two doublings)', () => {
      expect(currentSpawnInterval(360)).toBeCloseTo(0.375);
    });
  });

  describe('isSpawnWindowOpen', () => {
    it('is open from 0:00 through 6:29', () => {
      expect(isSpawnWindowOpen(0)).toBe(true);
      expect(isSpawnWindowOpen(389)).toBe(true);
    });

    it('closes at 6:30 (390s)', () => {
      expect(isSpawnWindowOpen(390)).toBe(false);
      expect(isSpawnWindowOpen(1000)).toBe(false);
    });
  });
});
