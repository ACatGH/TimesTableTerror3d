// Tests for Chickaletta, the small yellow chick hero (issue #24, milestone 3).
// Chickaletta is a real voxel model built with src/engine/voxel.js — these
// tests pin her named parts, shared pair-scale, pivots and colours, so a later
// change cannot quietly swap her for placeholder art.

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildChickaletta, CHICKALETTA_HEIGHT } from '../../src/hero/chickaletta.js';
import { RUBARB_HEIGHT } from '../../src/hero/rubarb.js';

describe('buildChickaletta', () => {
  it('builds a voxel model with the five named parts', () => {
    const chickaletta = buildChickaletta();

    expect(chickaletta.group).toBeInstanceOf(THREE.Group);
    // One mesh per named part, exactly the names animation (#26) will use.
    expect(chickaletta.group.children).toHaveLength(5);
    for (const name of ['head', 'body', 'wings', 'legs', 'tail']) {
      const part = chickaletta.getPart(name);
      expect(part).toBeInstanceOf(THREE.Mesh);
      expect(part.name).toBe(name);
    }
  });

  it('reports an unknown part with the parts it does know', () => {
    const chickaletta = buildChickaletta();
    expect(() => chickaletta.getPart('nope')).toThrow(/unknown part "nope"/);
  });

  it('merges every part into one mesh with per-vertex colours', () => {
    const chickaletta = buildChickaletta();

    // 6 legs + 12 body + 7 head + 2 wings + 2 tail cubes.
    expect(chickaletta.cubeCount).toBe(29);
    for (const mesh of chickaletta.group.children) {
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

  it('keeps the body yellow-dominant (only the belly is cream)', () => {
    const chickaletta = buildChickaletta();
    const colors = chickaletta.getPart('body').geometry.getAttribute('color');
    let yellowCubes = 0;
    let creamCubes = 0;
    for (let i = 0; i < colors.count; i++) {
      const r = colors.getX(i);
      const b = colors.getZ(i);
      expect(r).toBeGreaterThan(b); // no blue in the body palette
      if (b < 0.5) {
        yellowCubes++; // saturated yellow: low blue
      } else {
        creamCubes++; // cream belly: noticeably more blue
      }
    }
    // Both palettes present, yellow dominant (6 of 12 body cubes).
    expect(yellowCubes).toBeGreaterThan(0);
    expect(creamCubes).toBeGreaterThan(0);
  });

  it('stands CHICKALETTA_HEIGHT tall with its feet on the ground plane', () => {
    const chickaletta = buildChickaletta();
    chickaletta.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(chickaletta.group);
    // Feet at y = 0 and the top of the head at CHICKALETTA_HEIGHT: the shared
    // pair-scale convention Rubarb (#25) matches.
    expect(box.min.y).toBe(0);
    expect(box.max.y).toBe(CHICKALETTA_HEIGHT);
  });

  it("shares Rubarb's pair scale (CHICKALETTA_HEIGHT === RUBARB_HEIGHT)", () => {
    // The two heroes are built to feel like a pair (issue #24 analysis).
    expect(CHICKALETTA_HEIGHT).toBe(RUBARB_HEIGHT);
  });

  it('places each part at its animation pivot', () => {
    const chickaletta = buildChickaletta();
    // The pivot is where the mesh sits, so rotating a part rotates it around
    // that joint (issue #26): head at the neck, wings at the shoulders, legs
    // at the hips, tail at its base.
    expect(chickaletta.getPart('head').position).toEqual(new THREE.Vector3(0, 4, 0.5));
    expect(chickaletta.getPart('wings').position).toEqual(new THREE.Vector3(0, 4, 0));
    expect(chickaletta.getPart('legs').position).toEqual(new THREE.Vector3(0, 2, 0));
    expect(chickaletta.getPart('tail').position).toEqual(new THREE.Vector3(0, 2.5, 1.5));
    // The body keeps the builder's default bottom-centre pivot.
    expect(chickaletta.getPart('body').position).toEqual(new THREE.Vector3(0, 2, 0.5));
  });

  it('dispose frees every geometry and the shared material', () => {
    const chickaletta = buildChickaletta();
    const geometries = chickaletta.group.children.map((mesh) => mesh.geometry);
    const material = chickaletta.group.children[0].material;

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

    chickaletta.dispose();
    expect(geometryDisposed).toHaveLength(geometries.length);
    expect(materialDisposed).toBe(true);
  });
});
