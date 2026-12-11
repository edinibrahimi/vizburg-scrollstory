import * as THREE from 'three';

export const INK = 0x0a0a0a;
export const PAPER = 0xffffff;

export const lineMat = new THREE.LineBasicMaterial({ color: INK });
export const lineMatMid = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.5 });
export const lineMatSoft = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.28 });

/** White "paper" fill — gives hidden-line removal while keeping the wire look. */
export const fillMat = new THREE.MeshBasicMaterial({
  color: PAPER,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});
export const fillMatDS = fillMat.clone();
fillMatDS.side = THREE.DoubleSide;

const TAU = Math.PI * 2;

/**
 * Accumulates line segments + triangles so large structures become
 * just two draw calls (LineSegments + Mesh).
 */
export class Builder {
  constructor() {
    this.L = [];
    this.T = [];
  }

  line(a, b) {
    this.L.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  }

  strip(pts, closed = false) {
    for (let i = 0; i < pts.length - 1; i++) this.line(pts[i], pts[i + 1]);
    if (closed && pts.length > 2) this.line(pts[pts.length - 1], pts[0]);
  }

  tri(a, b, c) {
    this.T.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }

  quad(a, b, c, d, edges = false, fill = true) {
    if (fill) {
      this.tri(a, b, c);
      this.tri(a, c, d);
    }
    if (edges) this.strip([a, b, c, d], true);
  }

  /** Axis-aligned box. grid = spacing of masonry-style lines on the side faces. */
  box(cx, cy, cz, w, h, d, { grid = 0, fill = true, top = false, yaw = 0 } = {}) {
    const x0 = cx - w / 2, x1 = cx + w / 2;
    const y0 = cy - h / 2, y1 = cy + h / 2;
    const z0 = cz - d / 2, z1 = cz + d / 2;
    let p = [
      [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
      [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
    ];
    if (yaw) {
      const c = Math.cos(yaw), sn = Math.sin(yaw);
      p = p.map(([x, y, z]) => { const dx = x - cx, dz = z - cz; return [cx + dx * c + dz * sn, y, cz - dx * sn + dz * c]; });
      grid = 0; top = false;
    }
    const e = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [a, b] of e) this.line(p[a], p[b]);
    if (fill) {
      this.quad(p[0], p[1], p[2], p[3]);
      this.quad(p[4], p[7], p[6], p[5]);
      this.quad(p[0], p[4], p[5], p[1]);
      this.quad(p[3], p[2], p[6], p[7]);
      this.quad(p[0], p[3], p[7], p[4]);
      this.quad(p[1], p[5], p[6], p[2]);
    }
    if (grid > 0) {
      const nx = Math.floor(w / grid), nz = Math.floor(d / grid), ny = Math.floor(h / grid);
      for (let j = 1; j <= ny; j++) {
        const y = y0 + j * grid;
        if (y >= y1 - 0.01) break;
        this.line([x0, y, z0], [x1, y, z0]);
        this.line([x0, y, z1], [x1, y, z1]);
        this.line([x0, y, z0], [x0, y, z1]);
        this.line([x1, y, z0], [x1, y, z1]);
      }
      for (let i = 1; i <= nx; i++) {
        const x = x0 + i * grid;
        if (x >= x1 - 0.01) break;
        this.line([x, y0, z0], [x, y1, z0]);
        this.line([x, y0, z1], [x, y1, z1]);
      }
      for (let i = 1; i <= nz; i++) {
        const z = z0 + i * grid;
        if (z >= z1 - 0.01) break;
        this.line([x0, y0, z], [x0, y1, z]);
        this.line([x1, y0, z], [x1, y1, z]);
      }
      if (top) {
        for (let i = 1; i <= nx; i++) { const x = x0 + i * grid; if (x < x1 - 0.01) this.line([x, y1, z0], [x, y1, z1]); }
      }
    }
  }

  /**
   * Cylinder / cone / arc segment. Angle convention: x = r·sin a, z = r·cos a
   * (a = 0 points to +z).  grid = spacing of horizontal "course" rings.
   */
  cyl(cx, cy, cz, rTop, rBot, h, segs, { a0 = 0, a1 = TAU, grid = 0, fill = true, capTop = false, capBot = false, vlines = true } = {}) {
    const full = Math.abs(a1 - a0 - TAU) < 1e-6;
    const ring = (r, y) => {
      const out = [];
      for (let i = 0; i <= segs; i++) {
        const a = a0 + ((a1 - a0) * i) / segs;
        out.push([cx + r * Math.sin(a), y, cz + r * Math.cos(a)]);
      }
      return out;
    };
    const bot = ring(rBot, cy);
    const top = ring(rTop, cy + h);
    for (let i = 0; i < segs; i++) {
      if (fill) this.quad(bot[i], bot[i + 1], top[i + 1], top[i]);
      if (vlines) this.line(bot[i], top[i]);
    }
    if (vlines && !full) this.line(bot[segs], top[segs]);
    this.strip(bot);
    if (rTop > 0.001) this.strip(top);
    if (grid > 0) {
      const n = Math.floor(h / grid);
      for (let j = 1; j <= n; j++) {
        const t = (j * grid) / h;
        if (t >= 0.999) break;
        this.strip(ring(rBot + (rTop - rBot) * t, cy + j * grid));
      }
    }
    if (capTop && fill) for (let i = 0; i < segs; i++) this.tri([cx, cy + h, cz], top[i + 1], top[i]);
    if (capBot && fill) for (let i = 0; i < segs; i++) this.tri([cx, cy, cz], bot[i], bot[i + 1]);
  }

  /** Flat disc with concentric rings + radial lines. */
  disc(cx, cy, cz, r, rings, radials, { fill = true } = {}) {
    for (let k = 1; k <= rings; k++) {
      const rr = (r * k) / rings;
      const pts = [];
      for (let i = 0; i <= 64; i++) { const a = (i / 64) * TAU; pts.push([cx + rr * Math.sin(a), cy, cz + rr * Math.cos(a)]); }
      this.strip(pts);
    }
    for (let i = 0; i < radials; i++) {
      const a = (i / radials) * TAU;
      this.line([cx, cy, cz], [cx + r * Math.sin(a), cy, cz + r * Math.cos(a)]);
    }
    if (fill) {
      const n = 48;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
        this.tri([cx, cy, cz], [cx + r * Math.sin(b), cy, cz + r * Math.cos(b)], [cx + r * Math.sin(a), cy, cz + r * Math.cos(a)]);
      }
    }
  }

