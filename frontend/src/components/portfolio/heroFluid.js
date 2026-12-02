import * as THREE from 'three';
import {
  SIM_VERT,
  FLUID_SPLAT_FRAG,
  FLUID_ADVECT_FRAG,
  FLUID_VORTICITY_FRAG,
  FLUID_DIVERGENCE_FRAG,
  FLUID_PRESSURE_FRAG,
  FLUID_GRADIENT_FRAG,
} from './heroShaders.js';

// Sim settings (from AXON spec §8)
const VEL_DISSIPATION = 0.98;
const DEN_DISSIPATION = 0.97;
const PRESSURE_DISSIPATION = 0.95;
const PRESSURE_ITERATIONS = 5;

class PingPong {
  constructor(renderer, w, h, type) {
    const opts = {
      width: w, height: h,
      type,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    };
    this.read  = new THREE.WebGLRenderTarget(w, h, opts);
    this.write = new THREE.WebGLRenderTarget(w, h, opts);
  }
  swap() { [this.read, this.write] = [this.write, this.read]; }
  dispose() { this.read.dispose(); this.write.dispose(); }
}

function makeMaterial(fragSrc, uniforms = {}) {
  return new THREE.RawShaderMaterial({
    vertexShader: SIM_VERT,
    fragmentShader: fragSrc,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
}

export class FluidSim {
  constructor(renderer, { velRes = 256, dyeRes = 512 } = {}) {
    this._renderer = renderer;
    this._velRes = velRes;
    this._dyeRes = dyeRes;

    const type = renderer.capabilities?.isWebGL2
      ? THREE.HalfFloatType
      : THREE.FloatType;

    this._vel = new PingPong(renderer, velRes, velRes, type);
    this._dye = new PingPong(renderer, dyeRes, dyeRes, type);
    this._div = new THREE.WebGLRenderTarget(velRes, velRes, {
      type, format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    });
    this._vort = new THREE.WebGLRenderTarget(velRes, velRes, {
      type, format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    });
    this._pressure = new PingPong(renderer, velRes, velRes, type);

    // Shared orthographic scene for fullscreen passes
    this._scene  = new THREE.Scene();
    this._camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._geo    = new THREE.PlaneGeometry(2, 2);
    this._mesh   = new THREE.Mesh(this._geo, null);
    this._scene.add(this._mesh);

    const velTexel = new THREE.Vector2(1 / velRes, 1 / velRes);
    const dyeTexel = new THREE.Vector2(1 / dyeRes, 1 / dyeRes);

    this._mats = {
      splat: makeMaterial(FLUID_SPLAT_FRAG, {
        uTarget:      { value: null },
        uPoint:       { value: new THREE.Vector2() },
        uRadius:      { value: 0.3 },
        uColor:       { value: new THREE.Vector3() },
        uAspectRatio: { value: 1 },
      }),
      vorticity: makeMaterial(FLUID_VORTICITY_FRAG, {
        uVelocity: { value: null },
        uTexelSize: { value: velTexel },
      }),
      divergence: makeMaterial(FLUID_DIVERGENCE_FRAG, {
        uVelocity:  { value: null },
        uTexelSize: { value: velTexel },
      }),
      pressure: makeMaterial(FLUID_PRESSURE_FRAG, {
        uPressure:    { value: null },
        uDivergence:  { value: null },
        uTexelSize:   { value: velTexel },
        uDissipation: { value: PRESSURE_DISSIPATION },
      }),
      gradient: makeMaterial(FLUID_GRADIENT_FRAG, {
        uPressure:  { value: null },
        uVelocity:  { value: null },
        uTexelSize: { value: velTexel },
      }),
      advectVel: makeMaterial(FLUID_ADVECT_FRAG, {
        uVelocity:    { value: null },
        uSource:      { value: null },
        uDissipation: { value: VEL_DISSIPATION },
        uDt:          { value: 1 / 60 },
        uTexelSize:   { value: velTexel },
      }),
      advectDye: makeMaterial(FLUID_ADVECT_FRAG, {
        uVelocity:    { value: null },
        uSource:      { value: null },
        uDissipation: { value: DEN_DISSIPATION },
        uDt:          { value: 1 / 60 },
        uTexelSize:   { value: dyeTexel },
      }),
    };
  }

  _pass(target, material) {
    this._mesh.material = material;
    this._renderer.setRenderTarget(target);
    this._renderer.render(this._scene, this._camera);
  }

  splat(x, y, dx, dy, radius) {
    const size = this._renderer.getSize?.(new THREE.Vector2()) ?? { width: 800, height: 600 };
    const aspect = (size.width ?? 800) / (size.height ?? 600);

    // Splat into velocity
    const vm = this._mats.splat;
    vm.uniforms.uTarget.value = this._vel.read.texture;
    vm.uniforms.uPoint.value.set(x, y);
    vm.uniforms.uRadius.value = radius;
    vm.uniforms.uColor.value.set(dx, dy, 1.0);
    vm.uniforms.uAspectRatio.value = aspect;
    this._pass(this._vel.write, vm);
    this._vel.swap();

    // Splat density (white)
    vm.uniforms.uTarget.value = this._dye.read.texture;
    vm.uniforms.uColor.value.set(1.0, 1.0, 1.0);
    this._pass(this._dye.write, vm);
    this._dye.swap();
  }

  step(dt) {
    // 1. Vorticity
    this._mats.vorticity.uniforms.uVelocity.value = this._vel.read.texture;
    this._pass(this._vort, this._mats.vorticity);

    // 2. Divergence
    this._mats.divergence.uniforms.uVelocity.value = this._vel.read.texture;
    this._pass(this._div, this._mats.divergence);

    // 3. Pressure — Jacobi iterations
    const pm = this._mats.pressure;
    pm.uniforms.uDivergence.value = this._div.texture;
    for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
      pm.uniforms.uPressure.value = this._pressure.read.texture;
      this._pass(this._pressure.write, pm);
      this._pressure.swap();
    }

    // 4. Gradient subtract
    const gm = this._mats.gradient;
    gm.uniforms.uPressure.value = this._pressure.read.texture;
    gm.uniforms.uVelocity.value = this._vel.read.texture;
    this._pass(this._vel.write, gm);
    this._vel.swap();

    // 5. Advect velocity
    const avm = this._mats.advectVel;
    avm.uniforms.uVelocity.value = this._vel.read.texture;
    avm.uniforms.uSource.value   = this._vel.read.texture;
    avm.uniforms.uDt.value       = dt;
    this._pass(this._vel.write, avm);
    this._vel.swap();

    // 6. Advect dye
    const adm = this._mats.advectDye;
    adm.uniforms.uVelocity.value = this._vel.read.texture;
    adm.uniforms.uSource.value   = this._dye.read.texture;
    adm.uniforms.uDt.value       = dt;
    this._pass(this._dye.write, adm);
    this._dye.swap();

    this._renderer.setRenderTarget(null);
  }

  get velocityTarget() { return this._vel.read; }
  get dyeTarget()      { return this._dye.read; }

  dispose() {
    this._vel.dispose();
    this._dye.dispose();
    this._div.dispose();
    this._vort.dispose();
    this._pressure.dispose();
    this._geo.dispose();
    for (const m of Object.values(this._mats)) m.dispose();
  }
}
