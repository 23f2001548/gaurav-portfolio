// GLSL shader source strings for AXON-inspired hero particle + fluid system.

const PREAMBLE = `#version 300 es
precision highp float;
precision highp int;
`;

// ─── Shared fullscreen triangle vertex shader ──────────────────────────────
export const SIM_VERT = PREAMBLE + `
in vec2 position;
out vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

// ─── Fluid passes ──────────────────────────────────────────────────────────

export const FLUID_SPLAT_FRAG = PREAMBLE + `
uniform sampler2D uTarget;
uniform vec2      uPoint;
uniform float     uRadius;
uniform vec3      uColor;
uniform float     uAspectRatio;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 d = vUv - uPoint;
  d.x *= uAspectRatio;
  float splash = exp(-dot(d, d) / uRadius);
  fragColor = texture(uTarget, vUv) + vec4(uColor * splash, 1.0);
}
`;

export const FLUID_ADVECT_FRAG = PREAMBLE + `
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform float     uDissipation;
uniform float     uDt;
uniform vec2      uTexelSize;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec2 coord = vUv - uDt * uTexelSize * vel;
  fragColor = uDissipation * texture(uSource, coord);
}
`;

export const FLUID_VORTICITY_FRAG = PREAMBLE + `
uniform sampler2D uVelocity;
uniform vec2      uTexelSize;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).y;
  float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).y;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).x;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).x;
  float vort = 0.5 * (R - L - T + B);
  fragColor = vec4(vort, 0.0, 0.0, 1.0);
}
`;

export const FLUID_DIVERGENCE_FRAG = PREAMBLE + `
uniform sampler2D uVelocity;
uniform vec2      uTexelSize;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
  float div = 0.5 * (R - L + T - B);
  fragColor = vec4(div, 0.0, 0.0, 1.0);
}
`;

export const FLUID_PRESSURE_FRAG = PREAMBLE + `
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2      uTexelSize;
uniform float     uDissipation;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
  float div = texture(uDivergence, vUv).x;
  float p = (L + R + T + B - div) * 0.25 * uDissipation;
  fragColor = vec4(p, 0.0, 0.0, 1.0);
}
`;

export const FLUID_GRADIENT_FRAG = PREAMBLE + `
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2      uTexelSize;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float pL = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
  float pR = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
  float pT = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
  float pB = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
  vec2 vel = texture(uVelocity, vUv).xy;
  vel -= 0.5 * vec2(pR - pL, pT - pB);
  fragColor = vec4(vel, 0.0, 1.0);
}
`;

// ─── Particle simulation (ping-pong position update) ──────────────────────

export const PARTICLE_SIM_FRAG = PREAMBLE + `
uniform sampler2D uPositions;
uniform sampler2D uOrigins;
uniform sampler2D uRandom;
uniform float     uTime;
uniform float     uHZ;
uniform sampler2D uFluidVel;
uniform sampler2D uFluidDen;
uniform mat4      uModelMat;
uniform mat4      uProjView;
in vec2 vUv;
out vec4 fragColor;

// ── Curl noise helpers ──────────────────────────────────────────────────────
vec3 snoiseVec3(vec3 x) {
  float s  = sin(x.x * 1.1 + x.y * 0.7 + x.z * 1.3 + 0.0);
  float s1 = sin(x.y * 1.0 + x.z * 1.2 + x.x * 0.9 + 1.57);
  float s2 = sin(x.z * 1.4 + x.x * 1.0 + x.y * 0.6 + 3.14);
  return vec3(s, s1, s2);
}

vec3 curlNoise(vec3 p) {
  const float e = 0.1;
  vec3 dx = vec3(e, 0.0, 0.0);
  vec3 dy = vec3(0.0, e, 0.0);
  vec3 dz = vec3(0.0, 0.0, e);
  vec3 p_x0 = snoiseVec3(p - dx);
  vec3 p_x1 = snoiseVec3(p + dx);
  vec3 p_y0 = snoiseVec3(p - dy);
  vec3 p_y1 = snoiseVec3(p + dy);
  vec3 p_z0 = snoiseVec3(p - dz);
  vec3 p_z1 = snoiseVec3(p + dz);
  float x = p_y1.z - p_y0.z - p_z1.y + p_z0.y;
  float y = p_z1.x - p_z0.x - p_x1.z + p_x0.z;
  float z = p_x1.y - p_x0.y - p_y1.x + p_y0.x;
  return normalize(vec3(x, y, z) / (2.0 * e));
}

// ── SDF: twisted hollow ring ────────────────────────────────────────────────
// Mirror depth for symmetric seam
vec3 mirrorZ(vec3 p) {
  p.z = sqrt(p.z * p.z + 0.0215) - sqrt(0.012);
  return p;
}

