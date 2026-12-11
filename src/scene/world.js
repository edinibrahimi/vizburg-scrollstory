import * as THREE from 'three';
import { CASTLE, projects } from '../config.js';
import { buildTerrain } from './terrain.js';
import { buildSculptures, buildForest } from './props.js';
import { buildTrack, buildTrackMesh, buildStations, buildTrain } from './coaster.js';
import { buildCastle, buildHall } from './castle.js';
import { buildWater } from './water.js';
import { buildFrames } from './frames.js';

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xffffff, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffffff, 0.0012);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.12, 5000);
  camera.position.set(8, 11, 52);

  // ── build everything ──
  const terrain = buildTerrain();
  const track = buildTrack();
  const trackMesh = buildTrackMesh(track);
  const stations = buildStations(track);
  const train = buildTrain(3);
  const sculptures = buildSculptures();
  const forest = buildForest(track.xz);
  const castle = buildCastle();
  const hall = buildHall();
  const water = buildWater();
  const frames = buildFrames(projects);
  frames.position.set(0, 0, CASTLE.z);

  scene.add(terrain, trackMesh, stations, train.group, sculptures, forest, castle, hall, water, frames);
  train.place(track, track.markers.start);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.userData.baseAspect = camera.aspect;
    camera.updateProjectionMatrix();
    water.userData.resize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio());
  }
  window.addEventListener('resize', resize);
  resize();

  function update(t, dt, activeFrame) {
    sculptures.userData.update(t);
    water.userData.update(t, camera);
    frames.userData.update(t, dt, activeFrame);
  }

  function render() {
    renderer.render(scene, camera);
  }

  return { renderer, scene, camera, track, train, frames, castle, water, update, render, resize };
}
