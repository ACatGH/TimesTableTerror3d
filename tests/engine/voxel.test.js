// Tests for the voxel model builder (src/engine/voxel.js). The builder is
// pure Three.js, so jsdom is enough — no WebGL context needed.

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildVoxelModel } from '../../src/engine/voxel.js';

/** A tiny creature with all the part names the game uses. */
function creatureDescription() {
  return {
    parts: {
      // Layered grid: two stacked layers of a 2x2 body.
      body: {
        grid: {
          palette: { B: 0x2e86de },
          layers: [
            ['BB', 'BB'],
            ['BB', 'BB'],
          ],
        },
      },
      // Plain cube list: a 1x1x1 head sitting on the body.
      head: [
        { x: 0, y: 2, z: 0, color: '#ffd23f' },
        { x: 1, y: 2, z: 0, color: '#ffd23f' },
        { x: 0, y: 2, z: 1, color: '#ffd23f' },
        { x: 1, y: 2, z: 1, color: '#ffd23f' },
      ],
      legs: {
        cubes: [
          { x: 0, y: -1, z: 0, color: 'darkred' },
          { x: 1, y: -1, z: 1, color: 'darkred' },
        ],
        pivot: { x: 0.5, y: -1, z: 0.5 },
      },
      wings: [
        { x: -1, y: 1, z: 0, color: 0xffffff },
        { x: 2, y: 1, z: 0, color: 0xffffff },
      ],
      tail: [
        { x: 0, y: 1, z: -1, color: 0x22a06b },
        { x: 0, y: 1, z: -2, color: 0x22a06b },
      ],
    },
  };
}