// Rotate by quaternion (0.5, 0.5, 0.5, 0.5)
vec3 rotateQuat(vec3 v) {
  // q = (0.5, 0.5, 0.5, 0.5) normalised → identity-ish twisted rotation
  // applying: v' = q * (0, v) * q^-1
  float x = v.x, y = v.y, z = v.z;
  return vec3(z, x, y); // simplified for (0.5,0.5,0.5,0.5)
}

float sdfShape(vec3 p) {
  p = mirrorZ(p);
  p = rotateQuat(p);
  if (length(p) > 0.8) return length(p) - 0.7;
  // Torus-like ring with one large opening: major r=0.45, minor r=0.22
  vec2 q = vec2(length(p.xz) - 0.45, p.y);
  return length(q) - 0.22;
}

vec3 sdfNormal(vec3 p) {
  const float h = 0.001;
  vec2 k = vec2(1.0, -1.0);
  return normalize(
    k.xyy * sdfShape(p + k.xyy * h) +
    k.yyx * sdfShape(p + k.yyx * h) +
    k.yxy * sdfShape(p + k.yxy * h) +
    k.xxx * sdfShape(p + k.xxx * h)
  );
}

// ── Project world pos to screen UV ─────────────────────────────────────────
vec2 worldToScreenUV(vec3 worldPos) {
  vec4 clip = uProjView * uModelMat * vec4(worldPos, 1.0);
  vec3 ndc = clip.xyz / clip.w;
  return ndc.xy * 0.5 + 0.5;
}

void main() {
  vec3 pos    = texture(uPositions, vUv).xyz;
  vec3 origin = texture(uOrigins,   vUv).xyz;
  vec4 rnd    = texture(uRandom,    vUv);

  // Guard: collapse escaped particles
  if (length(pos) > 0.7) pos /= 2.0;

  // Curl noise drift
  pos += curlNoise(pos * 0.1 + uTime * 0.05) * 0.0002 * uHZ;

  // SDF surface attraction
  float sdf = sdfShape(pos);
  vec3 grad = sdfNormal(pos);
  pos += cross(normalize(pos + vec3(0.001)), normalize(grad)) * 0.0005;
  pos += -grad * sdf * 0.5;

  // Spring back to origin
  pos += (origin - pos) * 0.0002 * uHZ;

  // Fluid push
  vec2 screenUV = worldToScreenUV(pos);
  if (screenUV.x > 0.0 && screenUV.x < 1.0 && screenUV.y > 0.0 && screenUV.y < 1.0) {
    vec2 flow = texture(uFluidVel, screenUV).xy;
    float den = texture(uFluidDen, screenUV).r;
    pos += vec3(flow, 0.0) * 0.00004 * uHZ * den;
  }

  fragColor = vec4(pos, 1.0);
}
`;

// ─── Point sprite shaders ──────────────────────────────────────────────────

export const POINT_VERT = PREAMBLE + `
uniform sampler2D uPositions;
uniform float     uTime;
uniform float     uDPR;
uniform mat4      uModelMat;
uniform mat4      uViewMat;
uniform mat4      uProjMat;
in vec2  position;   // UV into positions texture
in vec4  aRandom;
out vec4 vRandom;
out float vScale;

void main() {
  vec3 worldPos = texture(uPositions, position).xyz;

  // Scatter outliers
  worldPos *= mix(1.0, 1.5, pow(aRandom.y, 150.0));

  vec4 viewPos = uViewMat * uModelMat * vec4(worldPos, 1.0);
  float viewDist = -viewPos.z;

  vScale = smoothstep(3.0, 15.0, viewDist) * mix(0.5, 1.0, aRandom.z);
  vRandom = aRandom;

  gl_PointSize = max(1.0, 0.04 * uDPR * 2.0 * vScale * (1000.0 / max(viewDist, 0.1)));
  gl_Position = uProjMat * viewPos;
}
`;

export const POINT_FRAG = PREAMBLE + `
uniform float uTime;
in vec4  vRandom;
in float vScale;
out vec4 fragColor;

void main() {
  // Discard outside circle
  vec2 uv = gl_PointCoord - 0.5;
  if (dot(uv, uv) > 0.25) discard;
  if (vScale < 0.1) discard;

  // Sparkle modulation
  float sparkle = 0.5 + (0.4 + sin(uTime * 4.0 + vRandom.y * 20.0)) * pow(vRandom.z, 10.0) * 2.5;

  // Colour: grey base mixed to lavender by rare particles
  vec3 baseCol = vec3(mix(0.0, 0.2, vRandom.x));
  vec3 lavender = vec3(0.6, 0.45, 1.0);
  vec3 col = mix(baseCol, lavender, pow(vRandom.z, 100.0));

  fragColor = vec4(col * sparkle, 1.0);
}
`;
