import { describe, it, expect } from 'vitest';
import * as S from '../heroShaders.js';

describe('heroShaders', () => {
  it('exports all required shader strings', () => {
    const names = [
      'SIM_VERT',
      'PARTICLE_SIM_FRAG',
      'FLUID_ADVECT_FRAG',
      'FLUID_DIVERGENCE_FRAG',
      'FLUID_PRESSURE_FRAG',
      'FLUID_GRADIENT_FRAG',
      'FLUID_VORTICITY_FRAG',
      'FLUID_SPLAT_FRAG',
      'POINT_VERT',
      'POINT_FRAG',
    ];
    for (const name of names) {
      expect(typeof S[name], `${name} should be a string`).toBe('string');
      expect(S[name].length, `${name} should not be empty`).toBeGreaterThan(0);
    }
  });

  it('all shaders contain precision highp float', () => {
    const names = [
      'SIM_VERT', 'PARTICLE_SIM_FRAG', 'FLUID_ADVECT_FRAG',
      'FLUID_DIVERGENCE_FRAG', 'FLUID_PRESSURE_FRAG', 'FLUID_GRADIENT_FRAG',
      'FLUID_VORTICITY_FRAG', 'FLUID_SPLAT_FRAG', 'POINT_VERT', 'POINT_FRAG',
    ];
    for (const name of names) {
      expect(S[name], `${name} should contain precision highp float`).toContain('precision highp float');
    }
  });

  it('PARTICLE_SIM_FRAG contains curlNoise and sdfShape', () => {
    expect(S.PARTICLE_SIM_FRAG).toContain('curlNoise');
    expect(S.PARTICLE_SIM_FRAG).toContain('sdfShape');
    expect(S.PARTICLE_SIM_FRAG).toContain('sdfNormal');
  });

  it('POINT_VERT references uPositions and aRandom', () => {
    expect(S.POINT_VERT).toContain('uPositions');
    expect(S.POINT_VERT).toContain('aRandom');
    expect(S.POINT_VERT).toContain('gl_PointSize');
  });
});
