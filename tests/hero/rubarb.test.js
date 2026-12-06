// Tests for Rubarb, the small red T-Rex hero (issue #25, milestone 3).
// Rubarb is a real voxel model built with src/engine/voxel.js — these tests
// pin his named parts, shared pair-scale, pivots and colours, so a later
// change cannot quietly swap him for placeholder art.

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildRubarb, RUBARB_HEIGHT } from '../../src/hero/rubarb.js';

describe('buildRubarb', () => {
  it('builds a voxel model with the five named parts', () => {
    const rubarb = buildRubarb();

    expect(rubarb.group).toBeInstanceOf(THREE.Group);
    // One mesh per named part, exactly the names animation (#26) will use.
    expect(rubarb.group.children).toHaveLength(5);
    for (const name of ['head', 'body', 'arms', 'legs', 'tail']) {
      const part = rubarb.getPart(name);
      expect(part).toBeInstanceOf(THREE.Mesh);
      expect(part.name).toBe(name);
    }
  });

  it('reports an unknown part with the parts it does know', () => {
    const rubarb = buildRubarb();
    expect(() => rubarb.getPart('wings')).toThrow(/unknown part "wings"/);
  });

  it('merges every part into one mesh with per-vertex colours', () => {
    const rubarb = buildRubarb();

    // 6 legs + 12 body + 6 head + 2 arms + 2 tail cubes.
    expect(rubarb.cubeCount).toBe(28);
    for (const mesh of rubarb.group.children) {
      const geometry = mesh.geometry;
      // Merged cubes: a multiple of 24 vertices per cube, NOT one mesh per
      // cube and not flat placeholder art.
      expect(geometry.attributes.position.count % 24).toBe(0);
      const colors = geometry.getAttribute('color');
      expect(colors).toBeDefined();
      expect(colors.count).toBe(geometry.attributes.position.count);
      expect(mesh.material.vertexColors).toBe(true);
    }
  });

  it('keeps the body red-dominant (only the eyes are white)', () => {
    const rubarb = buildRubarb();
    const colors = rubarb.getPart('body').geometry.getAttribute('color');
    for (let i = 0; i < colors.count; i++) {
      const r = colors.getX(i);
      const g = colors.getY(i);
      const b = colors.getZ(i);
      expect(r).toBeGreaterThan(g);
      expect(r).toBeGreaterThan(b);
    }
  });

  it('stands RUBARB_HEIGHT tall with its feet on the ground plane', () => {
    const rubarb = buildRubarb();
    rubarb.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rubarb.group);
    // Feet at y = 0 and the top of the head at RUBARB_HEIGHT: the shared
    // pair-scale convention Chickaletta (#24) matches.
    expect(box.min.y).toBe(0);
    expect(box.max.y).toBe(RUBARB_HEIGHT);
  });

  it('places each part at its animation pivot', () => {
    const rubarb = buildRubarb();
    // The pivot is where the mesh sits, so rotating a part rotates it around
    // that joint (issue #26): head at the neck, arms at the shoulders, legs
    // at the hips, tail at its base.
    expect(rubarb.getPart('head').position).toEqual(new THREE.Vector3(0, 4, 0.5));
    expect(rubarb.getPart('arms').position).toEqual(new THREE.Vector3(0, 4, 0));
    expect(rubarb.getPart('legs').position).toEqual(new THREE.Vector3(0, 2, 0));
    expect(rubarb.getPart('tail').position).toEqual(new THREE.Vector3(0, 2.5, 1.5));
    // The body keeps the builder's default bottom-centre pivot.
    expect(rubarb.getPart('body').position).toEqual(new THREE.Vector3(0, 2, 0.5));
  });

  it('dispose frees every geometry and the shared material', () => {
    const rubarb = buildRubarb();
    const geometries = rubarb.group.children.map((mesh) => mesh.geometry);
    const material = rubarb.group.children[0].material;

    const geometryDisposed = [];
    for (const geometry of geometries) {
      const original = geometry.dispose.bind(geometry);
      geometry.dispose = () => {
        geometryDisposed.push(geometry);
        original();
      };
    }
    let materialDisposed = false;
    const originalDispose = material.dispose.bind(material);
    material.dispose = () => {
      materialDisposed = true;
      originalDispose();
    };

    rubarb.dispose();
    expect(geometryDisposed).toHaveLength(geometries.length);
    expect(materialDisposed).toBe(true);
  });
});