// Pipeline de renderizado "PS1": 320x240 internos, escalado nearest-neighbor,
// dithering ordenado 4x4, cuantización a 15 bits, vertex jitter, mapeo de
// textura afín, iluminación por vértice (Gouraud) y niebla lineal.
// Todo el color se maneja en espacio gamma (como en la consola): no hay
// conversión de color ni gestión de color de three.js.
import * as THREE from 'three';

export const INTERNAL_W = 320;
export const INTERNAL_H = 240;

THREE.ColorManagement.enabled = false;

// Uniformes globales compartidos por referencia entre todos los materiales.
export const globalUniforms = {
  uRes: { value: new THREE.Vector2(INTERNAL_W, INTERNAL_H) },
  uJitter: { value: 1.0 },      // 0..1 fuerza del vertex snapping
  uAffine: { value: 1.0 },      // 0..1 fuerza del mapeo afín
  uTime: { value: 0 },          // segundos
  uAmbient: { value: new THREE.Color(0x4a5068) },
  uLightDir: { value: new THREE.Vector3(0.45, 0.8, 0.4).normalize() },
  uLightColor: { value: new THREE.Color(0xd8cfc0) },
  uFogColor: { value: new THREE.Color(0x1c2233) },
  uFogNear: { value: 40 },
  uFogFar: { value: 320 },
  uWaveAmp: { value: 0.2 },     // oleaje del Paraná
  uWind: { value: 1.0 },        // flameo de banderas
  uUnfurl: { value: 0.0 },      // 0..1 despliegue de banderas
};

const VERT = /* glsl */ `
uniform vec2 uRes;
uniform float uJitter;
uniform float uAffine;
uniform float uTime;
uniform vec3 uAmbient;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uWaveAmp;
uniform float uWind;
uniform float uUnfurl;
uniform vec3 uOffset;
uniform float uUnlit;
uniform vec2 uUvScroll;

varying vec2 vUv;
varying float vW;
varying vec3 vLight;
varying float vFog;
varying vec3 vCol;

void main() {
  vec3 pos = position;
  vec3 nrm = normal;

  #ifdef WAVE
    // Oleaje: suma de senos sobre la posición de mundo. El borde lejano
    // (uv.y -> 0) se mueve menos para que el horizonte no se rompa.
    vec4 wp0 = modelMatrix * vec4(pos, 1.0);
    float h = sin(wp0.x * 0.11 + uTime * 1.3) * 0.5
            + sin(wp0.z * 0.17 - uTime * 1.1) * 0.35
            + sin((wp0.x + wp0.z) * 0.31 + uTime * 2.1) * 0.15;
    pos.y += h * uWaveAmp;
    nrm = normalize(vec3(-cos(wp0.x * 0.11 + uTime * 1.3) * 0.055 * uWaveAmp, 1.0,
                          -cos(wp0.z * 0.17 - uTime * 1.1) * 0.06 * uWaveAmp));
  #endif

  #ifdef FLAG
    // Bandera: uv.x = 0 en el mástil, 1 en el extremo libre.
    float k = uv.x;
    float ph = uTime * 6.0 * uWind - k * 7.0;
    pos.z += sin(ph) * 0.32 * k;
    pos.y += sin(ph * 0.7 + 1.3) * 0.10 * k - k * k * 0.22 * (0.4 + 0.6 * uWind);
    pos.x *= uUnfurl;
    nrm = normalize(vec3(-cos(ph) * 2.2 * k, 0.0, 1.0));
  #endif

  pos += uOffset;

  vec4 wp = modelMatrix * vec4(pos, 1.0);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;

  // Vertex jitter: los vértices se ajustan a la grilla de 320x240.
  vec2 grid = uRes * 0.5;
  vec2 snapped = floor(gl_Position.xy / gl_Position.w * grid + 0.5) / grid;
  gl_Position.xy = mix(gl_Position.xy, snapped * gl_Position.w, uJitter);

  // Mapeo afín: se interpola uv*w y w; el cociente en el fragmento da
  // coordenadas lineales en pantalla, sin corrección de perspectiva.
  float w = max(gl_Position.w, 0.0001);
  vUv = (uv + uUvScroll) * mix(1.0, w, uAffine);
  vW = mix(1.0, w, uAffine);

  vec3 n = normalize(mat3(modelMatrix) * nrm);
  float d = max(dot(n, uLightDir), 0.0);
  vLight = mix(uAmbient + uLightColor * d, vec3(1.0), uUnlit);

  vFog = clamp((-mv.z - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);

  #ifdef USE_COLOR
    vCol = color;
  #else
    vCol = vec3(1.0);
  #endif
}
`;

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform vec3 uTint;
uniform vec3 uEmissive;
uniform vec3 uFogColor;
uniform float uOpacity;
uniform float uAlphaTest;
uniform float uFogEnable;
uniform float uFlash;

varying vec2 vUv;
varying float vW;
varying vec3 vLight;
varying float vFog;
varying vec3 vCol;

