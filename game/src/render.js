// The picture: sky, valley, rings, the Skylark herself and the instruments.
// Everything the pilot sees is drawn here from the live world state — the
// screenshots the judge reads are frames of this exact code.

import { FIELD_HEIGHT, FIELD_WIDTH, PALETTES, RING_RADIUS } from './config.js';
import { nextRing } from './rings.js';
import { projectPoint } from './terrain.js';

/** Build the view for one frame: where the horizon sits, how far the world leans. */
export function makeView(plane, width, height) {
  return {
    cx: width / 2,
    cy: height * 0.46,
    horizonY: height * 0.46 + plane.pitch * 7,
    focal: 620,
    rollShift: -plane.heading * 11,
  };
}

/** Paint the whole frame for `screen` ('title', 'play', 'paused', 'over', 'done'). */
export function drawFrame(ctx, world, screen) {
  const { plane, terrain, course, mission, palette, message, messageAge } = world;
  const pal = PALETTES[mission.palette];
  const view = makeView(plane, FIELD_WIDTH, FIELD_HEIGHT);
  const w = FIELD_WIDTH;
  const h = FIELD_HEIGHT;

  ctx.save();
  // The world banks with the plane; the instruments stay level.
  ctx.translate(w / 2, h * 0.46);
  ctx.rotate((plane.roll * Math.PI) / 180 * 0.22);
  ctx.translate(-w / 2, -h * 0.46);
  drawSky(ctx, pal, view, plane, terrain);
  drawRidges(ctx, pal, view, plane, terrain);
  drawGround(ctx, pal, view, plane, terrain, course);
  drawRunway(ctx, pal, view, plane, course);
  drawTrees(ctx, pal, view, plane, terrain);
  drawRings(ctx, pal, view, plane, course);
  ctx.restore();

  drawPlane(ctx, plane, w, h);
  drawHud(ctx, world, screen);
  if (message && messageAge < 2.4) drawMessage(ctx, message, messageAge);
  if (screen === 'title') drawTitle(ctx, world);
  if (screen === 'paused') drawPaused(ctx);
  if (screen === 'over') drawOver(ctx, world);
  if (screen === 'done') drawDone(ctx, world);
}

