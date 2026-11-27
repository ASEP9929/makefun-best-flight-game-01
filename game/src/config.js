// Skylark Ridge Run — tuning constants and the three sorties.
// One clear job: every number the flight model, the course and the renderer
// share lives here, so a sortie can be retuned without touching the physics.

export const STEP = 1 / 60;
export const FIELD_WIDTH = 1280;
export const FIELD_HEIGHT = 800;

/** Knots. Below this the wing stops flying and the nose drops. */
export const STALL_SPEED = 55;
/** Knots. The fastest the Skylark's engine can push her level. */
export const MAX_SPEED = 210;
/** Knots. Touch down any faster and the gear folds. */
export const LANDING_SPEED = 95;
/** Feet. The valley floor the course runs over. */
export const GROUND_LEVEL = 0;
/** Feet per second the engine adds at full throttle, level. */
export const CLIMB_RATE = 26;
/** Feet. How close a ring's centre must be to count as flown through. */
export const RING_RADIUS = 55;
/** Metres between the runway threshold and the first ring. */
export const COURSE_LEAD_IN = 900;
/** Metres between one ring and the next. */
export const RING_SPACING = 620;
/** Metres of flat runway past the last ring before the strip ends. */
export const RUNWAY_LENGTH = 1500;

/**
 * A sortie: its name, the sky it flies in, how many rings guard the valley,
 * how much fuel it carries, and how hard the wind pushes. Picked on the title
 * screen with keys 1, 2 or 3.
 */
export const MISSIONS = [
  {
    id: 'ridge-run',
    name: 'Ridge Ring Run',
    blurb: 'Eight rings down Skylark Valley, then bring her home on the strip.',
    seed: 11,
    rings: 8,
    fuel: 100,
    wind: 0,
    palette: 'day',
    parTime: 150,
  },
  {
    id: 'dusk-mail',
    name: 'Dusk Mail Run',
    blurb: 'Ten rings at last light, fuel tight, turns tighter. Mind the ridges.',
    seed: 47,
    rings: 10,
    fuel: 78,
    wind: 4,
    palette: 'dusk',
    parTime: 190,
  },
  {
    id: 'storm-rescue',
    name: 'Storm Rescue',
    blurb: 'Six rings through the squall to the stranded hiker, then land in gusts.',
    seed: 83,
    rings: 6,
    fuel: 88,
    wind: 14,
    palette: 'storm',
    parTime: 130,
  },
];

/** Sky, ridge and ground colours per palette, top of sky to valley floor. */
export const PALETTES = {
  day: {
    skyTop: '#2f6fd0', skyMid: '#7fb2e8', skyLow: '#cfe6f7',
    sun: '#fff3b0', sunGlow: 'rgba(255, 240, 170, 0.55)',
    ridgeFar: '#7d9cc4', ridgeNear: '#4d7a52', ground: '#6f9a58',
    groundFar: '#8fb573', river: '#5d9bd6', runway: '#3c3f45', runwayEdge: '#f2f2e8',
    cloud: 'rgba(255, 255, 255, 0.92)', haze: 'rgba(207, 230, 247, 0.5)',
  },
  dusk: {
    skyTop: '#2c2350', skyMid: '#b45a6e', skyLow: '#ffb37a',
    sun: '#ffdf9e', sunGlow: 'rgba(255, 170, 90, 0.6)',
    ridgeFar: '#6b4a72', ridgeNear: '#3d3348', ground: '#5c4a3a',
    groundFar: '#7a5c44', river: '#c97a5e', runway: '#33302e', runwayEdge: '#f2e2c8',
    cloud: 'rgba(255, 190, 150, 0.85)', haze: 'rgba(255, 179, 122, 0.45)',
  },
  storm: {
    skyTop: '#232c33', skyMid: '#4d5c63', skyLow: '#8a9a94',
    sun: '#dfe8dd', sunGlow: 'rgba(220, 230, 220, 0.3)',
    ridgeFar: '#4a5650', ridgeNear: '#2f3a33', ground: '#44503f',
    groundFar: '#5a6b52', river: '#4d6a6a', runway: '#2e3134', runwayEdge: '#d8d8c8',
    cloud: 'rgba(40, 48, 52, 0.9)', haze: 'rgba(138, 154, 148, 0.55)',
  },
};

/** Score for a clean ring, plus a bonus that shrinks the longer a sortie takes. */
export const SCORE_RING = 100;
export const SCORE_LANDING = 250;
export const SCORE_FUEL_BONUS_PER_PCT = 4;
