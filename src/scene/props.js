import * as THREE from 'three';
import { Builder, wireMesh, lineMat } from './wire.js';
import { heightAt } from './terrain.js';

/** deterministic pseudo random */
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export function shapeGeometry(kind) {
  switch (kind) {
    case 'torus': return new THREE.TorusGeometry(1, 0.38, 14, 40);
    case 'torusKnot': return new THREE.TorusKnotGeometry(0.8, 0.26, 120, 10, 2, 3);
    case 'icosa': return new THREE.IcosahedronGeometry(1, 1);
    case 'dodeca': return new THREE.DodecahedronGeometry(1, 0);
    case 'capsule': return new THREE.CapsuleGeometry(0.55, 1.2, 6, 18);
    case 'sphere': return new THREE.SphereGeometry(1, 28, 14);
    case 'cone': return new THREE.CylinderGeometry(0.35, 1, 1.6, 22, 5, true);
    case 'diamond': {
      const up = new THREE.ConeGeometry(1, 1.1, 10, 3, true);
      const dn = new THREE.ConeGeometry(1, 1.1, 10, 3, true);
      dn.rotateX(Math.PI);
      up.translate(0, 0.55, 0); dn.translate(0, -0.55, 0);
      return mergeSimple([up, dn]);
    }
    default: return new THREE.IcosahedronGeometry(1, 1);
  }
}

function mergeSimple(geos) {
  const pos = [];
  const idx = [];
  let off = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
    const ix = g.index;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(idx);
  return out;
}

const KINDS = ['torus', 'diamond', 'icosa', 'capsule', 'cone', 'sphere', 'torusKnot', 'dodeca'];

/** Big floating wireframe sculptures dotted around the track (the "screenshot" look). */
export function buildSculptures() {
  const group = new THREE.Group();
  const R = rng(7);
  const items = [];
  const count = 26;
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 120 - (i / count) * 760 - R() * 20;
    const x = side * (120 + R() * 190);
    const size = 16 + R() * 26;
    const kind = KINDS[i % KINDS.length];
    const geo = shapeGeometry(kind);
    const m = wireMesh(geo, { angle: 1 });
    m.scale.setScalar(size);
    const gy = heightAt(x, z);
    const floating = R() > 0.55;
    m.position.set(x, gy + size * (floating ? 1.6 + R() * 0.8 : 0.85), z);
    m.rotation.set(R() * 0.9, R() * Math.PI, R() * 0.9);
    m.userData.spin = (0.05 + R() * 0.12) * (R() > 0.5 ? 1 : -1);
    m.userData.bob = floating ? 1 : 0;
    m.userData.baseY = m.position.y;
    m.userData.phase = R() * 6.28;
    group.add(m);
    items.push(m);
  }
  // high sky sculptures so the climb never looks at empty white
  for (let i = 0; i < 9; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const size = 26 + R() * 30;
    const m = wireMesh(shapeGeometry(KINDS[(i * 3 + 1) % KINDS.length]), { angle: 1 });
    m.scale.setScalar(size);
    m.position.set(side * (60 + R() * 220), 150 + R() * 170, 40 - i * 90 - R() * 40);
    m.rotation.set(R() * 3, R() * 3, R() * 3);
    m.userData.spin = (0.06 + R() * 0.1) * (R() > 0.5 ? 1 : -1);
    m.userData.bob = 1;
    m.userData.baseY = m.position.y;
    m.userData.phase = R() * 6.28;
    group.add(m);
    items.push(m);
  }
  group.userData.update = (t) => {
    for (const m of items) {
      m.rotation.y += m.userData.spin * 0.01;
      if (m.userData.bob) m.position.y = m.userData.baseY + Math.sin(t * 0.5 + m.userData.phase) * 2.5;
    }
  };
  return group;
}

/** Wire pines scattered off the track. samples = array of [x,z] of the track path. */
export function buildForest(trackXZ, { count = 260, seed = 3 } = {}) {
  const R = rng(seed);
  const B = new Builder();
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 20) {
    const z = 90 - R() * 900;
    const x = (R() > 0.5 ? 1 : -1) * (35 + R() * 330);
    if (Math.abs(x) < 36 && z > -30) continue;
    let near = false;
    for (const [tx, tz] of trackXZ) {
      if ((tx - x) ** 2 + (tz - z) ** 2 < 38 * 38) { near = true; break; }
    }
    if (near) continue;
    const dz = z + 730;
    if (Math.max(Math.abs(x), Math.abs(dz)) < 122) continue;
    const y = heightAt(x, z);
    const h = 9 + R() * 12;
    const r = h * 0.33;
    // trunk
    B.line([x, y, z], [x, y + h * 0.22, z]);
    // two stacked cones
    B.cyl(x, y + h * 0.18, z, 0.0, r, h * 0.5, 7, { fill: true });
    B.cyl(x, y + h * 0.5, z, 0.0, r * 0.7, h * 0.5, 7, { fill: true });
    placed++;
  }
  return B.build();
}
