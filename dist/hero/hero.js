/* Self-contained dial field. All per-dial animation happens on the GPU.
 * The supplied Leo rig runs in a separate SVG layer.
 * Module scope deliberately avoids the rig's global $, lerp, E, and S helpers.
 */
import * as THREE from './vendor/three.r169.module.min.js';

const CONFIG = Object.freeze({
  breakpoint: 900, desktopColumns: 150, desktopRows: 96, phoneColumns: 72, phoneRows: 62,
  seed: 20261031, spacing: 1, dialSize: .82, dprLimit: 1.75, rippleCount: 12,
  rippleSpeed: 9, rippleWidth: 1.4, rippleDecay: .85, trailAmplitude: .42, clickAmplitude: 1.45,
  trailDistance: 2.4, trailInterval: .12, idleAfter: 3, idleInterval: 5.2, idleAmplitude: .85,
  attractionRadiusSquared: 14, attractionEase: 6, fogNear: 16, fogFar: 74,
  cameraHeight: 6.4, cameraZ: 15, cameraLookZ: -6, landscapeFov: 30, portraitFov: 46,
  leoX: 210, leoY: 500, leoScale: 1.10, leoPhoneScale: 1, helloDuration: 2.4,
});
const THEMES = Object.freeze({
  light: { bg: '#fbfcf8', face: '#ffffff', ring: '#d0d9d1', needle: '#4a5d55', hot: '#0e8a63', needleHot: '#0a6b4c', shade: '#e7ece5', glow: .55 },
  night: { bg: '#08140f', face: '#0f241d', ring: '#21423a', needle: '#6f8f82', hot: '#8ff0c0', needleHot: '#e2f5c0', shade: '#060f0b', glow: 1 },
});

const hero = document.getElementById('dial-hero');
const canvas = document.getElementById('dial-field');
const leoBox = document.getElementById('leo-box');
const hint = document.getElementById('field-hint');
const motionButton = document.getElementById('motion-switch');
const media = matchMedia('(prefers-reduced-motion: reduce)');
// Reproducible fallback/still QA without changing a visitor's device preferences.
const query = new URLSearchParams(location.search);
let reducedMotion = media.matches || query.get('motion') === 'still';
let theme = 'light', userPaused = false, visible = false, destroyed = false, contextLost = false;
let inspection = null;
let elapsed = 0, lastStamp = null, frameRequest = 0, renderedFrames = 0;
let lastIdle = -2.2, rippleIndex = 0, lastRipple = null, lastKind = null;
let geometry = null, compact = null, width = 1, height = 1, layout = null;
let firstFrameMs = null;
const frameIntervals = [];
const pointer = { x: .5, y: .5, hasPosition: false, target: 0, strength: 0, lastMove: 0,
  lastTrailTime: -99, lastTrailX: Infinity, lastTrailZ: Infinity, down: null };
const parallax = { x: 0, y: 0 };
const leo = { arm: reducedMotion ? -12 : -150, look: -4, happyUntil: -1, presentUntil: -1 };
window.mountLeo(leoBox);

const uniforms = {
  uTime: { value: 0 }, uPointer: { value: new THREE.Vector2(0, 0) }, uPointerOn: { value: 0 },
  uRipple: { value: Array.from({ length: CONFIG.rippleCount }, () => new THREE.Vector4(0, 0, -999, 0)) },
  uSize: { value: CONFIG.dialSize }, uSpeed: { value: CONFIG.rippleSpeed }, uWidth: { value: CONFIG.rippleWidth },
  uDecay: { value: CONFIG.rippleDecay }, uRadiusSquared: { value: CONFIG.attractionRadiusSquared },
  uFogNear: { value: CONFIG.fogNear }, uFogFar: { value: CONFIG.fogFar },
  uBackground: { value: new THREE.Color() }, uFace: { value: new THREE.Color() }, uRing: { value: new THREE.Color() },
  uNeedle: { value: new THREE.Color() }, uHot: { value: new THREE.Color() }, uNeedleHot: { value: new THREE.Color() },
  uShade: { value: new THREE.Color() }, uGlow: { value: .55 },
};

