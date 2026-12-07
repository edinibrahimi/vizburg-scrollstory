import * as THREE from 'three';
import { Builder, lineMat, lineMatMid } from './wire.js';
import { heightAt } from './terrain.js';

// x, y, z control points. The ride runs toward -z (towards the castle).
const CONTROL = [
  [0, 5, 70], [0, 5, 30], [0, 5, -12],                                   // station
  [0, 7, -40], [0, 20, -80], [0, 42, -125], [0, 70, -165], [0, 92, -200], [0, 98, -222], // lift hill
  [0, 94, -240], [0, 78, -262], [0, 52, -284], [0, 26, -304], [0, 9, -322], // the big drop
  [0, 4, -342],
  [-2, 22, -370], [-8, 36, -392], [-18, 22, -414], [-34, 8, -434],        // camelback
  [-60, 12, -452], [-80, 22, -466],                                       // banked sweep left
  [-78, 14, -482], [-50, 6, -496], [-18, 5, -507],                        // sweep back
  [0, 5, -522], [0, 5, -545], [0, 5, -585],                               // brake run / end station
];

const UP = new THREE.Vector3(0, 1, 0);

export function buildTrack() {
  const curve = new THREE.CatmullRomCurve3(CONTROL.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  curve.arcLengthDivisions = 8000;
  const length = curve.getLength();
  const ds = 0.5;
  const n = Math.floor(length / ds) + 1;

  const P = new Float32Array(n * 3);
  const Tn = new Float32Array(n * 3);
  const Un = new Float32Array(n * 3);
  const Rn = new Float32Array(n * 3);
  const tmp = new THREE.Vector3();

  for (let i = 0; i < n; i++) {
    const u = Math.min(1, (i * ds) / length);
    curve.getPointAt(u, tmp);
    P[i * 3] = tmp.x; P[i * 3 + 1] = tmp.y; P[i * 3 + 2] = tmp.z;
    curve.getTangentAt(u, tmp).normalize();
    Tn[i * 3] = tmp.x; Tn[i * 3 + 1] = tmp.y; Tn[i * 3 + 2] = tmp.z;
  }

  // banking: tilt "up" toward the inside of horizontal turns
  const rawUp = new Float32Array(n * 3);
  const k = 6;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - k), b = Math.min(n - 1, i + k);
    const dx = (Tn[b * 3] - Tn[a * 3]) / ((b - a) * ds);
    const dz = (Tn[b * 3 + 2] - Tn[a * 3 + 2]) / ((b - a) * ds);
    const kappa = Math.hypot(dx, dz);
    const tilt = Math.min(kappa * 15, 0.42);
    const l = kappa || 1;
    rawUp[i * 3] = (dx / l) * tilt;
    rawUp[i * 3 + 1] = 1;
    rawUp[i * 3 + 2] = (dz / l) * tilt;
  }
  const w = 14;
  const T = new THREE.Vector3(), U = new THREE.Vector3(), R = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    U.set(0, 0, 0);
    let c = 0;
    for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) {
      U.x += rawUp[j * 3]; U.y += rawUp[j * 3 + 1]; U.z += rawUp[j * 3 + 2]; c++;
    }
    U.divideScalar(c).normalize();
    T.set(Tn[i * 3], Tn[i * 3 + 1], Tn[i * 3 + 2]);
    R.crossVectors(T, U).normalize();
    U.crossVectors(R, T).normalize();
    Un[i * 3] = U.x; Un[i * 3 + 1] = U.y; Un[i * 3 + 2] = U.z;
    Rn[i * 3] = R.x; Rn[i * 3 + 1] = R.y; Rn[i * 3 + 2] = R.z;
  }

  const lerpInto = (arr, f, i, out) => {
    const i1 = Math.min(n - 1, i + 1);
    out.set(
      arr[i * 3] + (arr[i1 * 3] - arr[i * 3]) * f,
      arr[i * 3 + 1] + (arr[i1 * 3 + 1] - arr[i * 3 + 1]) * f,
      arr[i * 3 + 2] + (arr[i1 * 3 + 2] - arr[i * 3 + 2]) * f,
    );
    return out;
  };

  /** Sample pose at arc-length s. */
  function at(s, out = {}) {
    const cs = Math.min(Math.max(s, 0), (n - 1) * ds);
    const fi = cs / ds;
    const i = Math.floor(fi);
    const f = fi - i;
    out.pos = lerpInto(P, f, i, out.pos || new THREE.Vector3());
    out.tan = lerpInto(Tn, f, i, out.tan || new THREE.Vector3()).normalize();
    out.up = lerpInto(Un, f, i, out.up || new THREE.Vector3());
    out.right = out.right || new THREE.Vector3();
    out.right.crossVectors(out.tan, out.up).normalize();
    out.up.crossVectors(out.right, out.tan).normalize();
    return out;
  }

  // markers
  let crest = 0;
  for (let i = 0; i < n; i++) if (P[i * 3 + 1] > P[crest * 3 + 1]) crest = i;
  let bottom = crest;
  for (let i = crest; i < n - 1; i++) { bottom = i; if (P[(i + 1) * 3 + 1] > P[i * 3 + 1] && P[i * 3 + 1] < 12) break; }
  let liftStart = 0;
  for (let i = 0; i < n; i++) if (P[i * 3 + 2] < -20) { liftStart = i; break; }
  let stationEnd = 0;
  for (let i = 0; i < n; i++) if (P[i * 3 + 2] < -14) { stationEnd = i; break; }

  const xz = [];
  for (let i = 0; i < n; i += 20) xz.push([P[i * 3], P[i * 3 + 2]]);

  const markers = {
    start: 82,                      // front of the train at the station
    liftStart: liftStart * ds,
    crest: crest * ds,
    bottom: bottom * ds,
    end: (n - 1) * ds - 4,
  };
  // finish the ride on the straight, short of the end of the curve
  for (let i = 0; i < n; i++) if (P[i * 3 + 2] < -550) { markers.end = i * ds; break; }
  void stationEnd;

  return { curve, length, at, markers, xz, ds, n, P };
}