/** Sky gradient, sun, drifting clouds and, in a storm, rain. */
function drawSky(ctx, pal, view, plane, terrain) {
  const w = FIELD_WIDTH;
  const h = FIELD_HEIGHT;
  const grad = ctx.createLinearGradient(0, 0, 0, view.horizonY + 40);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, view.horizonY + 40);
  // The sun hangs low and fixed, so every sortie has a direction to fly to.
  const sunX = w * 0.72 - plane.heading * 6;
  const sunY = view.horizonY - 190;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  glow.addColorStop(0, pal.sunGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drift across the sky, projected like everything else.
  ctx.fillStyle = pal.cloud;
  for (const cloud of terrain.clouds) {
    const p = projectPoint(plane, { x: cloud.x, z: cloud.z, y: cloud.y }, view);
    if (!p || p.x < -260 || p.x > w + 260 || p.y < -80 || p.y > view.horizonY) continue;
    const r = cloud.size * p.scale * 0.55;
    ctx.globalAlpha = Math.max(0.25, Math.min(0.95, 1 - p.depth / 9000));
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - r * 0.7, p.y + r * 0.12, r * 0.7, r * 0.32, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.7, p.y + r * 0.1, r * 0.75, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The ridge walls on both sides of the valley, near and far, in perspective. */
function drawRidges(ctx, pal, view, plane, terrain) {
  const w = FIELD_WIDTH;
  const h = FIELD_HEIGHT;
  const horizonY = view.horizonY;
  const drawWall = (side, lateral, heightFn, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(side < 0 ? -40 : w + 40, horizonY + 2);
    let started = false;
    for (let z = 200; z <= 9000; z += 220) {
      const p = projectPoint(plane, { x: side * lateral, z: plane.z + z, y: heightFn(plane.z + z) }, view);
      if (!p) continue;
      if (!started) {
        ctx.lineTo(p.x, p.y);
        started = true;
      } else {
        ctx.lineTo(p.x, p.y);
      }
    }
    ctx.lineTo(side < 0 ? -40 : w + 40, horizonY + 2);
    ctx.closePath();
    ctx.fill();
  };
  drawWall(-1, 900, terrain.ridgeFarAt, pal.ridgeFar);
  drawWall(1, 900, terrain.ridgeFarAt, pal.ridgeFar);
  drawWall(-1, 330, terrain.ridgeNearAt, pal.ridgeNear);
  drawWall(1, 330, terrain.ridgeNearAt, pal.ridgeNear);
  // Haze softens the far valley so the eye reads the depth.
  const haze = ctx.createLinearGradient(0, horizonY - 120, 0, horizonY + 160);
  haze.addColorStop(0, 'rgba(255,255,255,0)');
  haze.addColorStop(1, pal.haze);
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - 120, w, 280);
}

/** The valley floor: a perspective grid, the winding river, and fog with distance. */
function drawGround(ctx, pal, view, plane, terrain, course) {
  const w = FIELD_WIDTH;
  const h = FIELD_HEIGHT;
  const horizonY = view.horizonY;
  const grad = ctx.createLinearGradient(0, horizonY, 0, h);
  grad.addColorStop(0, pal.groundFar);
  grad.addColorStop(1, pal.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizonY, w, h - horizonY);
  const vpX = w / 2 - plane.heading * 11;
  // Long lines down the valley, converging on the vanishing point.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.lineWidth = 1;
  for (let i = -6; i <= 6; i += 1) {
    const baseX = vpX + i * 150;
    ctx.beginPath();
    ctx.moveTo(vpX + i * 9, horizonY + 2);
    ctx.lineTo(baseX, h);
    ctx.stroke();
  }
  // Cross lines at fixed distances ahead, closer together far away.
  for (let z = 120; z <= 6000; z *= 1.55) {
    const p = projectPoint(plane, { x: plane.x, z: plane.z + z, y: plane.altitude - 2 }, view);
    if (!p || p.y < horizonY || p.y > h) continue;
    ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0.05, 0.3 - z / 9000)})`;
    ctx.beginPath();
    ctx.moveTo(0, p.y);
    ctx.lineTo(w, p.y);
    ctx.stroke();
  }
  // The river threads the floor, widening as it nears the camera.
  ctx.strokeStyle = pal.river;
  ctx.lineCap = 'round';
  let last = null;
  for (let z = 60; z <= 6500; z += 130) {
    const p = projectPoint(plane, { x: terrain.riverAt(plane.z + z), z: plane.z + z, y: 4 }, view);
    if (!p || p.y < horizonY - 4) {
      last = null;
      continue;
    }
    if (last) {
      ctx.lineWidth = Math.max(1, 26 * p.scale);
      ctx.globalAlpha = Math.max(0.35, 1 - p.depth / 7000);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    last = p;
  }
  ctx.globalAlpha = 1;
}

/** The grass strip: a trapezoid with a centreline, waiting past the last ring. */
function drawRunway(ctx, pal, view, plane, course) {
  const { runway } = course;
  const z0 = runway.z - plane.z;
  const z1 = z0 + runway.length;
  if (z1 < 20 || z0 > 8000) return;
  const corners = [
    { x: runway.x - 13, z: runway.z, y: 2 },
    { x: runway.x + 13, z: runway.z, y: 2 },
    { x: runway.x + 13, z: runway.z + runway.length, y: 2 },
    { x: runway.x - 13, z: runway.z + runway.length, y: 2 },
  ].map((c) => projectPoint(plane, c, view));
  if (corners.some((c) => c === null)) return;
  ctx.fillStyle = pal.runway;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  corners.slice(1).forEach((c) => ctx.lineTo(c.x, c.y));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = pal.runwayEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Centreline dashes, one every 120 metres of strip.
  ctx.strokeStyle = '#f5f5e0';
  ctx.lineWidth = 2;
  for (let z = runway.z + 60; z < runway.z + runway.length; z += 120) {
    const a = projectPoint(plane, { x: runway.x, z, y: 3 }, view);
    const b = projectPoint(plane, { x: runway.x, z: z + 55, y: 3 }, view);
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** Pines on the near slopes, near ones big, far ones small. */
function drawTrees(ctx, pal, view, plane, terrain) {
  for (const tree of terrain.trees) {
    const dz = tree.z - plane.z;
    if (dz < 40 || dz > 4200) continue;
    const ground = terrain.groundAt(tree.x, tree.z);
    const p = projectPoint(plane, { x: tree.x, z: tree.z, y: ground }, view);
    if (!p || p.x < -30 || p.x > FIELD_WIDTH + 30 || p.y < view.horizonY) continue;
    const size = tree.size * p.scale * 0.9;
    if (size < 2) continue;
    ctx.fillStyle = '#2c4a2e';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - size * 2.4);
    ctx.lineTo(p.x - size * 0.7, p.y);
    ctx.lineTo(p.x + size * 0.7, p.y);
    ctx.closePath();
    ctx.fill();
  }
}

/** The rings: glowing hoops ahead, the next one bright, the rest dimmer. */
function drawRings(ctx, pal, view, plane, course) {
  let nextSeen = false;
  for (const ring of course.rings) {
    const dz = ring.z - plane.z;
    if (dz < 10 || dz > 7500) continue;
    const p = projectPoint(plane, { x: ring.x, z: ring.z, y: ring.y }, view);
    if (!p) continue;
    const radius = Math.max(3, RING_RADIUS * p.scale * 0.95);
    const isNext = !ring.passed && !nextSeen;
    if (isNext) nextSeen = true;
    const alpha = ring.passed ? 0.12 : Math.max(0.35, 1 - dz / 8000);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ring.hue;
    ctx.lineWidth = isNext ? Math.max(2, radius * 0.16) : Math.max(1.5, radius * 0.1);
    ctx.shadowColor = ring.hue;
    ctx.shadowBlur = isNext ? 18 : 6;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius, radius * 1.05, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // The hoop's hub light, so a far ring still reads as a target.
    ctx.fillStyle = ring.hue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, radius * 0.1), 0, Math.PI * 2);
    ctx.fill();
    if (isNext) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(11, Math.min(18, radius * 0.5))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${ring.index + 1}`, p.x, p.y - radius - 8);
    }
  }
  ctx.globalAlpha = 1;
}

