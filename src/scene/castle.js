import * as THREE from 'three';
import { CASTLE, HALL } from '../config.js';
import { Builder } from './wire.js';

const TAU = Math.PI * 2;


function tower(B, x, z, r, h, roof, grid = 5) {
  B.cyl(x, 0, z, r, r, h, 20, { grid });
  // corbelled rim + merlons
  B.cyl(x, h, z, r + 1.3, r, 2.4, 20, { grid: 0 });
  const mer = 12;
  for (let i = 0; i < mer; i++) {
    const a = (i / mer) * TAU;
    B.box(x + (r + 1.3) * Math.sin(a), h + 3.6, z + (r + 1.3) * Math.cos(a), 1.8, 2.4, 1.8, { fill: true });
  }
  // cone roof
  B.cyl(x, h + 2.4, z, 0, r + 1.2, roof, 20, { grid: 6 });
  // flag
  const top = h + 2.4 + roof;
  B.line([x, top, z], [x, top + 9, z]);
  B.strip([[x, top + 9, z], [x + 5.5, top + 7.8, z], [x, top + 6.2, z]]);
  // arrow slits
  for (let k = 0; k < 4; k++) {
    const a = k * (TAU / 4) + 0.4;
    for (const yy of [h * 0.35, h * 0.65]) {
      const px = x + (r + 0.05) * Math.sin(a), pz = z + (r + 0.05) * Math.cos(a);
      B.line([px, yy, pz], [px, yy + 4, pz]);
    }
  }
}

function house(B, cx, cz, w, d, h, roofH) {
  B.box(cx, h / 2, cz, w, h, d, { grid: 3 });
  // pitched roof along x
  const y0 = h, y1 = h + roofH;
  const a = [cx - w / 2 - 0.8, y0, cz - d / 2 - 0.8], b = [cx + w / 2 + 0.8, y0, cz - d / 2 - 0.8];
  const c = [cx + w / 2 + 0.8, y0, cz + d / 2 + 0.8], e = [cx - w / 2 - 0.8, y0, cz + d / 2 + 0.8];
  const r0 = [cx - w / 2 - 0.8, y1, cz], r1 = [cx + w / 2 + 0.8, y1, cz];
  B.quad(a, b, r1, r0, true);
  B.quad(e, r0, r1, c, true);
  B.tri(a, r0, e); B.tri(b, c, r1);
  B.strip([a, r0, e]); B.strip([b, r1, c]);
}