describe('buildVoxelModel', () => {
  it('merges a plain cube list into exactly one mesh', () => {
    const model = buildVoxelModel({
      cubes: [
        { x: 0, y: 0, z: 0, color: 0xff0000 },
        { x: 1, y: 0, z: 0, color: 0x00ff00 },
        { x: 0, y: 1, z: 0, color: 0x0000ff },
        { x: 1, y: 1, z: 0, color: 0xffff00 },
        { x: 0, y: 0, z: 1, color: 0xff00ff },
        { x: 1, y: 0, z: 1, color: 0x00ffff },
        { x: 0, y: 1, z: 1, color: 0xff8800 },
        { x: 1, y: 1, z: 1, color: 0x8800ff },
      ],
    });

    expect(model.group).toBeInstanceOf(THREE.Group);
    expect(model.group.children).toHaveLength(1);
    expect(model.group.children[0]).toBeInstanceOf(THREE.Mesh);
    expect(model.cubeCount).toBe(8);
    // One mesh, one geometry: 8 cubes x 24 vertices (BoxGeometry has 24
    // non-indexed... indexed vertices), NOT one mesh per cube.
    expect(model.group.children[0].geometry.attributes.position.count).toBe(8 * 24);
  });

  it('produces the expected cube count for a known layered grid', () => {
    // 3x2 footprint (6 cubes) on two layers = 12 cubes for the body part.
    const model = buildVoxelModel({
      parts: {
        body: {
          grid: {
            palette: { G: 0x22a06b },
            layers: [['GGG', 'GGG'], ['GGG', 'GGG'], ['GGG', 'GGG']],
          },
        },
      },
    });
    expect(model.cubeCount).toBe(18);
    expect(model.group.children[0].geometry.attributes.position.count).toBe(18 * 24);
  });

  it('skips empty characters and cells with a null palette colour', () => {
    const model = buildVoxelModel({
      parts: {
        body: {
          grid: {
            palette: { G: 0x22a06b, D: null },
            layers: [['.GD', 'GG ']],
          },
        },
      },
    });
    expect(model.cubeCount).toBe(3);
  });

  it('carries each cube colour through the merge into vertex colors', () => {
    const red = new THREE.Color(0xff0000);
    const blue = new THREE.Color(0x0000ff);
    const model = buildVoxelModel({
      cubes: [
        { x: 0, y: 0, z: 0, color: red },
        { x: 1, y: 0, z: 0, color: blue },
      ],
    });
    const geometry = model.group.children[0].geometry;
    const colorAttribute = geometry.getAttribute('color');
    expect(colorAttribute).toBeDefined();
    // Each cube contributes 24 vertices, all in its own colour.
    for (let i = 0; i < 24; i++) {
      expect(colorAttribute.getX(i)).toBeCloseTo(red.r);
      expect(colorAttribute.getY(i)).toBeCloseTo(red.g);
      expect(colorAttribute.getZ(i)).toBeCloseTo(red.b);
    }
    for (let i = 24; i < 48; i++) {
      expect(colorAttribute.getX(i)).toBeCloseTo(blue.r);
      expect(colorAttribute.getY(i)).toBeCloseTo(blue.g);
      expect(colorAttribute.getZ(i)).toBeCloseTo(blue.b);
    }
    // The mesh uses vertex colours.
    expect(model.group.children[0].material.vertexColors).toBe(true);
  });

  it('finds named parts (head, body, legs, wings, tail) and moves them independently', () => {
    const model = buildVoxelModel(creatureDescription());

    // All five named parts exist, each as its own mesh.
    const names = ['head', 'body', 'legs', 'wings', 'tail'];
    for (const name of names) {
      const part = model.getPart(name);
      expect(part).toBeInstanceOf(THREE.Mesh);
      expect(part.name).toBe(name);
    }
    expect(model.cubeCount).toBe(4 + 8 + 2 + 2 + 2);
    // Mesh count scales with parts, not cubes: 5 parts -> 5 meshes.
    expect(model.group.children).toHaveLength(5);

    // Moving the head does not touch the other parts.
    const head = model.getPart('head');
    const bodyBefore = model.getPart('body').position.clone();
    head.position.x += 3;
    head.rotation.y += 0.5;
    expect(head.position.x).not.toBe(0);
    expect(head.rotation.y).toBeCloseTo(0.5);
    expect(model.getPart('body').position).toEqual(bodyBefore);
    expect(model.getPart('legs').rotation.y).toBe(0);
  });

  it('rotates a part around its pivot, and a custom pivot moves the geometry', () => {
    // A wing with a pivot at its inner end (x = 0), so rotating it flaps the
    // wing around the body instead of around the wing's centre.
    const model = buildVoxelModel({
      parts: {
        wing: {
          cubes: [
            { x: 0, y: 1, z: 0, color: 0xffffff },
            { x: 1, y: 1, z: 0, color: 0xffffff },
          ],
          pivot: { x: 0, y: 1, z: 0 },
        },
      },
    });
    const wing = model.getPart('wing');
    expect(wing.position).toEqual(new THREE.Vector3(0, 1, 0));

    // Geometry is shifted by -pivot, so the cube at grid x=0 sits at local 0.
    const positions = wing.geometry.attributes.position;
    let localXs = new Set();
    for (let i = 0; i < positions.count; i++) {
      localXs.add(Math.round(positions.getX(i) * 100) / 100);
    }
    expect([...localXs].sort()).toEqual([-0.5, 0.5, 1.5]);

    // Default pivot: bottom-centre of the part.
    const bodyModel = buildVoxelModel(creatureDescription());
    const body = bodyModel.getPart('body');
    expect(body.position.x).toBe(0.5);
    expect(body.position.y).toBe(0);
  });

  it('throws a descriptive error for every kind of invalid description', () => {
    expect(() => buildVoxelModel()).toThrow(/description must be/);
    expect(() => buildVoxelModel({})).toThrow(/needs cubes or parts/);
    expect(() =>
      buildVoxelModel({
        cubes: [{ x: 0, y: 0, z: 0, color: 0xffffff }],
        parts: { a: [{ x: 0, y: 0, z: 0, color: 0xffffff }] },
      }),
    ).toThrow(/either cubes or parts/);

    expect(() => buildVoxelModel({ cubes: [] })).toThrow(/must not be empty/);
    expect(() => buildVoxelModel({ cubes: 'nope' })).toThrow(/must be an array/);
    expect(() =>
      buildVoxelModel({ cubes: [{ x: 0, y: 0, z: 0 }] }),
    ).toThrow(/every cube needs a color/);
    expect(() =>
      buildVoxelModel({ cubes: [{ x: NaN, y: 0, z: 0, color: 0xffffff }] }),
    ).toThrow(/x must be a finite number/);
    expect(() =>
      buildVoxelModel({ cubes: [{ x: 0, y: 0, z: 'here', color: 0xffffff }] }),
    ).toThrow(/z must be a finite number/);

    expect(() => buildVoxelModel({ parts: {} })).toThrow(/must not be empty/);
    expect(() =>
      buildVoxelModel({ parts: { body: { grid: { palette: {}, layers: [['AB']] } } } }),
    ).toThrow(/'A'.*is not in the palette/);
    expect(() =>
      buildVoxelModel({ parts: { body: { grid: { palette: { A: 0xffffff } } } } }),
    ).toThrow(/at least one layer/);
    expect(() =>
      buildVoxelModel({ parts: { body: { grid: { palette: { A: 0xffffff }, layers: [] } } } }),
    ).toThrow(/at least one layer/);
    expect(() =>
      buildVoxelModel({ parts: { body: { cubes: [], pivot: { x: 0, y: 0, z: 0 } } } }),
    ).toThrow(/has no cubes/);
    expect(() =>
      buildVoxelModel({
        parts: { body: { cubes: [{ x: 0, y: 0, z: 0, color: 0xffffff }], pivot: 'oops' } },
      }),
    ).toThrow(/pivot must be \{ x, y, z \}/);
    expect(() =>
      buildVoxelModel({
        parts: { body: { cubes: [{ x: 0, y: 0, z: 0, color: 0xffffff }], pivot: { x: Infinity, y: 0, z: 0 } } },
      }),
    ).toThrow(/x must be a finite number/);
  });

  it('reports an unknown part name with the parts it does know', () => {
    const model = buildVoxelModel(creatureDescription());
    expect(() => model.getPart('hat')).toThrow(
      /unknown part "hat"; known parts: body, head, legs, wings, tail/,
    );
  });

  it('dispose frees every geometry and the shared material', () => {
    const model = buildVoxelModel(creatureDescription());
    const geometries = model.group.children.map((mesh) => mesh.geometry);
    const material = model.group.children[0].material;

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

    model.dispose();
    expect(geometryDisposed).toHaveLength(geometries.length);
    expect(materialDisposed).toBe(true);
  });
});