// ───────────────────────────── geometry ─────────────────────────────

export function buildTrackMesh(track) {
  const B = new Builder();
  const a = { }, b = { };
  const step = 3;
  const ds = track.ds;
  const total = (track.n - 1) * ds;
  const rail = 0.75;
  const depth = 1.35;

  const pts = (p) => ({
    L: [p.pos.x - p.right.x * rail, p.pos.y - p.right.y * rail, p.pos.z - p.right.z * rail],
    R: [p.pos.x + p.right.x * rail, p.pos.y + p.right.y * rail, p.pos.z + p.right.z * rail],
    D: [p.pos.x - p.up.x * depth, p.pos.y - p.up.y * depth, p.pos.z - p.up.z * depth],
    C: [p.pos.x, p.pos.y, p.pos.z],
  });

  let prev = pts(track.at(0, a));
  let flip = false;
  for (let s = step * ds; s <= total; s += step * ds) {
    const cur = pts(track.at(s, b));
    B.line(prev.L, cur.L);
    B.line(prev.R, cur.R);
    B.line(prev.D, cur.D);
    B.line(cur.L, cur.R);        // cross tie
    B.line(cur.L, cur.D);
    B.line(cur.R, cur.D);
    if (flip) { B.line(prev.L, cur.D); B.line(prev.D, cur.R); }
    else { B.line(prev.R, cur.D); B.line(prev.D, cur.L); }
    flip = !flip;
    prev = cur;
  }

  // supports (lighter ink so dense lattices stay readable)
  const S = new Builder();
  const hr = new THREE.Vector3();
  for (let s = 6; s < total - 6; s += 13) {
    const p = track.at(s, a);
    hr.set(p.right.x, 0, p.right.z).normalize();
    const topY = p.pos.y - depth - 0.1;
    const top = { x: p.pos.x, z: p.pos.z };
    const gL = heightAt(top.x - hr.x * 2, top.z - hr.z * 2);
    const gR = heightAt(top.x + hr.x * 2, top.z + hr.z * 2);
    const g = Math.min(gL, gR);
    const H = topY - g;
    if (H < 2.5) continue;
    const spreadTop = 1.5;
    const spreadBot = 1.8 + H * 0.045;
    const levels = Math.max(1, Math.round(H / 9));
    const at = (k, side) => {
      const t = k / levels;
      const spread = spreadTop + (spreadBot - spreadTop) * t;
      return [top.x + hr.x * spread * side, topY + (g - topY) * t, top.z + hr.z * spread * side];
    };
    S.line(at(0, -1), at(levels, -1));
    S.line(at(0, 1), at(levels, 1));
    for (let k = 0; k <= levels; k++) S.line(at(k, -1), at(k, 1));
    for (let k = 0; k < levels; k++) {
      if (k % 2 === 0) { S.line(at(k, -1), at(k + 1, 1)); }
      else { S.line(at(k, 1), at(k + 1, -1)); }
    }
    // foot
    const f0 = at(levels, -1), f1 = at(levels, 1);
    S.line([f0[0], f0[1], f0[2]], [f0[0], f0[1] - 0.4, f0[2]]);
    S.line([f1[0], f1[1], f1[2]], [f1[0], f1[1] - 0.4, f1[2]]);
  }

  const out = new THREE.Group();
  out.add(B.build(), S.build({ material: lineMatMid }));
  return out;
}

