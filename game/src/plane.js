// The Skylark's flight model: throttle, pitch, roll and the air's answer.
// Speed, lift, stall, turns, fuel burn and the ground all live here, and
// nowhere else, so the game, the autopilot and the screenshots fly one plane.

import {
  CLIMB_RATE, GROUND_LEVEL, LANDING_SPEED, MAX_SPEED, SCORE_FUEL_BONUS_PER_PCT, SCORE_LANDING, SCORE_RING, STALL_SPEED,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_LANDED = 4;
export const EVENT_FUEL_EMPTY = 8;
export const EVENT_MISSION_DONE = 16;

/** A fresh Skylark sitting on the strip, engine idling, ready to roll. */
export function createPlane(mission) {
  return {
    x: 0,
    z: 0,
    altitude: 4,
    heading: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: mission.fuel,
    damage: 0,
    score: 0,
    ringsPassed: 0,
    time: 0,
    airborne: false,
    crashed: false,
    landed: false,
    verticalSpeed: 0,
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Step the plane one tick. `input` is {pitch, roll, throttle} in -1..1 (the
 * throttle stick is a delta per second), `wind` is the sortie's crosswind in
 * knots, `ground` the terrain height under the plane, `ring` the next ring or
 * null, and `runway` the strip {z, length} when the course is done.
 * Returns an event bitmask; the plane's fields carry the rest.
 */
export function stepPlane(plane, input, dt, wind, ground, ring, runway) {
  if (plane.crashed || plane.landed) return EVENT_NONE;
  let events = EVENT_NONE;
  plane.time += dt;

  // Throttle stick: push to spool up, pull to spool down. The engine answers
  // slowly, so a pilot plans ahead instead of stabbing at it.
  plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.55, 0, 1);

  // Speed chases the throttle's target, faster when the nose is down.
  const targetSpeed = 42 + plane.throttle * (MAX_SPEED - 42) + plane.pitch * 0.9;
  plane.speed = lerp(plane.speed, Math.max(0, targetSpeed), 1 - Math.exp(-dt * 0.45));
  if (plane.speed < 1 && plane.throttle < 0.05) plane.speed = 0;

  // Roll answers the stick at once; the turn follows the bank, and the nose
  // follows the turn. A steep bank without speed bleeds lift. On the ground
  // the wheels hold her straight: she only turns once she is flying.
  // A full 52-degree bank turns about 9 degrees a second at cruise — fast
  // enough to chase a ring, slow enough to stay in the valley.
  const rollTarget = clamp(input.roll, -1, 1) * 52;
  plane.roll = lerp(plane.roll, rollTarget, 1 - Math.exp(-dt * 3.2));
  const turnRate = plane.airborne ? (plane.roll / 52) * 9 * Math.min(1, plane.speed / 120) : 0;
  plane.heading += turnRate * dt;
  plane.heading = ((plane.heading + 540) % 360) - 180;

  // Pitch answers the stick; below stall speed the wing gives up and the
  // nose drops on its own, which is how hurried pilots meet the valley.
  const stalled = plane.airborne && plane.speed < STALL_SPEED;
  const pitchTarget = clamp(input.pitch, -1, 1) * 14;
  plane.pitch = lerp(plane.pitch, stalled ? -9 : pitchTarget, 1 - Math.exp(-dt * 2.4));

  // Climb from pitch and speed; a banked turn costs climb. The crosswind
  // shoves the plane sideways, more when slow.
  const lift = plane.airborne ? 1 : 0;
  const climb = Math.sin((plane.pitch * Math.PI) / 180) * plane.speed * 0.9 * lift
    + (plane.throttle - 0.35) * CLIMB_RATE * 0.35 * lift;
  plane.verticalSpeed = lerp(plane.verticalSpeed, climb, 1 - Math.exp(-dt * 1.8));
  plane.altitude += plane.verticalSpeed * dt * 0.6;

  // Forward and sideways motion, in metres down the valley and across it.
  const forward = (plane.speed * 0.514444 * dt) / 1;
  const headingRad = (plane.heading * Math.PI) / 180;
  plane.z += Math.cos(headingRad) * forward;
  plane.x += Math.sin(headingRad) * forward;
  plane.x += wind * 0.514444 * dt * (plane.airborne ? 0.35 : 0.05);
  // The valley walls push back: drifting wide costs speed, not the flight.
  if (Math.abs(plane.x) > 700) {
    plane.x = Math.sign(plane.x) * 700;
    plane.speed *= 1 - dt * 0.25;
  }

  // Rotation speed: fast enough and she lifts off the strip, clearing the
  // rolling ground under her by a safe margin.
  if (!plane.airborne && plane.speed > 62) {
    plane.airborne = true;
    plane.altitude = Math.max(plane.altitude, ground + 8);
  }

  // Fuel burns with throttle; an empty tank is a glider with a deadline.
  plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.55);
  if (plane.fuel <= 0 && plane.throttle > 0) {
    plane.throttle = 0;
    events |= EVENT_FUEL_EMPTY;
  }

  // The ground is the one unforgiving instrument. Touch it gently on the
  // strip, slow and level, and it is a landing; meet it flying anywhere
  // else, and it is a crash. Rolling on her wheels, she just sits on it.
  const floor = Math.max(GROUND_LEVEL, ground);
  if (plane.altitude <= floor) {
    plane.altitude = floor;
    if (!plane.airborne) {
      plane.verticalSpeed = 0;
    } else {
      const onStrip = runway !== null && plane.z >= runway.z && plane.z <= runway.z + runway.length
        && Math.abs(plane.x - runway.x) < 26 && Math.abs(plane.heading) < 12;
      const gentle = plane.speed <= LANDING_SPEED && plane.verticalSpeed > -14 && Math.abs(plane.roll) < 18;
      if (onStrip && gentle) {
        plane.landed = true;
        plane.speed = Math.max(0, plane.speed - 60 * dt);
        events |= EVENT_LANDED | EVENT_MISSION_DONE;
      } else {
        plane.crashed = true;
        plane.damage = 100;
        events |= EVENT_CRASH;
      }
    }
  }

  // A ring counts when the plane crosses its gate inside the hoop.
  if (ring !== null && plane.z >= ring.z && plane.z - forward <= ring.z) {
    const dx = plane.x - ring.x;
    const dy = plane.altitude - ring.y;
    if (Math.hypot(dx, dy * 0.6) <= 62) {
      plane.ringsPassed += 1;
      plane.score += SCORE_RING;
      events |= EVENT_RING;
    }
  }

  return events;
}

/** Points for bringing her home: the landing plus what the tanks still hold. */
export function landingBonus(plane) {
  return SCORE_LANDING + Math.round(plane.fuel) * SCORE_FUEL_BONUS_PER_PCT;
}