const material = new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
  vertexShader: `
    attribute vec2 aOffset;
    attribute vec2 aRandom;
    uniform float uTime, uPointerOn, uSize, uSpeed, uWidth, uDecay, uRadiusSquared, uFogNear, uFogFar;
    uniform vec2 uPointer;
    uniform vec4 uRipple[${CONFIG.rippleCount}];
    varying vec2 vUv;
    varying float vHeat, vAngle, vFog, vLift;
    void main() {
      float height = 0.0;
      for (int i = 0; i < ${CONFIG.rippleCount}; i++) {
        float age = uTime - uRipple[i].z;
        if (age >= 0.0 && age < 9.0 && uRipple[i].w > 0.0) {
          float distanceToSource = distance(aOffset, uRipple[i].xy);
          float front = (distanceToSource - uSpeed * age) / uWidth;
          height += exp(-front * front) * exp(-uDecay * age) * uRipple[i].w;
        }
      }
      vec2 delta = uPointer - aOffset;
      float attraction = uPointerOn * exp(-dot(delta, delta) / uRadiusSquared);
      float angle = aRandom.x + .35 * sin(.55 * uTime + aRandom.y) + 2.2 * height;
      // UV +Y maps to world -Z. Wrap the difference so a needle never takes the long turn.
      float towardCursor = atan(delta.x, -delta.y);
      float difference = mod(towardCursor - angle + 3.14159265, 6.28318531) - 3.14159265;
      angle += difference * clamp(attraction * 1.35, 0.0, 1.0);
      float heat = clamp(height + attraction * .95, 0.0, 1.0);
      vec3 point = position * uSize * (1.0 + .28 * min(height, 1.0) + .10 * attraction);
      point.xz += aOffset;
      point.y += .38 * height + .20 * attraction;
      vec4 viewPoint = modelViewMatrix * vec4(point, 1.0);
      vUv = uv; vHeat = heat; vAngle = angle; vLift = clamp(height + attraction, 0.0, 1.0);
      vFog = smoothstep(uFogNear, uFogFar, -viewPoint.z);
      gl_Position = projectionMatrix * viewPoint;
    }
  `,
  fragmentShader: `
    uniform vec3 uBackground, uFace, uRing, uNeedle, uHot, uNeedleHot, uShade;
    uniform float uGlow;
    varying vec2 vUv;
    varying float vHeat, vAngle, vFog, vLift;
    float edge(float sdf) { float aa = max(fwidth(sdf), .0005); return 1.0 - smoothstep(-aa, aa, sdf); }
    void main() {
      vec2 p = vUv - .5;
      float radius = length(p);
      if (radius > .5) discard;
      float disc = edge(radius - .40);
      float ring = edge(abs(radius - .365) - .013);
      vec2 direction = vec2(sin(vAngle), cos(vAngle));
      float along = clamp(dot(p, direction), 0.0, .29);
      float needle = edge(length(p - direction * along) - .020);
      float hub = edge(radius - .047);
      vec3 face = mix(uFace, uHot, vHeat * .06);
      face = mix(face, mix(uRing, uHot, vHeat), ring);
      face = mix(face, mix(uNeedle, uNeedleHot, vHeat), max(needle, hub));
      float halo = exp(-pow((radius - .40) / .061, 2.0)) * edge(radius - .487);
      float shadow = halo * (.30 + .16 * vLift);
      float glow = halo * vHeat * uGlow;
      vec3 rim = mix(uShade, uHot, min(1.0, vHeat * 1.2));
      vec3 color = mix(rim, face, disc);
      float alpha = disc + (1.0 - disc) * max(shadow, glow);
      color = mix(color, uBackground, vFog);
      alpha *= 1.0 - vFog;
      gl_FragColor = vec4(color, alpha);
      #include <colorspace_fragment>
    }
  `,
});
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CONFIG.landscapeFov, 1, .1, 200);
const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
mesh.frustumCulled = false;
scene.add(mesh);
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const worldPoint = new THREE.Vector3();
let renderer = null;
try {
  if (query.get('webgl') === 'off') throw new Error('Intentional WebGL fallback preview');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
} catch {
  hero.classList.add('is-fallback');
}

// Only setup / breakpoint changes allocate per-instance data. Never called in a frame loop.
function makeGrid(isCompact) {
  let seed = CONFIG.seed;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const columns = isCompact ? CONFIG.phoneColumns : CONFIG.desktopColumns;
  const rows = isCompact ? CONFIG.phoneRows : CONFIG.desktopRows;
  const count = columns * rows;
  const offsets = new Float32Array(count * 2), randoms = new Float32Array(count * 2);
  // Far -> near. All rows share one transparent material and one draw call.
  for (let row = 0, i = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++, i++) {
      offsets[2 * i] = (col - (columns - 1) / 2 + (row % 2) / 2) * CONFIG.spacing;
      offsets[2 * i + 1] = (14 - rows + row) * CONFIG.spacing;
      randoms[2 * i] = (random() * 2 - 1) * 2.4;
      randoms[2 * i + 1] = random() * Math.PI * 2;
    }
  }
  const next = new THREE.InstancedBufferGeometry();
  next.setIndex([0, 1, 2, 2, 1, 3]);
  next.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, .5, .5, 0, .5, -.5, 0, -.5, .5, 0, -.5], 3));
  next.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  next.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 2));
  next.setAttribute('aRandom', new THREE.InstancedBufferAttribute(randoms, 2));
  next.instanceCount = count;
  mesh.geometry.dispose();
  geometry = next;
  mesh.geometry = next;
}