  /** (Partial) sphere / dome. phi measured from +y. */
  sphere(cx, cy, cz, r, segsA, rows, { phi0 = 0, phi1 = Math.PI, ry = r, fill = true, ribs = true } = {}) {
    const pts = (row) => {
      const phi = phi0 + ((phi1 - phi0) * row) / rows;
      const out = [];
      for (let i = 0; i <= segsA; i++) {
        const a = (i / segsA) * TAU;
        out.push([cx + r * Math.sin(phi) * Math.sin(a), cy + ry * Math.cos(phi), cz + r * Math.sin(phi) * Math.cos(a)]);
      }
      return out;
    };
    let prev = pts(0);
    for (let j = 1; j <= rows; j++) {
      const cur = pts(j);
      for (let i = 0; i < segsA; i++) {
        if (fill) this.quad(prev[i], prev[i + 1], cur[i + 1], cur[i]);
        if (ribs) this.line(prev[i], cur[i]);
      }
      this.strip(cur);
      prev = cur;
    }
  }

  build({ fillMaterial = fillMatDS, material = lineMat } = {}) {
    const g = new THREE.Group();
    if (this.T.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.T, 3));
      const m = new THREE.Mesh(geo, fillMaterial);
      m.matrixAutoUpdate = false;
      g.add(m);
    }
    if (this.L.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(this.L, 3));
      const l = new THREE.LineSegments(geo, material);
      l.matrixAutoUpdate = false;
      g.add(l);
    }
    return g;
  }
}

/** Wire + fill from any BufferGeometry (edge-threshold removes coplanar diagonals). */
export function wireMesh(geometry, { angle = 1, fill = true, material = lineMat } = {}) {
  const g = new THREE.Group();
  if (fill) g.add(new THREE.Mesh(geometry, fillMatDS));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, angle), material));
  return g;
}