void main() {
  vec2 uv = vUv / vW;
  #ifdef USE_MAP
    vec4 t = texture2D(map, uv);
  #else
    vec4 t = vec4(1.0);
  #endif
  float a = t.a * uOpacity;
  if (a < uAlphaTest) discard;
  vec3 c = t.rgb * vCol * uTint * vLight + uEmissive;
  c = mix(c, uFogColor, vFog * uFogEnable);
  c = mix(c, vec3(1.0), uFlash);
  gl_FragColor = vec4(c, a);
}
`;

/**
 * Crea un material del pipeline PS1.
 * opts: map, tint, emissive, opacity, alphaTest, unlit, fog, side,
 *       transparent, additive, vertexColors, wave, flag, depthWrite, depthTest, offset, uvScroll
 */
export function makeMaterial(opts = {}) {
  const defines = {};
  if (opts.map) defines.USE_MAP = '';
  if (opts.wave) defines.WAVE = '';
  if (opts.flag) defines.FLAG = '';

  const uniforms = {
    // globales (compartidos por referencia)
    uRes: globalUniforms.uRes,
    uJitter: globalUniforms.uJitter,
    uAffine: globalUniforms.uAffine,
    uTime: globalUniforms.uTime,
    uAmbient: globalUniforms.uAmbient,
    uLightDir: globalUniforms.uLightDir,
    uLightColor: globalUniforms.uLightColor,
    uFogColor: globalUniforms.uFogColor,
    uFogNear: globalUniforms.uFogNear,
    uFogFar: globalUniforms.uFogFar,
    uWaveAmp: globalUniforms.uWaveAmp,
    uWind: globalUniforms.uWind,
    uUnfurl: globalUniforms.uUnfurl,
    // propios
    map: { value: opts.map || null },
    uTint: { value: new THREE.Color(opts.tint !== undefined ? opts.tint : 0xffffff) },
    uEmissive: { value: new THREE.Color(opts.emissive !== undefined ? opts.emissive : 0x000000) },
    uOpacity: { value: opts.opacity !== undefined ? opts.opacity : 1.0 },
    uAlphaTest: { value: opts.alphaTest !== undefined ? opts.alphaTest : 0.0 },
    uFogEnable: { value: opts.fog === false ? 0.0 : 1.0 },
    uFlash: { value: 0.0 },
    uUnlit: { value: opts.unlit ? 1.0 : 0.0 },
    uOffset: { value: opts.offset || new THREE.Vector3() },
    uUvScroll: { value: opts.uvScroll || new THREE.Vector2(0, 0) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: opts.side !== undefined ? opts.side : THREE.FrontSide,
    transparent: !!opts.transparent || !!opts.additive,
    depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : !opts.additive,
    depthTest: opts.depthTest !== undefined ? opts.depthTest : true,
    vertexColors: !!opts.vertexColors,
  });
  if (opts.additive) mat.blending = THREE.AdditiveBlending;
  return mat;
}

const POST_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const POST_FRAG = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uDither;
uniform float uLevels;
uniform vec3 uFadeColor;
uniform float uFade;
uniform float uFlash;
varying vec2 vUv;

float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}
float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  // Dithering ordenado 4x4 + cuantización a 5 bits por canal (15 bits).
  float d = bayer4(gl_FragCoord.xy) - 0.5;
  c = clamp(c + d * uDither / uLevels, 0.0, 1.0);
  c = floor(c * uLevels + 0.5) / uLevels;
  c = mix(c, uFadeColor, uFade);
  c = mix(c, vec3(1.0), uFlash);
  gl_FragColor = vec4(c, 1.0);
}
`;

/**
 * Crea el renderer y el pipeline de dos pasadas.
 * Devuelve { renderer, render(scene, camera), post, target }.
 */
export function createPipeline(canvas) {
  canvas.width = INTERNAL_W;
  canvas.height = INTERNAL_H;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(INTERNAL_W, INTERNAL_H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.autoClear = true;
  renderer.setClearColor(0x000000, 1);

  const target = new THREE.WebGLRenderTarget(INTERNAL_W, INTERNAL_H, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true,
    stencilBuffer: false,
  });

  const postUniforms = {
    tDiffuse: { value: target.texture },
    uDither: { value: 1.0 },
    uLevels: { value: 31.0 },
    uFadeColor: { value: new THREE.Color(0x000000) },
    uFade: { value: 0.0 },
    uFlash: { value: 0.0 },
  };
  const postMaterial = new THREE.ShaderMaterial({
    uniforms: postUniforms,
    vertexShader: POST_VERT,
    fragmentShader: POST_FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const postMesh = new THREE.Mesh(tri, postMaterial);
  postMesh.frustumCulled = false;
  const postScene = new THREE.Scene();
  postScene.add(postMesh);
  const postCamera = new THREE.Camera();

  function render(scene, camera) {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
  }

  return { renderer, render, post: postUniforms, target, postMaterial };
}

/** Textura de canvas con filtrado nearest (PS1). */
export function canvasTexture(canvas, { repeat = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