export function buildCastle() {
  const g = new THREE.Group();
  g.position.set(0, 0, CASTLE.z);
  const W = CASTLE.wall;
  const wallH = 24, wallT = 5;
  const B = new Builder();

  // ── curtain walls ──
  B.box(0, wallH / 2, -W, 2 * W, wallH, wallT, { grid: 4 });
  B.box(-W, wallH / 2, 0, wallT, wallH, 2 * W, { grid: 4 });
  B.box(W, wallH / 2, 0, wallT, wallH, 2 * W, { grid: 4 });
  const gateHalf = 8;
  B.box((-W - gateHalf) / 2, wallH / 2, W, W - gateHalf, wallH, wallT, { grid: 4 });
  B.box((W + gateHalf) / 2, wallH / 2, W, W - gateHalf, wallH, wallT, { grid: 4 });
  B.box(0, 21, W, gateHalf * 2, 6, wallT, { grid: 3 });
  // gate: raised portcullis + arch
  for (let x = -7; x <= 7.01; x += 1.75) B.line([x, 12.5, W + 1.2], [x, 18, W + 1.2]);
  for (const y of [13.5, 15.5, 17.5]) B.line([-7, y, W + 1.2], [7, y, W + 1.2]);
  // merlons on the wall tops
  const mer = (x, z, alongX) => B.box(x, wallH + 1.2, z, alongX ? 3 : wallT, 2.4, alongX ? wallT : 3, { fill: true });
  for (let x = -W + 6; x <= W - 6; x += 6.5) {
    mer(x, -W, true);
    if (Math.abs(x) > gateHalf + 2) mer(x, W, true);
  }
  for (let z = -W + 6; z <= W - 6; z += 6.5) { mer(-W, z, false); mer(W, z, false); }

  // ── towers ──
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tower(B, sx * W, sz * W, 11, 46, 24);
  tower(B, -17, W + 2, 8, 36, 18, 4);
  tower(B, 17, W + 2, 8, 36, 18, 4);
  tower(B, -W, 0, 7, 34, 15);
  tower(B, W, 0, 7, 34, 15);
  tower(B, 0, -W, 7, 34, 15);

  // ── keep with the great hall ──
  const Ro = HALL.outer, Ri = HALL.inner, H = HALL.height;
  const gap = HALL.doorHalfAngle;
  const segs = 56;
  B.cyl(0, 0, 0, Ro, Ro, H, segs, { a0: gap, a1: TAU - gap, grid: 5 });
  // door lintel (above y=15)
  B.cyl(0, 15, 0, Ro, Ro, H - 15, 6, { a0: -gap, a1: gap, grid: 5 });
  // door jambs
  for (const s of [-1, 1]) {
    const a = s * gap;
    const p = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
    B.quad(p(Ri, 0), p(Ro, 0), p(Ro, 15), p(Ri, 15), true);
  }
  // door reveal underside
  B.quad(
    [Ri * Math.sin(-gap), 15, Ri * Math.cos(-gap)], [Ro * Math.sin(-gap), 15, Ro * Math.cos(-gap)],
    [Ro * Math.sin(gap), 15, Ro * Math.cos(gap)], [Ri * Math.sin(gap), 15, Ri * Math.cos(gap)], true,
  );
  // cornice + dome
  B.cyl(0, H, 0, Ro + 1.5, Ro, 2.4, segs, { vlines: false });
  B.cyl(0, H + 2.4, 0, Ro + 1.5, Ro + 1.5, 1.2, segs, { vlines: false });
  B.sphere(0, H + 3.6, 0, Ro, 40, 9, { phi0: 0, phi1: Math.PI / 2, ry: Ro * 0.95 });
  B.cyl(0, H + 3.6 + Ro * 0.95 - 0.3, 0, 0, 3.2, 28, 10, { grid: 5 });
  B.line([0, H + 3.6 + Ro * 0.95 + 27.7, 0], [0, H + 3.6 + Ro * 0.95 + 38, 0]);
  B.strip([[0, H + 3.6 + Ro * 0.95 + 36, 0], [6, H + 3.6 + Ro * 0.95 + 34.6, 0], [0, H + 3.6 + Ro * 0.95 + 33, 0]]);
  // buttress turrets around the dome base
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    B.cyl((Ro + 2) * Math.sin(a), H + 2, (Ro + 2) * Math.cos(a), 0, 2.2, 14, 8, { grid: 4 });
  }
  // outer door arch
  const doorArch = [];
  for (let i = 0; i <= 18; i++) {
    const a = -gap + (2 * gap * i) / 18;
    doorArch.push([(Ro + 0.2) * Math.sin(a), 15 + Math.sin((i / 18) * Math.PI) * 4.5, (Ro + 0.2) * Math.cos(a)]);
  }
  B.strip(doorArch);

  // ── courtyard ──
  const cy = W - 4;
  const clear = Ro + 1.5;
  const segLine = (x0, z0, x1, z1) => {
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const ax = x0 + ((x1 - x0) * i) / steps, az = z0 + ((z1 - z0) * i) / steps;
      const bx = x0 + ((x1 - x0) * (i + 1)) / steps, bz = z0 + ((z1 - z0) * (i + 1)) / steps;
      if (Math.hypot(ax, az) > clear && Math.hypot(bx, bz) > clear) B.line([ax, 0.06, az], [bx, 0.06, bz]);
    }
  };
  B.quad([-cy, 0.02, -cy], [-cy, 0.02, cy], [cy, 0.02, cy], [cy, 0.02, -cy]);
  for (let v = -cy; v <= cy + 0.01; v += 6) { segLine(v, -cy, v, cy); segLine(-cy, v, cy, v); }
  // gate avenue
  for (const s of [-1, 1]) segLine(s * 6, W, s * 6, Ro + 1);

  house(B, -50, -34, 26, 12, 9, 6);
  house(B, 50, -34, 26, 12, 9, 6);
  house(B, -52, 18, 14, 26, 8, 5);
  house(B, 52, 18, 14, 26, 8, 5);
  house(B, 0, -56, 30, 9, 8, 5);

  // wall-walk stairs
  for (let i = 0; i < 8; i++) B.box(-W + 6 + 0, i * 3 + 1.5, 36 + i * 3, 3.5, 3, 3, { fill: true });
  for (let i = 0; i < 8; i++) B.box(W - 6, i * 3 + 1.5, 36 + i * 3, 3.5, 3, 3, { fill: true });

  g.add(B.build());
  g.add(buildBridge());
  g.add(buildRoad());
  return g;
}

