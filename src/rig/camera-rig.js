import * as THREE from 'three';
import { CASTLE, HALL, PHASE, projects } from '../config.js';
import { EYE_LOCAL } from '../scene/coaster.js';
import { frameAngle } from '../scene/castle.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const range = (p, [a, b]) => clamp((p - a) / (b - a));

/** Monotone cubic (PCHIP) through [x, y] pairs. */
function pchip(pairs) {
  const n = pairs.length;
  const xs = pairs.map((p) => p[0]), ys = pairs.map((p) => p[1]);
  const h = [], d = [];
  for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); d.push((ys[i + 1] - ys[i]) / h[i]); }
  const m = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) {
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  m[0] = d[0] * 0.4; m[n - 1] = d[n - 2] * 0.15;
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i];
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

const angLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export function createRig(world) {
  const { camera, track, train } = world;
  const N = projects.length;
  const zc = CASTLE.z;
  const state = { s: track.markers.start, speed: 0, active: -1, fov: 58, focus: { idx: -1, amount: 0 } };
  const pointer = { x: 0, y: 0 };

  // ── ride mapping τ → s ──
  const m = track.markers;
  let hillsEnd = m.bottom;
  for (let i = Math.floor(m.bottom / track.ds); i < track.n; i++) if (track.P[i * 3 + 2] < -475) { hillsEnd = i * track.ds; break; }
  const ride = pchip([
    [0.0, m.start],
    [0.05, m.start + 6],
    [0.32, m.crest - 12],
    [0.36, m.crest + 3],
    [0.445, m.bottom],
    [0.70, hillsEnd],
    [0.90, m.end - 20],
    [1.0, m.end],
  ]);

  // ── helpers ──
  const pose = {};
  const eyeFromPose = (pz, out) => {
    out.copy(pz.pos)
      .addScaledVector(pz.right, EYE_LOCAL.x)
      .addScaledVector(pz.up, EYE_LOCAL.y)
      .addScaledVector(pz.tan, -EYE_LOCAL.z);
    return out;
  };
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();

  // intro path, expressed in car-0 local space then moved to world
  train.place(track, m.start);
  track.at(m.start, pose);
  const carM = new THREE.Matrix4().makeBasis(pose.right, pose.up, tmpA.copy(pose.tan).negate()).setPosition(pose.pos);
  const loc = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(carM);
  const eyeStart = eyeFromPose(pose, new THREE.Vector3());
  const introPath = new THREE.CatmullRomCurve3([
    loc(46, 24, 40), loc(24, 15, 30), loc(8, 8, 15), loc(1.2, 4.4, 5), eyeStart.clone(),
  ], false, 'centripetal');
  const introLookFrom = loc(0, 22, -46);

  // flight path (world)
  const endPose = track.at(m.end, {});
  const eyeEnd = eyeFromPose(endPose, new THREE.Vector3());
  /** radius of the camera orbit — pulled back on tall/narrow screens so frames still fit */
  const orbitR = () => {
    const portrait = clamp((1 - camera.aspect) / 0.55);
    return lerp(HALL.orbit, -7, portrait);
  };
  let flightP, flightL;
  function buildFlight() {
  const orbitStart = new THREE.Vector3(0, HALL.eye, zc - orbitR());
  flightP = new THREE.CatmullRomCurve3([
    eyeEnd,
    new THREE.Vector3(0, 15, -568),
    new THREE.Vector3(0, 24, -592),
    new THREE.Vector3(0, 14, -606),
    new THREE.Vector3(0, 8, -626),
    new THREE.Vector3(0, 8.6, -646),
    new THREE.Vector3(0, 9, -664),
    new THREE.Vector3(0, 9.6, -690),
    new THREE.Vector3(0, 11, -705),
    orbitStart,
  ], false, 'centripetal');
  flightL = new THREE.CatmullRomCurve3([
    eyeEnd.clone().addScaledVector(endPose.tan, 40),
    new THREE.Vector3(0, 20, -650),
    new THREE.Vector3(0, 20, -700),
    new THREE.Vector3(-12, -3, -634),
    new THREE.Vector3(8, -4, -646),
    new THREE.Vector3(0, 10, -680),
    new THREE.Vector3(0, 10, -705),
    new THREE.Vector3(0, 11, -735),
    new THREE.Vector3(0, 11.5, -750),
    orbitStart.clone().add(new THREE.Vector3(0, 0, -20)),
  ], false, 'centripetal');
  }
  buildFlight();
  window.addEventListener('resize', buildFlight);

  // orbit
  const yaws = [Math.PI];
  for (let k = 0; k < N; k++) yaws.push(frameAngle(k, N));

  const up = new THREE.Vector3(0, 1, 0);
  const lookTarget = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const dirV = new THREE.Vector3();

  function aim(position, target, upVec, yawOff, pitchOff) {
    // apply head-look offsets to the look direction
    dirV.copy(target).sub(position);
    const len = dirV.length();
    dirV.normalize();
    const right = tmpB.crossVectors(dirV, upVec).normalize();
    dirV.applyAxisAngle(upVec, yawOff);
    right.applyAxisAngle(upVec, yawOff);
    dirV.applyAxisAngle(right, pitchOff);
    camera.position.copy(position);
    camera.up.copy(upVec);
    camera.lookAt(tmpC.copy(position).addScaledVector(dirV, len));
  }

  function update(p, dt) {
    const px = pointer.x, py = pointer.y;
    let fovTarget = 58;
    let active = -1;

    if (p < PHASE.intro[1]) {
      // ── fly from behind the train into the first seat ──
      const u = easeInOut(range(p, PHASE.intro));
      introPath.getPoint(u, pos);
      track.at(m.start, pose);
      const look = tmpA.copy(introLookFrom).lerp(tmpB.copy(eyeStart).addScaledVector(pose.tan, 40), sstep(0.25, 1, u));
      const upv = tmpC.copy(up).lerp(pose.up, u).normalize();
      train.place(track, m.start);
      state.s = m.start;
      aim(pos, look, upv.clone(), -px * 0.05 * u, py * 0.03 * u);
      fovTarget = lerp(52, 60, u);
    } else if (p < PHASE.ride[1]) {
      // ── on the ride ──
      const tau = range(p, PHASE.ride);
      const s = ride(tau);
      const v = Math.abs(s - state.s) / Math.max(dt, 1 / 120);
      state.speed += (v - state.speed) * Math.min(1, dt * 6);
      state.s = s;
      train.place(track, s);
      track.at(s, pose);
      eyeFromPose(pose, pos);
      const sp = clamp(state.speed / 90);
      // gentle shake that grows with speed
      const t = performance.now() * 0.001;
      const sh = sp * 0.035;
      pos.addScaledVector(pose.up, Math.sin(t * 31) * sh + Math.sin(t * 17.3) * sh * 0.6);
      pos.addScaledVector(pose.right, Math.sin(t * 23.7) * sh * 0.7);
      const target = tmpA.copy(pos).addScaledVector(pose.tan, 40);
      aim(pos, target, pose.up.clone(), -px * 0.16, py * 0.09 - 0.5 * Math.asin(clamp(pose.tan.y, -1, 1)));
      fovTarget = 58 + sp * 20;
    } else if (p < PHASE.flight[1]) {
      // ── leave the cart, cross the bridge, enter the castle ──
      const u = easeSine(range(p, PHASE.flight));
      flightP.getPoint(u, pos);
      flightL.getPoint(u, lookTarget);
      train.place(track, m.end);
      state.s = m.end;
      state.speed *= 0.9;
      const inside = sstep(0.62, 0.8, u);
      aim(pos, lookTarget, up, -px * lerp(0.1, 0.12, inside), py * 0.07);
      fovTarget = 62;
    } else {
      // ── glide frame to frame inside the great hall ──
      const u = range(p, PHASE.orbit);
      const f = clamp(u * N, 0, N - 1e-6);
      const i = Math.floor(f);
      const fr = f - i;
      const e = sstep(0.0, 0.55, fr);
      const yaw0 = yaws[i], yaw1 = yaws[i + 1];
      let yaw = angLerp(yaw0, yaw1, e);
      active = e > 0.5 ? i : i - 1;
      if (u >= 1) active = N - 1;
      const R = orbitR();
      pos.set(
        R * Math.sin(yaw),
        HALL.eye + Math.sin(u * Math.PI * 2 * N) * 0.18,
        zc + R * Math.cos(yaw),
      );
      // click-to-focus dolly
      const fc = state.focus;
      let look = yaw;
      if (fc.amount > 0.001 && fc.idx >= 0) {
        look = angLerp(yaw, frameAngle(fc.idx, N), fc.amount * 0.9);
      }
      const dir = tmpA.set(Math.sin(look), 0, Math.cos(look));
      pos.addScaledVector(dir, fc.amount * 6.5);
      const target = tmpB.copy(pos).addScaledVector(dir, 20);
      target.y = HALL.eye + 0.4;
      aim(pos, target, up, -px * 0.12, py * 0.07);
      fovTarget = 56 - fc.amount * 4;
    }

    // portrait screens need a wider vertical fov
    const aspect = camera.aspect;
    const portrait = aspect < 1 ? (1 / aspect - 1) * 20 : 0;
    state.fov += (fovTarget + portrait - state.fov) * Math.min(1, dt * 5);
    if (Math.abs(camera.fov - state.fov) > 0.01) {
      camera.fov = state.fov;
      camera.updateProjectionMatrix();
    }
    state.active = active;
    return active;
  }

  return { update, pointer, state, ride, markers: m };
}
