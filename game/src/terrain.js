// Skylark Valley: the ground the Skylark flies over. Ridges rise on both
// sides of a winding valley floor, a river threads the floor, and a grass
// strip waits at the end of the course. Everything is a pure function of
// distance down the valley, so the renderer and the flight model agree.

import { makeNoise1D, makeRng } from './random.js';

/** Metres. Half the valley floor's width; the ridges start beyond it. */
const VALLEY_HALF = 260;
/** Feet. How high the far ridge crest sits above the floor, on average. */
const RIDGE_HEIGHT = 900;
/** Feet. How high the near ridge crest sits above the floor, on average. */
const NEAR_RIDGE_HEIGHT = 620;

/**
 * Build a valley for one sortie. `seed` fixes the ridge shapes, the river's
 * wander and the cloud drift, so the same sortie always flies the same valley.
 */
export function makeTerrain(seed) {
  const ridgeNoise = makeNoise1D(seed * 7 + 3);
  const nearNoise = makeNoise1D(seed * 13 + 5);
  const groundNoise = makeNoise1D(seed * 29 + 11);
  const riverNoise = makeNoise1D(seed * 41 + 17);
  const rng = makeRng(seed * 101 + 7);

  /** The river's lateral offset, in metres, at distance `z` down the valley. */
  function riverAt(z) {
    return riverNoise(z / 900) * 130;
  }

  /** Rolling hill height, in feet, at lateral `x` (metres) and distance `z`. */
  function groundAt(x, z) {
    const ax = Math.abs(x);
    if (ax <= VALLEY_HALF) {
      // The floor itself rolls gently, higher toward the ridges.
      return 18 + groundNoise(z / 420) * 26 + (ax / VALLEY_HALF) * 40;
    }
    const climb = (ax - VALLEY_HALF) / 320;
    const crest = NEAR_RIDGE_HEIGHT * (0.55 + 0.45 * nearNoise(z / 640 + 4));
    return 58 + crest * Math.min(1, climb) + groundNoise(z / 300 + 9) * 30;
  }

  /** Far ridge crest height, in feet, at distance `z`. */
  function ridgeFarAt(z) {
    return RIDGE_HEIGHT * (0.6 + 0.4 * ridgeNoise(z / 780 + 2));
  }

  /** Near ridge crest height, in feet, at distance `z`. */
  function ridgeNearAt(z) {
    return NEAR_RIDGE_HEIGHT * (0.6 + 0.4 * nearNoise(z / 520 + 6));
  }

  /** Clouds: fixed puffs placed over the valley, drifting slowly with time. */
  const clouds = [];
  for (let i = 0; i < 26; i += 1) {
    clouds.push({
      x: (rng() * 2 - 1) * 1400,
      z: 300 + rng() * 9000,
      y: 1500 + rng() * 1600,
      size: 90 + rng() * 190,
      speed: 6 + rng() * 10,
    });
  }

  /** Pines dotted on the near slopes, fixed per seed. */
  const trees = [];
  for (let i = 0; i < 140; i += 1) {
    const side = rng() < 0.5 ? -1 : 1;
    trees.push({
      x: side * (VALLEY_HALF + 30 + rng() * 420),
      z: 200 + rng() * 9800,
      size: 14 + rng() * 22,
    });
  }

  return { riverAt, groundAt, ridgeFarAt, ridgeNearAt, clouds, trees, valleyHalf: VALLEY_HALF };
}

/**
 * Project a world point into screen space for the chase camera.
 * `cam` is the plane ({x, z, altitude}), `point` is {x, z, y} in feet/metres,
 * `view` carries the canvas centre, the horizon line and the focal length.
 * Points behind the camera return null; nearer points grow larger, fast.
 */
export function projectPoint(cam, point, view) {
  const dz = point.z - cam.z;
  if (dz < 12) return null;
  const s = view.focal / (dz + view.focal * 0.55);
  return {
    x: view.cx + (point.x - cam.x) * s + view.rollShift,
    y: view.horizonY + (cam.altitude - point.y) * s * 0.9,
    scale: s,
    depth: dz,
  };
}
