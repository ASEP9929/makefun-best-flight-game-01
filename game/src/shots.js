// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// flight model forward from a fresh sortie for a fixed number of steps,
// steered by a simple autopilot (aim at the next ring, keep the speed up,
// flare for the strip), so the frame is what a real flight looks like and
// the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_CRASH, EVENT_LANDED, EVENT_RING, landingBonus, stepPlane } from './plane.js';
import { nextRing } from './rings.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 400;
const SAMPLE = 1 / 30;

/** Steer toward the next ring (or the strip): bank toward the heading that
 *  points at it, pitch to its height. */
function autopilot(plane, course, terrain) {
  const ring = nextRing(course, plane);
  let targetX = course.runway.x;
  let targetY = 6;
  let throttle;
  if (ring !== null) {
    targetX = ring.x;
    targetY = ring.y;
    throttle = plane.speed < 150 ? 1 : plane.speed > 185 ? -1 : 0.2;
  } else {
    // Course done: bleed speed for the strip, then hold a shallow descent.
    throttle = plane.speed > 92 ? -1 : 0.25;
    if (plane.altitude < 40 && plane.speed < 100) targetY = 4;
  }
  const dz = Math.max(50, (ring !== null ? ring.z : course.runway.z) - plane.z);
  const desiredHeading = (Math.atan2(targetX - plane.x, dz) * 180) / Math.PI;
  let headingError = desiredHeading - plane.heading;
  headingError = ((headingError + 540) % 360) - 180;
  const roll = Math.max(-1, Math.min(1, headingError / 18));
  const dy = targetY - plane.altitude;
  const pitch = Math.max(-1, Math.min(1, dy / 130));
  return { pitch, roll, throttle };
}

/** Advance the world `seconds` of flight under the autopilot, one STEP at a time. */
function flyForward(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const ring = nextRing(world.course, world.plane);
    const events = stepPlane(
      world.plane,
      autopilot(world.plane, world.course, world.terrain),
      STEP,
      world.mission.wind,
      world.terrain.groundAt(world.plane.x, world.plane.z),
      ring,
      ring === null ? world.course.runway : null,
    );
    if (events & EVENT_CRASH) break;
    if (events & EVENT_LANDED) break;
    if (ring !== null && events & EVENT_RING) ring.passed = true;
  }
  void SAMPLE;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    // Mid-flight: a third of the rings behind her, the next hoop glowing ahead.
    flyForward(world, PLAY_SECONDS);
    world.message = 'RING 3 OF 8 — +100';
    world.messageAge = 0.4;
    return 'play';
  }
  if (name === 'end') {
    // Flown to the end of the course: wheels down on the strip, sortie done.
    flyForward(world, END_LIMIT_SECONDS);
    if (world.plane.landed) {
      world.plane.score += landingBonus(world.plane);
      return 'done';
    }
    return 'over';
  }
  // Start: rolling down the strip, throttle up, nose light.
  flyForward(world, START_SECONDS);
  return 'title';
}
