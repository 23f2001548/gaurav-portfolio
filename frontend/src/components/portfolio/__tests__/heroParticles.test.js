import { describe, it, expect, vi } from 'vitest';

vi.mock('three', () => {
  class DataTexture {
    constructor() { this.needsUpdate = false; }
    dispose() {}
  }
  class WebGLRenderTarget {
    constructor() { this.texture = {}; }
    dispose() {}
  }
  class RawShaderMaterial {
    constructor(params = {}) { this.uniforms = params.uniforms ?? {}; }
    dispose() {}
  }
  class BufferGeometry {
    constructor() {}
    setAttribute = vi.fn();
    dispose() {}
  }
  class BufferAttribute {
    constructor(arr, itemSize) { this.array = arr; this.itemSize = itemSize; }
  }
  class Points {
    constructor(geo, mat) {
      this.geometry = geo;
      this.material = mat;
      this.frustumCulled = true;
    }
  }
  class PlaneGeometry {
    dispose() {}
  }
  class Mesh {}
  class Scene {
    constructor() { this.add = vi.fn(); }
  }
  class OrthographicCamera {}
  class Matrix4 {
    constructor() { this.elements = new Float32Array(16); }
  }
  class Vector2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  }
  return {
    DataTexture, WebGLRenderTarget, RawShaderMaterial, BufferGeometry,
    BufferAttribute, Points, PlaneGeometry, Mesh, Scene, OrthographicCamera,
    Matrix4, Vector2,
    HalfFloatType: 1016, FloatType: 1015,
    RGBAFormat: 1023, RGBFormat: 1022,
    NearestFilter: 1003, LinearFilter: 1006,
    ClampToEdgeWrapping: 1001, AdditiveBlending: 2,
    FloatType: 1015,
  };
});

import { ParticleSim } from '../heroParticles.js';

describe('ParticleSim', () => {
  const mockRenderer = {
    capabilities: { isWebGL2: true },
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  };
  const mockScene = { add: vi.fn() };

  it('constructs with count=16384 without throwing', () => {
    expect(() => new ParticleSim(mockRenderer, mockScene, 16384)).not.toThrow();
  });

  it('adds the Points object to the scene on construction', () => {
    mockScene.add.mockClear();
    new ParticleSim(mockRenderer, mockScene, 16384);
    expect(mockScene.add).toHaveBeenCalled();
  });

  it('exposes a points getter', () => {
    const sim = new ParticleSim(mockRenderer, mockScene, 16384);
    expect(sim.points).toBeDefined();
  });

  it('step() can be called without error', () => {
    const sim = new ParticleSim(mockRenderer, mockScene, 16384);
    const fakeTex = {};
    const fakeMat = { elements: new Float32Array(16) };
    expect(() => sim.step(1 / 60, fakeTex, fakeTex, fakeMat, fakeMat)).not.toThrow();
  });

  it('dispose() can be called without error', () => {
    const sim = new ParticleSim(mockRenderer, mockScene, 16384);
    expect(() => sim.dispose()).not.toThrow();
  });
});
