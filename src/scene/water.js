import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { CASTLE } from '../config.js';

const vertex = /* glsl */ `
uniform mat4 textureMatrix;
uniform float uTime;
varying vec4 vUv;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;

vec3 gerstner(vec2 p, vec4 w, float t, inout vec3 tangent, inout vec3 binormal) {
  float k = 6.28318 / w.w;
  float c = sqrt(9.8 / k) * 1.6;
  vec2 d = normalize(w.xy);
  float f = k * (dot(d, p) - c * t);
  float a = w.z / k;
  tangent  += vec3(-d.x * d.x * w.z * sin(f), d.x * w.z * cos(f), -d.x * d.y * w.z * sin(f));
  binormal += vec3(-d.x * d.y * w.z * sin(f), d.y * w.z * cos(f), -d.y * d.y * w.z * sin(f));
  return vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
}

void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  vec3 off = vec3(0.0);
  off += gerstner(wp.xz, vec4(1.0, 0.3, 0.16, 11.0), uTime, tangent, binormal);
  off += gerstner(wp.xz, vec4(-0.4, 1.0, 0.14, 6.5), uTime, tangent, binormal);
  off += gerstner(wp.xz, vec4(0.7, -0.8, 0.12, 3.6), uTime, tangent, binormal);
  off += gerstner(wp.xz, vec4(-1.0, -0.2, 0.10, 2.1), uTime, tangent, binormal);
  vec3 n = normalize(cross(binormal, tangent));
  wp.xyz += off;
  vWorld = wp.xyz;
  vN = n;
  vH = off.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragment = /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uReflect;
uniform float uFog;
varying vec4 vUv;
varying vec3 vWorld;
varying vec3 vN;
varying float vH;

float gridLine(vec2 p) {
  vec2 w = fwidth(p);
  vec2 g = abs(fract(p - 0.5) - 0.5) / max(w, vec2(1e-4));
  float fadeOut = 1.0 - smoothstep(0.25, 0.7, max(w.x, w.y)); // cells under ~2px dissolve instead of shimmering
  return (1.0 - clamp(min(g.x, g.y), 0.0, 1.0)) * fadeOut;
}

void main() {
  vec3 V = normalize(cameraPosition - vWorld);
  // fine ripples on top of the big swell normal
  vec2 q = vWorld.xz;
  vec3 rip = vec3(
    sin(q.x * 1.9 + uTime * 1.3) * 0.5 + sin(q.y * 2.7 - uTime * 1.7 + q.x * 0.8) * 0.5,
    0.0,
    sin(q.y * 2.3 - uTime * 1.1) * 0.5 + sin(q.x * 3.1 + uTime * 1.5 - q.y) * 0.5
  ) * 0.05;
  vec3 n = normalize(vN + rip);

  float ndv = clamp(dot(n, V), 0.0, 1.0);
  float fres = 0.18 + 0.82 * pow(1.0 - ndv, 3.0);

  vec4 proj = vUv;
  proj.xy += n.xz * 0.045 * proj.w + rip.xz * 0.6 * proj.w;
  vec3 refl = texture2DProj(tDiffuse, proj).rgb;

  vec3 deep = vec3(0.80, 0.84, 0.88);
  vec3 shallow = vec3(0.95, 0.97, 0.99);
  vec3 base = mix(deep, shallow, ndv * ndv);
  vec3 col = mix(base, refl, clamp((0.40 + 0.55 * fres) * uReflect, 0.0, 1.0));

  // wire-water: a wave-distorted grid + height contours drawn in ink
  float g1 = gridLine(vWorld.xz / 2.5);
  float g2 = gridLine(vWorld.xz / 10.0);
  float iso = gridLine(vec2(vH * 5.0 + vWorld.x * 0.02, vWorld.z * 0.02 + 0.5));
  float ink = clamp(g1 * 0.42 + g2 * 0.55 + iso * 0.20, 0.0, 0.85);
  vec3 inkCol = vec3(0.04);
  col = mix(col, inkCol, ink);

  // specular glints
  vec3 L = normalize(vec3(0.4, 0.8, -0.3));
  float spec = pow(max(dot(reflect(-L, n), V), 0.0), 140.0);
  col = mix(col, vec3(1.0), spec * 0.6);

  float dist = distance(cameraPosition, vWorld);
  float f = 1.0 - exp(-pow(uFog * dist, 2.0));
  col = mix(col, vec3(1.0), f);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export function buildWater() {
  const size = CASTLE.moatOuter + 8;
  const geo = new THREE.PlaneGeometry(size * 2, size * 2, size * 2, size * 2);
  const water = new Reflector(geo, {
    textureWidth: 1024,
    textureHeight: 1024,
    clipBias: 0.003,
    multisample: 0,
    shader: {
      name: 'WireWater',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    },
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, CASTLE.waterY, CASTLE.z);
  water.material.uniforms.uTime = { value: 0 };
  water.material.uniforms.uReflect = { value: 1 };
  water.material.uniforms.uFog = { value: 0.0012 };
  water.frustumCulled = false;

  // Only pay for the reflection pass when the moat is actually near.
  const original = water.onBeforeRender;
  water.userData.reflecting = true;
  water.onBeforeRender = function (r, s, c) {
    if (water.userData.reflecting) original.call(water, r, s, c);
  };

  water.userData.update = (t, camera) => {
    water.material.uniforms.uTime.value = t;
    const near = camera.position.z < CASTLE.z + 460;
    water.userData.reflecting = near;
    water.material.uniforms.uReflect.value = near ? 1 : 0;
  };
  water.userData.resize = (w, h) => {
    const rt = water.getRenderTarget();
    rt.setSize(Math.max(256, Math.floor(w * 0.6)), Math.max(256, Math.floor(h * 0.6)));
  };
  return water;
}