const damping = (rate, dt) => 1 - Math.exp(-rate * dt);
function canAnimate() { return !destroyed && visible && !document.hidden && !reducedMotion && !userPaused; }
function stopLoop() { cancelAnimationFrame(frameRequest); frameRequest = 0; lastStamp = null; updateInspection(); }
function startLoop() { if (canAnimate() && !frameRequest) frameRequest = requestAnimationFrame(frame); updateInspection(); }
function refreshLoop() { if (canAnimate()) startLoop(); else stopLoop(); }
function updateCamera(dt, calm = false) {
  const wantX = !calm && pointer.hasPosition ? (pointer.x - .5) * 2 : 0;
  const wantY = !calm && pointer.hasPosition ? (pointer.y - .5) * 2 : 0;
  parallax.x += (wantX - parallax.x) * damping(3.5, dt);
  parallax.y += (wantY - parallax.y) * damping(3.5, dt);
  camera.position.set(calm ? 0 : parallax.x * .9 + Math.sin(elapsed * .11) * .18,
    CONFIG.cameraHeight - (calm ? 0 : parallax.y * .5), CONFIG.cameraZ);
  camera.lookAt(calm ? 0 : parallax.x * .6, 0, CONFIG.cameraLookZ);
  camera.updateMatrixWorld();
}
// Coordinates are relative to the hero, not the viewport. The camera is current before every raycast.
function toWorld(x, y) {
  ndc.set(x / width * 2 - 1, 1 - y / height * 2);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.ray.intersectPlane(ground, worldPoint);
  if (!hit || hit.z < -100 || hit.z > 16 || Math.abs(hit.x) > 100) return null;
  return hit;
}
function spawn(point, amplitude, kind) {
  if (!point || reducedMotion || userPaused || !renderer || contextLost) return;
  uniforms.uRipple.value[rippleIndex].set(point.x, point.z, elapsed, amplitude);
  rippleIndex = (rippleIndex + 1) % CONFIG.rippleCount;
  lastRipple = { x: point.x, z: point.z, at: elapsed, amplitude };
  lastKind = kind;
}
function clearRipples() { uniforms.uRipple.value.forEach(r => r.set(0, 0, -999, 0)); }