function buildBridge() {
  const B = new Builder();
  const z0 = 78, z1 = 118, zc = (z0 + z1) / 2, len = z1 - z0;
  const half = 7;
  // deck
  B.box(0, -0.2, zc, half * 2, 1.2, len, { grid: 2, top: true });
  // parapets
  for (const s of [-1, 1]) {
    B.box(s * (half - 0.4), 1.3, zc, 0.8, 1.8, len, { grid: 1.8 });
    for (let z = z0 + 3; z < z1; z += 6) {
      // lamp posts
      B.box(s * (half - 0.4), 3.4, z, 0.9, 2.4, 0.9, { fill: true });
      B.cyl(s * (half - 0.4), 5.6, z, 0, 0.9, 1.4, 4, {});
    }
  }
  // piers + arches
  const pierZ = [81.5, 92.5, 103.5, 114.5];
  for (const z of pierZ) B.box(0, -4.4, z, half * 2, 7.2, 2.2, { grid: 0 });
  for (let k = 0; k < 3; k++) {
    const c = (pierZ[k] + pierZ[k + 1]) / 2;
    for (const x of [-half, -3.5, 0, 3.5, half]) {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI;
        pts.push([x, -4.2 + Math.sin(a) * 3.2, c - Math.cos(a) * 4.5]);
      }
      B.strip(pts);
    }
  }
  // deck planks
  for (let z = z0; z <= z1; z += 2) B.line([-half + 0.9, 0.41, z], [half - 0.9, 0.41, z]);
  B.line([-0.1, 0.41, z0], [-0.1, 0.41, z1]);
  B.line([0.1, 0.41, z0], [0.1, 0.41, z1]);
  // gate path to wall
  B.box(0, -0.2, 75.5, half * 2, 0.8, 5, { grid: 2 });
  return B.build();
}

function buildRoad() {
  const B = new Builder();
  const zs = 118, ze = 205;
  for (const x of [-7, 7]) B.line([x, 0.08, zs], [x, 0.08, ze]);
  for (let z = zs; z < ze; z += 4) {
    B.line([-7, 0.08, z], [7, 0.08, z]);
    B.line([-0.1, 0.08, z + 1], [-0.1, 0.08, z + 3]);
  }
  // lanterns
  for (let z = zs + 8; z < ze; z += 16) for (const x of [-9, 9]) {
    B.line([x, 0, z], [x, 6, z]);
    B.box(x, 6.6, z, 1, 1.2, 1, { fill: true });
  }
  return B.build();
}

