import * as THREE from 'three';
import { SIM_VERT, PARTICLE_SIM_FRAG, POINT_VERT, POINT_FRAG } from './heroShaders.js';

class PingPong {
  constructor(w, h, type) {
    const opts = {
      width: w, height: h, type,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    };
    this.read  = new THREE.WebGLRenderTarget(w, h, opts);
    this.write = new THREE.WebGLRenderTarget(w, h, opts);
  }
  swap() { [this.read, this.write] = [this.write, this.read]; }
  dispose() { this.read.dispose(); this.write.dispose(); }
}

function seedPositions(count) {
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    data[i * 4]     = (Math.random() * 2 - 1);
    data[i * 4 + 1] = (Math.random() * 2 - 1);
    data[i * 4 + 2] = (Math.random() * 2 - 1);
    data[i * 4 + 3] = 1.0;
  }
  return data;
}

function makeDataTex(data, size) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}

export class ParticleSim {
  constructor(renderer, scene, count) {
    this._renderer = renderer;
    this._count = count;
    const texSize = Math.round(Math.sqrt(count));

    const type = renderer.capabilities?.isWebGL2
      ? THREE.HalfFloatType
      : THREE.FloatType;

    // Seed positions texture
    const posData = seedPositions(count);
    this._origins = makeDataTex(posData.slice(), texSize);
    this._randomTex = (() => {
      const d = new Float32Array(count * 4);
      for (let i = 0; i < count * 4; i++) d[i] = Math.random();
      return makeDataTex(d, texSize);
    })();

    // Ping-pong position targets
    this._pos = new PingPong(texSize, texSize, type);

    // Shared ortho scene for sim pass
    this._simScene  = new THREE.Scene();
    this._simCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._simGeo    = new THREE.PlaneGeometry(2, 2);

    this._simMat = new THREE.RawShaderMaterial({
      vertexShader:   SIM_VERT,
      fragmentShader: PARTICLE_SIM_FRAG,
      uniforms: {
        uPositions: { value: null },
        uOrigins:   { value: this._origins },
        uRandom:    { value: this._randomTex },
        uTime:      { value: 0 },
        uHZ:        { value: 1 },
        uFluidVel:  { value: null },
        uFluidDen:  { value: null },
        uModelMat:  { value: new THREE.Matrix4() },
        uProjView:  { value: new THREE.Matrix4() },
      },
      depthTest: false,
      depthWrite: false,
    });

    this._simMesh = new THREE.Mesh(this._simGeo, this._simMat);
    this._simScene.add(this._simMesh);

    // Build UV grid geometry for point sprite rendering
    const uvs     = new Float32Array(count * 2);
    const randoms = new Float32Array(count * 4);
    const rndData = this._randomTex.image?.data ?? new Float32Array(count * 4);
    for (let j = 0; j < texSize; j++) {
      for (let i = 0; i < texSize; i++) {
        const idx = j * texSize + i;
        uvs[idx * 2]     = (i + 0.5) / texSize;
        uvs[idx * 2 + 1] = (j + 0.5) / texSize;
        randoms[idx * 4]     = rndData[idx * 4]     ?? Math.random();
        randoms[idx * 4 + 1] = rndData[idx * 4 + 1] ?? Math.random();
        randoms[idx * 4 + 2] = rndData[idx * 4 + 2] ?? Math.random();
        randoms[idx * 4 + 3] = rndData[idx * 4 + 3] ?? Math.random();
      }
    }

    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(uvs, 2));
    ptGeo.setAttribute('aRandom',  new THREE.BufferAttribute(randoms, 4));

    this._ptMat = new THREE.RawShaderMaterial({
      vertexShader:   POINT_VERT,
      fragmentShader: POINT_FRAG,
      uniforms: {
        uPositions: { value: null },
        uTime:      { value: 0 },
        uDPR:       { value: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio : 1, 2) },
        uModelMat:  { value: new THREE.Matrix4() },
        uViewMat:   { value: new THREE.Matrix4() },
        uProjMat:   { value: new THREE.Matrix4() },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
    });

    this._points = new THREE.Points(ptGeo, this._ptMat);
    this._points.frustumCulled = false;
    scene.add(this._points);

    this._time = 0;

    // Seed the ping-pong targets with initial positions
    this._seedPositions(posData, texSize);
  }

  _seedPositions(posData, texSize) {
    const seedTex = makeDataTex(posData, texSize);
    // Render seed texture into both ping-pong targets via a copy pass
    const copyMat = new THREE.RawShaderMaterial({
      vertexShader: SIM_VERT,
      fragmentShader: `#version 300 es
precision highp float;
uniform sampler2D uSeed;
in vec2 vUv;
out vec4 fragColor;
void main() { fragColor = texture(uSeed, vUv); }`,
      uniforms: { uSeed: { value: seedTex } },
      depthTest: false,
      depthWrite: false,
    });
    this._simMesh.material = copyMat;
    this._renderer.setRenderTarget(this._pos.read);
    this._renderer.render(this._simScene, this._simCamera);
    this._renderer.setRenderTarget(this._pos.write);
    this._renderer.render(this._simScene, this._simCamera);
    this._renderer.setRenderTarget(null);
    this._simMesh.material = this._simMat;
    copyMat.dispose();
    seedTex.dispose();
  }

  step(dt, velTex, dyeTex, modelMat, projViewMat) {
    this._time += dt;
    const u = this._simMat.uniforms;
    u.uPositions.value = this._pos.read.texture;
    u.uFluidVel.value  = velTex;
    u.uFluidDen.value  = dyeTex;
    u.uTime.value      = this._time;
    u.uHZ.value        = dt * 60;
    if (modelMat)   u.uModelMat.value  = modelMat;
    if (projViewMat) u.uProjView.value = projViewMat;

    this._renderer.setRenderTarget(this._pos.write);
    this._renderer.render(this._simScene, this._simCamera);
    this._pos.swap();
    this._renderer.setRenderTarget(null);

    // Update point sprite with new positions
    this._ptMat.uniforms.uPositions.value = this._pos.read.texture;
    this._ptMat.uniforms.uTime.value      = this._time;
    if (modelMat)   this._ptMat.uniforms.uModelMat.value = modelMat;
  }

  get points() { return this._points; }

  dispose() {
    this._pos.dispose();
    this._origins.dispose();
    this._randomTex.dispose();
    this._simGeo.dispose();
    this._simMat.dispose();
    this._points.geometry.dispose();
    this._ptMat.dispose();
  }
}