function resize() {
  if (destroyed) return;
  const rect = hero.getBoundingClientRect(), leoRect = leoBox.getBoundingClientRect();
  width = Math.max(1, rect.width); height = Math.max(1, rect.height);
  layout = { leoX: leoRect.left - rect.left + leoRect.width * CONFIG.leoX / 420,
    leoY: leoRect.top - rect.top + leoRect.height * CONFIG.leoY / 520 };
  const nextCompact = width < CONFIG.breakpoint;
  if (compact !== nextCompact) { compact = nextCompact; makeGrid(compact); }
  camera.aspect = width / height;
  camera.fov = width / height < 1 ? CONFIG.portraitFov : CONFIG.landscapeFov;
  camera.updateProjectionMatrix();
  if (renderer && !contextLost) {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, CONFIG.dprLimit));
    renderer.setSize(width, height, false);
  }
  updateCamera(0, reducedMotion);
  // A stopped hero needs exactly one redraw after a real layout change.
  if (!canAnimate()) render(0);
}
function drawLeo(dt, calm) {
  const targetLook = !calm && pointer.hasPosition ? Math.max(-10, Math.min(10, (pointer.x - layout.leoX / width) * 26)) : -4;
  const waving = !calm && elapsed < CONFIG.helloDuration;
  const presenting = !calm && elapsed < leo.presentUntil;
  const targetArm = calm ? -12 : presenting ? -112 : waving ? -150 + 20 * Math.sin(elapsed * 10) : -12;
  if (calm) { leo.look = -4; leo.arm = -12; }
  else { leo.look += (targetLook - leo.look) * damping(5, dt); leo.arm += (targetArm - leo.arm) * damping(waving ? 28 : 9, dt); }
  window.drawLion(calm ? 0 : elapsed, { x: CONFIG.leoX, y: CONFIG.leoY, s: compact ? CONFIG.leoPhoneScale : CONFIG.leoScale,
    arms: [10, leo.arm], look: leo.look, env: 0, smile: 1, happy: !calm && elapsed < leo.happyUntil });
}
function render(dt) {
  const calm = reducedMotion;
  uniforms.uTime.value = calm ? 0 : elapsed;
  updateCamera(dt, calm);
  let hit = null;
  if (pointer.hasPosition && !calm) hit = toWorld(pointer.x * width, pointer.y * height);
  if (hit) uniforms.uPointer.value.set(hit.x, hit.z);
  const target = hit && !calm ? pointer.target : 0;
  pointer.strength += (target - pointer.strength) * damping(CONFIG.attractionEase, dt);
  uniforms.uPointerOn.value = calm ? 0 : pointer.strength;
  if (!calm && !userPaused && elapsed - pointer.lastMove > CONFIG.idleAfter && elapsed - lastIdle >= CONFIG.idleInterval) {
    spawn(toWorld(layout.leoX, layout.leoY), CONFIG.idleAmplitude, 'idle');
    lastIdle = elapsed;
  }
  if (renderer && !contextLost) renderer.render(scene, camera);
  drawLeo(dt, calm);
  if (firstFrameMs === null) firstFrameMs = performance.now();
  renderedFrames++;
  updateInspection();
}
function frame(stamp) {
  frameRequest = 0;
  if (!canAnimate()) { lastStamp = null; return; }
  const rawDelta = lastStamp === null ? 0 : (stamp - lastStamp) / 1000;
  const dt = Math.min(.05, Math.max(0, rawDelta));
  lastStamp = stamp; elapsed += dt;
  if (rawDelta > 0) { frameIntervals.push(rawDelta * 1000); if (frameIntervals.length > 180) frameIntervals.shift(); }
  render(dt);
  startLoop();
}

function setTheme(name) {
  if (!Object.hasOwn(THEMES, name)) return;
  theme = name;
  const colors = THEMES[name];
  document.documentElement.dataset.theme = name;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.bg);
  for (const [key, value] of Object.entries({ uBackground: colors.bg, uFace: colors.face, uRing: colors.ring,
    uNeedle: colors.needle, uHot: colors.hot, uNeedleHot: colors.needleHot, uShade: colors.shade })) uniforms[key].value.set(value);
  uniforms.uGlow.value = colors.glow;
  if (renderer && !contextLost) renderer.setClearColor(colors.bg, 1);
  document.querySelectorAll('[data-theme-choice]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === name)));
  if (layout && !canAnimate()) render(0);
}
function syncMotion() {
  reducedMotion = media.matches || query.get('motion') === 'still';
  document.documentElement.dataset.motion = reducedMotion ? 'still' : 'animated';
  if (motionButton) motionButton.hidden = reducedMotion;
  if (reducedMotion) {
    clearRipples(); pointer.target = 0; pointer.strength = 0;
    leo.happyUntil = -1; leo.presentUntil = -1;
    if (layout) render(0);
  }
  refreshLoop();
}
function togglePause() {
  userPaused = !userPaused;
  motionButton.classList.toggle('is-paused', userPaused);
  const label = userPaused ? 'Resume animation' : 'Pause animation';
  motionButton.setAttribute('aria-label', label); motionButton.title = label;
  refreshLoop();
}

