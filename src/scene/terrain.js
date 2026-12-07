import * as THREE from 'three';
import { CASTLE } from '../config.js';
import { lineMat, fillMat } from './wire.js';

const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function noise(x, z) {
  return (
    Math.sin(x * 0.012 + 1.7) * Math.cos(z * 0.010 + 0.3) +
    0.55 * Math.sin(x * 0.027 + z * 0.019 + 2.1) +
    0.3 * Math.sin(x * 0.061 - z * 0.047 + 0.4) +
    0.12 * Math.sin(x * 0.13 + z * 0.11)
  );
}

/** Analytic ground height — also used by coaster supports. */
export function heightAt(x, z) {
  const dx = x, dz = z - CASTLE.z;
  const d = Math.max(Math.abs(dx), Math.abs(dz));
  const n = noise(x, z);

  const side = sm(150, 430, Math.abs(x));
  const castleMask = sm(120, 230, d);

  // keep the station + the road to the castle flat
  const road = (1 - sm(10, 28, Math.abs(x))) * sm(-470, -520, z);
  const station = (1 - sm(14, 44, Math.abs(x))) * sm(-40, -10, z) * (1 - sm(80, 130, z));
  const flat = Math.max(road, station);

  let h = n * 1.35 * castleMask * (1 - flat);
  h += side * Math.max(0, n + 1.15) * 85 * sm(100, 260, d);

  // moat
  const t = sm(CASTLE.island, CASTLE.island + 10, d) * (1 - sm(CASTLE.moatOuter - 10, CASTLE.moatOuter, d));
  h = h * (1 - t) + CASTLE.moatBed * t;
  if (d < CASTLE.island) h = 0;
  return h;
}

function axis(min, max, fMin, fMax, step, grow) {
  const a = [];
  for (let v = fMin; v <= fMax + 1e-6; v += step) a.push(v);
  let s = step, v = fMax;
  while (v < max) { s *= grow; v += s; a.push(v); }
  s = step; v = fMin;
  while (v > min) { s *= grow; v -= s; a.unshift(v); }
  return a;
}

export function buildTerrain() {
  const xs = axis(-1800, 1800, -260, 260, 5, 1.1);
  const zs = axis(-2300, 800, -1000, 260, 5, 1.1);
  const nx = xs.length, nz = zs.length;

  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3;
      pos[k] = xs[i];
      pos[k + 1] = heightAt(xs[i], zs[j]);
      pos[k + 2] = zs[j];
    }
  }

  const lineIdx = [];
  const triIdx = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * nx + i;
      if (i < nx - 1) lineIdx.push(a, a + 1);
      if (j < nz - 1) lineIdx.push(a, a + nx);
      if (i < nx - 1 && j < nz - 1) {
        triIdx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
      }
    }
  }

  const attr = new THREE.BufferAttribute(pos, 3);

  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', attr);
  lg.setIndex(new THREE.BufferAttribute(new Uint32Array(lineIdx), 1));
  const lines = new THREE.LineSegments(lg, lineMat);

  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', attr);
  fg.setIndex(new THREE.BufferAttribute(new Uint32Array(triIdx), 1));
  const fill = new THREE.Mesh(fg, fillMat);

  const g = new THREE.Group();
  g.add(fill, lines);
  return g;
}