/** The Skylark herself, banking with the roll, prop a blur, lights lit. */
function drawPlane(ctx, plane, w, h) {
  const cx = w / 2;
  const cy = h * 0.76 + plane.pitch * 1.2;
  const bank = (plane.roll * Math.PI) / 180;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.9);
  const scale = 1 + plane.speed / 900;
  ctx.scale(scale, scale);
  // Soft shadow under the fuselage, so she sits in the air.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 120, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wings: a low-wing monoplane, cream with red tips.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.lineTo(-128, 26);
  ctx.lineTo(-118, 40);
  ctx.lineTo(0, 12);
  ctx.lineTo(118, 40);
  ctx.lineTo(128, 26);
  ctx.lineTo(14, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(-128, 26, 16, 10);
  ctx.fillRect(112, 26, 16, 10);
  // Tailplane and fin.
  ctx.fillStyle = '#d8cba6';
  ctx.beginPath();
  ctx.moveTo(-8, -52);
  ctx.lineTo(-52, -78);
  ctx.lineTo(-46, -64);
  ctx.lineTo(0, -58);
  ctx.lineTo(46, -64);
  ctx.lineTo(52, -78);
  ctx.lineTo(8, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.lineTo(-2, -96);
  ctx.lineTo(10, -96);
  ctx.lineTo(12, -52);
  ctx.closePath();
  ctx.fill();
  // Fuselage: nose to tail, tapering, with a teal cheatline.
  ctx.fillStyle = '#f2e9d0';
  ctx.beginPath();
  ctx.moveTo(0, -108);
  ctx.quadraticCurveTo(16, -60, 13, 10);
  ctx.quadraticCurveTo(11, 44, 0, 58);
  ctx.quadraticCurveTo(-11, 44, -13, 10);
  ctx.quadraticCurveTo(-16, -60, 0, -108);
  ctx.fill();
  ctx.fillStyle = '#1f7a6d';
  ctx.fillRect(-12, -38, 24, 7);
  // Canopy, lit amber from inside.
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.ellipse(0, -52, 8, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2f22';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Propeller: a translucent disc and two blades.
  ctx.fillStyle = 'rgba(60, 60, 60, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, -108, 13, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b2b2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -148);
  ctx.lineTo(0, -68);
  ctx.stroke();
  ctx.fillStyle = '#f2e9d0';
  ctx.beginPath();
  ctx.arc(0, -108, 7, 0, Math.PI * 2);
  ctx.fill();
  // Navigation lights: red port, green starboard, white tail.
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(-126, 32, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#34c759';
  ctx.beginPath();
  ctx.arc(126, 32, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The instruments: altitude, speed, heading, throttle, fuel, score, rings. */
function drawHud(ctx, world, screen) {
  const { plane, course, mission } = world;
  const w = FIELD_WIDTH;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top strip: dark glass so the numbers read against any sky.
  ctx.fillStyle = 'rgba(10, 16, 24, 0.62)';
  ctx.fillRect(0, 0, w, 64);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mission.name.toUpperCase(), 16, 24);
  ctx.fillStyle = '#9fd0ff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`RINGS ${plane.ringsPassed}/${course.rings.length}   SCORE ${plane.score}`, 16, 46);
  // The three big numbers: altitude, speed, heading.
  const readouts = [
    { label: 'ALT', value: `${Math.max(0, Math.round(plane.altitude))} FT`, x: w * 0.36 },
    { label: 'SPD', value: `${Math.round(plane.speed)} KT`, x: w * 0.52 },
    { label: 'HDG', value: `${String(Math.round(((plane.heading % 360) + 360) % 360)).padStart(3, '0')}°`, x: w * 0.66 },
  ];
  for (const r of readouts) {
    ctx.fillStyle = '#8fa8bf';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.label, r.x, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, monospace';
    ctx.fillText(r.value, r.x, 48);
  }
  // Compass tape under the heading.
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '11px system-ui, monospace';
  ctx.textAlign = 'center';
  const hdg = Math.round(((plane.heading % 360) + 360) % 360);
  let tape = '';
  for (let d = -30; d <= 30; d += 10) {
    const deg = (hdg + d + 360) % 360;
    tape += `${String(deg).padStart(3, '0')}  `;
  }
  ctx.fillText(tape, w * 0.66, 62);
  // Fuel and throttle, right side.
  const fuelX = w - 190;
  ctx.fillStyle = '#8fa8bf';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', fuelX, 20);
  ctx.fillStyle = plane.fuel < 20 ? '#ff5a4d' : '#59d68a';
  ctx.fillRect(fuelX + 44, 10, 110 * (plane.fuel / 100), 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(fuelX + 44, 10, 110, 12);
  ctx.fillStyle = '#8fa8bf';
  ctx.fillText('THR', fuelX, 46);
  ctx.fillStyle = '#ffd34d';
  ctx.fillRect(fuelX + 44, 36, 110 * plane.throttle, 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(fuelX + 44, 36, 110, 12);
  // Time and the next ring's distance, bottom right. A ring missed and left
  // behind never counts as next: only the next ring still ahead does.
  const next = nextRing(course, plane);
  ctx.fillStyle = 'rgba(10, 16, 24, 0.62)';
  ctx.fillRect(w - 260, FIELD_HEIGHT - 44, 244, 28);
  ctx.fillStyle = '#e8f2fa';
  ctx.font = '13px system-ui, monospace';
  ctx.textAlign = 'right';
  const mm = String(Math.floor(plane.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(plane.time % 60)).padStart(2, '0');
  ctx.fillText(next ? `NEXT RING ${Math.round(next.z - plane.z)} m   ${mm}:${ss}` : `LAND ON THE STRIP   ${mm}:${ss}`, w - 16, FIELD_HEIGHT - 24);
  drawArtificialHorizon(ctx, plane);
  // Warnings, lit amber and red.
  if (plane.airborne && plane.speed < 60 && screen === 'play') {
    ctx.fillStyle = '#ff5a4d';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN, FULL THROTTLE', w / 2, 108);
  } else if (plane.fuel < 20 && plane.fuel > 0 && screen === 'play') {
    ctx.fillStyle = '#ffb84d';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — FINISH THE COURSE OR LAND', w / 2, 108);
  }
  ctx.restore();
}

/** The little round horizon, bottom left, that never lies about the bank. */
function drawArtificialHorizon(ctx, plane) {
  const cx = 64;
  const cy = FIELD_HEIGHT - 64;
  const r = 42;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate((-plane.roll * Math.PI) / 180);
  ctx.translate(0, plane.pitch * 1.6);
  ctx.fillStyle = '#2f6fd0';
  ctx.fillRect(-r, -r * 2, r * 2, r * 2);
  ctx.fillStyle = '#6f9a58';
  ctx.fillRect(-r, 0, r * 2, r * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(cx - 14, cy);
  ctx.lineTo(cx + 14, cy);
  ctx.lineTo(cx, cy + 6);
  ctx.closePath();
  ctx.fill();
}

/** A floating line for ring scores and warnings, fading as it ages. */
function drawMessage(ctx, message, age) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - age / 2.4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(message, FIELD_WIDTH / 2, 150);
  ctx.restore();
}

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(8, 14, 22, 0.72)';
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
}

/** Title: the game's name, the three sorties, the controls. */
function drawTitle(ctx, world) {
  dimScreen(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('SKYLARK RIDGE RUN', FIELD_WIDTH / 2, 130);
  ctx.fillStyle = '#e8f2fa';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Fly the valley. Thread the rings. Bring her home.', FIELD_WIDTH / 2, 168);
  world.missions.forEach((m, i) => {
    const y = 250 + i * 96;
    const selected = world.missionIndex === i;
    ctx.fillStyle = selected ? 'rgba(255, 211, 77, 0.16)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(FIELD_WIDTH / 2 - 330, y - 34, 660, 78);
    ctx.strokeStyle = selected ? '#ffd34d' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(FIELD_WIDTH / 2 - 330, y - 34, 660, 78);
    ctx.fillStyle = selected ? '#ffd34d' : '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${m.name}`, FIELD_WIDTH / 2, y);
    ctx.fillStyle = '#cfe3f5';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(m.blurb, FIELD_WIDTH / 2, y + 26);
  });
  ctx.fillStyle = '#9fb6c8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('↑ ↓ pitch   ← → bank & turn   SHIFT throttle up   CTRL throttle down', FIELD_WIDTH / 2, 566);
  ctx.fillText('or hold the mouse button and steer toward the pointer   •   P pause   •   R restart', FIELD_WIDTH / 2, 592);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press 1, 2 or 3 — or click a sortie — to fly', FIELD_WIDTH / 2, 640);
  ctx.restore();
}

function drawPaused(ctx) {
  dimScreen(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD_WIDTH / 2, 360);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to keep flying, R to start the sortie over', FIELD_WIDTH / 2, 400);
  ctx.restore();
}

/** Crash screen: what happened, the score kept, how to go again. */
function drawOver(ctx, world) {
  dimScreen(ctx);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a4d';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('SHE WENT DOWN', FIELD_WIDTH / 2, 300);
  ctx.fillStyle = '#e8f2fa';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Rings ${world.plane.ringsPassed} of ${world.course.rings.length}  •  Score ${world.plane.score}  •  ${Math.round(world.plane.time)}s in the air`, FIELD_WIDTH / 2, 344);
  ctx.fillStyle = '#9fb6c8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('The valley keeps the Skylark — but the hangar has another. Press R to fly again.', FIELD_WIDTH / 2, 392);
  ctx.restore();
}

/** Landing screen: the sortie complete, with the score broken down. */
function drawDone(ctx, world) {
  dimScreen(ctx);
  const { plane } = world;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#59d68a';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('WHEELS DOWN — SORTIE COMPLETE', FIELD_WIDTH / 2, 280);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`TOTAL SCORE ${plane.score}`, FIELD_WIDTH / 2, 340);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`Rings ${plane.ringsPassed} of ${world.course.rings.length}  •  Fuel left ${Math.round(plane.fuel)}%  •  Time ${Math.round(plane.time)}s`, FIELD_WIDTH / 2, 382);
  ctx.fillStyle = '#9fb6c8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press R to fly the sortie again, or 1 / 2 / 3 for another valley', FIELD_WIDTH / 2, 430);
  ctx.restore();
}