const events = new AbortController();
const listen = (target, type, fn, options = {}) => target?.addEventListener(type, fn, { ...options, signal: events.signal });
const isControl = target => target.closest('a,button,input,select,textarea,[role="button"]');
function locatePointer(event) {
  const rect = hero.getBoundingClientRect();
  pointer.x = (event.clientX - rect.left) / width;
  pointer.y = (event.clientY - rect.top) / height;
  pointer.hasPosition = true;
  pointer.lastMove = elapsed;
}
listen(hero, 'pointermove', event => {
  if (reducedMotion || userPaused || event.pointerType === 'touch') return;
  hint.classList.add('is-dismissed');
  locatePointer(event);
  const hit = toWorld(pointer.x * width, pointer.y * height);
  pointer.target = hit ? 1 : 0;
  if (hit && Math.hypot(hit.x - pointer.lastTrailX, hit.z - pointer.lastTrailZ) > CONFIG.trailDistance && elapsed - pointer.lastTrailTime >= CONFIG.trailInterval) {
    spawn(hit, CONFIG.trailAmplitude, 'trail');
    pointer.lastTrailX = hit.x; pointer.lastTrailZ = hit.z; pointer.lastTrailTime = elapsed;
  }
}, { passive: true });
listen(hero, 'pointerleave', () => { pointer.target = 0; pointer.hasPosition = false; pointer.down = null; });
listen(hero, 'pointerdown', event => {
  if (event.button !== 0 || isControl(event.target) || reducedMotion || userPaused) return;
  pointer.down = { id: event.pointerId, x: event.clientX, y: event.clientY };
}, { passive: true });
listen(hero, 'pointercancel', () => { pointer.down = null; pointer.target = 0; });
listen(hero, 'pointerup', event => {
  const down = pointer.down; pointer.down = null;
  if (!down || down.id !== event.pointerId || isControl(event.target) || reducedMotion || userPaused) return;
  // A scrolling finger is not a tap. Never preventDefault or capture the pointer.
  if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 10) return;
  locatePointer(event);
  const hit = toWorld(pointer.x * width, pointer.y * height);
  if (!hit) return;
  spawn(hit, CONFIG.clickAmplitude, 'click');
  leo.happyUntil = elapsed + .7; leo.presentUntil = elapsed + 1.3;
  hint.classList.add('is-dismissed');
  if (event.pointerType === 'touch') { pointer.target = 0; pointer.hasPosition = false; }
}, { passive: true });
listen(canvas, 'webglcontextlost', event => { event.preventDefault(); contextLost = true; hero.classList.add('is-fallback'); });
listen(canvas, 'webglcontextrestored', () => { contextLost = false; hero.classList.remove('is-fallback'); setTheme(theme); resize(); });
listen(document, 'visibilitychange', refreshLoop);
listen(window, 'pagehide', stopLoop);
listen(window, 'pageshow', refreshLoop);
listen(window, 'resize', resize, { passive: true });
listen(media, 'change', syncMotion);
listen(motionButton, 'click', togglePause);
document.querySelectorAll('[data-theme-choice]').forEach(button => listen(button, 'click', () => setTheme(button.dataset.themeChoice)));
// Cancel this event in an integration to open the site's existing local modal.
document.querySelectorAll('[data-hero-action]').forEach(link => listen(link, 'click', event => {
  const action = new CustomEvent('myct:hero-action', { bubbles: true, cancelable: true, detail: { action: link.dataset.heroAction } });
  if (!link.dispatchEvent(action)) event.preventDefault();
}));
const intersection = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; refreshLoop(); }, { threshold: 0 });
const observer = new ResizeObserver(() => {
  if (Math.abs(hero.clientWidth - width) > 1 || Math.abs(hero.clientHeight - height) > 1) resize();
});

setTheme('light');
syncMotion();
resize();
intersection.observe(hero); observer.observe(hero);

// Read-only diagnostics: bounded state, no telemetry, storage, network, or instance mutation.
const diagnostics = () => ({
  mode: renderer && !contextLost ? 'webgl' : 'fallback', reducedMotion, mediaReducedMotion: media.matches,
  theme, visible, userPaused, loopScheduled: Boolean(frameRequest), time: elapsed, frames: renderedFrames, firstFrameMs,
  instances: geometry?.instanceCount || 0, drawCalls: renderer && !contextLost ? renderer.info.render.calls : 0,
  pixelRatio: renderer?.getPixelRatio() || 1, pointerStrength: pointer.strength, pointerWorld: uniforms.uPointer.value.toArray(),
  lastRipple: lastRipple && { ...lastRipple, kind: lastKind },
  leo: { arm: leo.arm, look: leo.look, happy: elapsed < leo.happyUntil, presenting: elapsed < leo.presentUntil },
  meanFrameMs: frameIntervals.length ? frameIntervals.reduce((a, b) => a + b, 0) / frameIntervals.length : null,
});
function updateInspection() {
  if (inspection) inspection.textContent = JSON.stringify(diagnostics(), null, 2);
}
if (query.get('qa') === '1') {
  inspection = document.createElement('pre');
  inspection.id = 'dial-diagnostics';
  inspection.setAttribute('aria-label', 'Preview diagnostics');
  document.querySelector('main').append(inspection);
  updateInspection();
}
window.MyCTDialHero = Object.freeze({
  setTheme, diagnostics,
  destroy() { destroyed = true; stopLoop(); events.abort(); intersection.disconnect(); observer.disconnect(); geometry?.dispose(); material.dispose(); renderer?.dispose(); },
});
hero.dataset.ready = 'true';
