import { describe, it, expect, vi } from 'vitest';

vi.mock('three', () => {
  class WebGLRenderTarget {
    constructor() { this.texture = {}; }
    dispose() {}
  }
  class RawShaderMaterial {
    constructor(params = {}) {
      this.uniforms = params.uniforms ?? {};
    }
    dispose() {}
  }
  class PlaneGeometry {
    dispose() {}
  }
  class Mesh {}
  class Scene {
    constructor() { this.add = vi.fn(); }
  }
  class OrthographicCamera {}
  class Vector2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    set(x, y) { this.x = x; this.y = y; return this; }
  }
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  }
  return {
    WebGLRenderTarget, RawShaderMaterial, PlaneGeometry, Mesh, Scene,
    OrthographicCamera, Vector2, Vector3,
    HalfFloatType: 1016, FloatType: 1015, RGBAFormat: 1023,
    NearestFilter: 1003, LinearFilter: 1006,
    ClampToEdgeWrapping: 1001, AdditiveBlending: 2,
  };
});

import { FluidSim } from '../heroFluid.js';

describe('FluidSim', () => {
  const mockRenderer = {
    capabilities: { isWebGL2: true },
    getSize: vi.fn((v) => { if (v) { v.x = 800; v.y = 600; } return { width: 800, height: 600 }; }),
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  };

  it('constructs without throwing', () => {
    expect(() => new FluidSim(mockRenderer)).not.toThrow();
  });

  it('exposes velocityTarget', () => {
    const sim = new FluidSim(mockRenderer);
    expect(sim.velocityTarget).toBeDefined();
    expect(sim.velocityTarget).not.toBeNull();
  });

  it('exposes dyeTarget', () => {
    const sim = new FluidSim(mockRenderer);
    expect(sim.dyeTarget).toBeDefined();
    expect(sim.dyeTarget).not.toBeNull();
  });

  it('step() can be called without error', () => {
    const sim = new FluidSim(mockRenderer);
    expect(() => sim.step(1 / 60)).not.toThrow();
  });

  it('splat() can be called without error', () => {
    const sim = new FluidSim(mockRenderer);
    expect(() => sim.splat(0.5, 0.5, 1.0, 0.0, 0.3)).not.toThrow();
  });

  it('dispose() can be called without error', () => {
    const sim = new FluidSim(mockRenderer);
    expect(() => sim.dispose()).not.toThrow();
  });
});