/** Dark, inverted cinema interior: black fill, white lines. */
const HALL_INK = 0xf2f4f8;
const hallFill = new THREE.MeshBasicMaterial({ color: 0x0b0c10, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const hallLine = new THREE.LineBasicMaterial({ color: HALL_INK, transparent: true, opacity: 0.55, fog: false });
const hallLineDim = new THREE.LineBasicMaterial({ color: HALL_INK, transparent: true, opacity: 0.22, fog: false });

export function buildHall() {
  const g = new THREE.Group();
  g.position.set(0, 0, CASTLE.z);
  const Ri = HALL.inner, H = HALL.height, gap = HALL.doorHalfAngle;
  const S = HALL.screen;
  const B = new Builder();   // main structure
  const D = new Builder();   // dim detail lines (fills are in B)

  // walls
  B.cyl(0, 0, 0, Ri, Ri, H, 56, { a0: gap, a1: TAU - gap, grid: 5 });
  B.cyl(0, 15, 0, Ri, Ri, H - 15, 6, { a0: -gap, a1: gap, grid: 5 });
  // floor
  B.disc(0, 0.06, 0, Ri, 10, 40);
  // ceiling dome
  B.sphere(0, H, 0, Ri, 40, 9, { phi0: 0, phi1: Math.PI / 2, ry: 12 });
  // cornices
  for (const y of [4, 24, 24.7, 32]) {
    const pts = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * TAU;
      if (Math.abs(((a + Math.PI) % TAU) - Math.PI) < gap + 0.01) { pts.push(null); continue; }
      pts.push([(Ri - 0.06) * Math.sin(a), y, (Ri - 0.06) * Math.cos(a)]);
    }
    for (let i = 0; i < pts.length - 1; i++) if (pts[i] && pts[i + 1]) D.line(pts[i], pts[i + 1]);
  }
  // lancet windows (skip the door and the screen)
  const lw = 0.075, nWin = 12;
  for (let j = 0; j < nWin; j++) {
    const gAng = (j * TAU) / nWin;
    const dd = Math.abs(((gAng + Math.PI) % TAU) - Math.PI);
    if (dd < gap + 0.14 || Math.abs(gAng - Math.PI) < 0.62) continue;
    const P = (da, y) => { const a = gAng + da; return [(Ri - 0.08) * Math.sin(a), y, (Ri - 0.08) * Math.cos(a)]; };
    B.strip([P(-lw, 6), P(-lw, 26), P(0, 36), P(lw, 26), P(lw, 6)]);
    B.line(P(0, 6), P(0, 36));
    B.line(P(-lw, 20), P(lw, 20));
    for (const s of [-1, 1]) D.line(P(s * 0.17, 0), P(s * 0.17, 40));
  }

  // aisle carpet (entrance → screen)
  const ax = HALL.aisle;
  for (const s of [-1, 1]) B.line([s * ax, 0.1, Ri - 1], [s * ax, 0.1, S.z + 4.5]);
  for (let z = Ri - 3; z > S.z + 5; z -= 2.2) D.line([-ax, 0.1, z], [ax, 0.1, z]);

  // stage + screen bezel
  const sw = S.w, sh = S.w * 9 / 16;
  B.box(0, 0.45, S.z - 0.2, sw + 9, 0.9, 5.4, { fill: true });
  B.box(0, S.y, S.z - 0.35, sw + 1.4, sh + 1.4, 0.5, { fill: true });
  B.strip([[-sw / 2 - 0.05, S.y - sh / 2 - 0.05, S.z + 0.002], [sw / 2 + 0.05, S.y - sh / 2 - 0.05, S.z + 0.002], [sw / 2 + 0.05, S.y + sh / 2 + 0.05, S.z + 0.002], [-sw / 2 - 0.05, S.y + sh / 2 + 0.05, S.z + 0.002]], true);

  // seats
  const seat = (x, y, z, yaw) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    // local (lx, lz) → world; local +z faces the screen
    const at = (lx, ly, lz, w, h, d) => B.box(x + lx * c + lz * s, y + ly, z - lx * s + lz * c, w, h, d, { fill: true, yaw });
    at(0, 0.95, 0, 1.45, 0.34, 1.25);          // cushion
    at(0, 1.95, -0.55, 1.45, 1.55, 0.28);      // back
    for (const sx of [-0.78, 0.78]) at(sx, 1.35, -0.05, 0.14, 0.5, 1.15); // armrests
    at(0, 0.45, -0.1, 0.5, 0.9, 0.5);           // pedestal
  };
  const arcStep = (r) => 1.62 / r;
  HALL.seatRows.forEach(({ r, rise }) => {
    const aisleA = Math.asin(Math.min(0.99, HALL.aisle / r)) + 0.5 * arcStep(r);
    const aMax = HALL.seatArc[1];
    for (const sign of [-1, 1]) {
      for (let a = aisleA; a <= aMax; a += arcStep(r)) {
        const phi = sign * a;
        const x = r * Math.sin(phi), z = S.z + r * Math.cos(phi);
        seat(x, rise, z, phi + Math.PI);
      }
    }
    // riser platform under the row
    if (rise > 0) {
      const pts = [];
      for (let k = 0; k <= 48; k++) { const a = -HALL.seatArc[1] + (k / 48) * 2 * HALL.seatArc[1]; if (Math.abs(r * Math.sin(a)) < HALL.aisle - 0.1) { pts.push(null); continue; } pts.push([(r + 0.9) * Math.sin(a), rise, S.z + (r + 0.9) * Math.cos(a)]); }
      for (let k = 0; k < pts.length - 1; k++) if (pts[k] && pts[k + 1]) B.line(pts[k], pts[k + 1]);
    }
  });

  g.add(B.build({ fillMaterial: hallFill, material: hallLine }));
  g.add(D.build({ fillMaterial: hallFill, material: hallLineDim }));
  return g;
}
