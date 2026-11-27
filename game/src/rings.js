// The course: a line of glowing rings down the valley and a grass strip at
// its end. Rings wander with the valley so the pilot flies the terrain, not
// a straight line, and the strip sits past the last ring for the landing.

import { COURSE_LEAD_IN, RING_SPACING, RUNWAY_LENGTH } from './config.js';
import { makeNoise1D, makeRng } from './random.js';

/**
 * Lay out a course for one sortie. Rings start after a lead-in, one every
 * RING_SPACING metres, their centres wandering sideways and up and down with
 * the valley; the strip begins a short way past the last ring.
 */
export function makeCourse(mission, terrain) {
  const wander = makeNoise1D(mission.seed * 3 + 2);
  const height = makeNoise1D(mission.seed * 5 + 9);
  const rng = makeRng(mission.seed * 17 + 1);
  const rings = [];
  for (let i = 0; i < mission.rings; i += 1) {
    const z = COURSE_LEAD_IN + i * RING_SPACING;
    const x = wander(z / 1100) * 190;
    const y = 240 + height(z / 900 + 3) * 150 + (i === 0 ? 60 : 0);
    rings.push({
      index: i,
      x,
      y: Math.max(120, y),
      z,
      hue: i % 3 === 0 ? '#ffd34d' : i % 3 === 1 ? '#59d68a' : '#5db7f5',
      passed: false,
    });
  }
  const stripZ = COURSE_LEAD_IN + (mission.rings - 1) * RING_SPACING + 700;
  const runway = { z: stripZ, length: RUNWAY_LENGTH, x: wander(stripZ / 1100) * 120 };
  void rng;
  void terrain;
  return { rings, runway };
}

/** The next ring the pilot must fly through, or null when the course is done. */
export function nextRing(course, plane) {
  for (const ring of course.rings) {
    if (!ring.passed && ring.z >= plane.z - 40) return ring;
  }
  return null;
}

/** How far, in metres, the next ring lies ahead of the plane. */
export function distanceToRing(course, plane) {
  const ring = nextRing(course, plane);
  return ring === null ? 0 : Math.max(0, ring.z - plane.z);
}