export function buildStations(track) {
  const B = new Builder();
  const platform = (zc, len) => {
    for (const side of [-1, 1]) {
      B.box(side * 5.6, 2.3, zc, 6.4, 4.6, len, { grid: 3 });
      // handrail
      B.line([side * 8.6, 5.6, zc - len / 2], [side * 8.6, 5.6, zc + len / 2]);
      for (let z = zc - len / 2; z <= zc + len / 2; z += 4) B.line([side * 8.6, 4.6, z], [side * 8.6, 5.6, z]);
    }
    // canopy (open frame)
    const roofY = 13;
    for (const side of [-1, 1]) for (let z = zc - len / 2 + 3; z <= zc + len / 2 - 2; z += len / 4) {
      B.line([side * 9.5, 4.6, z], [side * 9.5, roofY, z]);
    }
    B.box(0, roofY + 0.4, zc, 22, 0.8, len, { grid: 4, fill: false });
    for (const side of [-1, 1]) B.line([side * 9.5, roofY, zc - len / 2], [side * 9.5, roofY, zc + len / 2]);
  };
  platform(14, 54);
  platform(-535, 46);

  // brake fins on the final straight
  for (let z = -488; z > -512; z -= 5) {
    B.line([-1.5, 5.4, z], [-1.5, 6.6, z]);
    B.line([1.5, 5.4, z], [1.5, 6.6, z]);
    B.line([-1.5, 6.6, z], [1.5, 6.6, z]);
  }
  return B.build();
}

// ───────────────────────────── train ─────────────────────────────

export const CAR_SPACING = 4.3;
export const EYE_LOCAL = new THREE.Vector3(-0.55, 1.95, -0.3);

function buildCar() {
  const B = new Builder();
  // body
  B.box(0, 0.6, 0, 2.3, 0.7, 3.6, { fill: false });
  // wedge nose
  const f = -1.8, t = -2.7;
  const q = (...p) => p;
  const a = q(-1.15, 0.25, f), b = q(1.15, 0.25, f), c = q(1.15, 0.95, f), d = q(-1.15, 0.95, f);
  const e = q(-0.8, 0.25, t), g = q(0.8, 0.25, t), h = q(0.8, 0.6, t), i = q(-0.8, 0.6, t);
  B.quad(d, c, h, i, true, false);
  B.quad(a, e, g, b, true, false);
  B.quad(a, d, i, e, true, false);
  B.quad(b, g, h, c, true, false);
  B.quad(e, i, h, g, true, false);
  // seats (2 rows × 2)
  for (const rz of [-0.55, 0.95]) {
    for (const sx of [-0.55, 0.55]) {
      B.box(sx, 1.1, rz + 0.12, 0.85, 0.16, 0.8, { fill: false });
      B.box(sx, 1.7, rz + 0.55, 0.85, 1.0, 0.16, { fill: false });
      B.box(sx, 2.35, rz + 0.55, 0.45, 0.28, 0.16, { fill: false }); // head rest
    }
    // lap bar (one U per seat)
    const y = 1.12, z = rz - 0.55, r = 0.05;
    for (const sx of [-0.55, 0.55]) {
      for (const dy of [-r, r]) B.line([sx - 0.38, y + dy, z], [sx + 0.38, y + dy, z]);
      B.line([sx, 0.8, z], [sx, y - r, z]);
    }
  }
  // wheels
  for (const x of [-0.98, 0.98]) for (const z of [-1.2, 1.2]) {
    const pts = [];
    for (let k = 0; k <= 14; k++) { const aa = (k / 14) * Math.PI * 2; pts.push([x, 0.15 + Math.sin(aa) * 0.32, z + Math.cos(aa) * 0.32]); }
    B.strip(pts);
    B.line([x, 0.15, z], [x * 0.55, 0.3, z]);
  }
  // coupling
  B.line([0, 0.5, 1.8], [0, 0.5, 2.6]);
  return B.build();
}

export function buildTrain(count = 3) {
  const train = new THREE.Group();
  const proto = buildCar();
  const cars = [];
  for (let i = 0; i < count; i++) {
    const car = proto.clone(true);
    car.matrixAutoUpdate = false;
    cars.push(car);
    train.add(car);
  }
  const pose = {};
  const m = new THREE.Matrix4();
  const back = new THREE.Vector3();
  /** Place the train with the front car centred at arc-length s. */
  function place(track, s) {
    for (let i = 0; i < cars.length; i++) {
      track.at(s - i * CAR_SPACING, pose);
      back.copy(pose.tan).negate();
      m.makeBasis(pose.right, pose.up, back);
      m.setPosition(pose.pos);
      cars[i].matrix.copy(m);
      cars[i].matrixWorldNeedsUpdate = true;
    }
  }
  return { group: train, cars, place };
}
