import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SoundEffects } from './audio.js';

const $ = (selector) => document.querySelector(selector);
const container = $('#experience');
const mount = $('#world');
const audio = new SoundEffects();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let paused = reducedMotion.matches;
let activeWorld = 0;
let intensity = .55;
let immersive = false;
let elapsed = 0;
let lastTime = 0;
let spin = 0;
let spinTarget = 0;
let tilt = 0;
let tiltTarget = 0;
let pulse = 0;
let worldChange = 0;
let toastTimer;
let renderer, composer, bloom, scene, camera, stars, environmentTarget;
let hasWebGL = false;
let isVisible = true;
const worlds = [];
const bursts = [];
const ripples = [];
const pointer = new THREE.Vector2();
const smoothedPointer = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const worldPosition = new THREE.Vector3();
const configs = [
  { name: 'Acid bloom', accent: '#c4fc61', glow: '#24381e', copy: 'A fresh little hit of happy.', sky: '#10140e' },
  { name: 'Liquid candy', accent: '#f6a3df', glow: '#44253e', copy: 'Life looks sweeter from here.', sky: '#1a1119' },
  { name: 'Cosmic drift', accent: '#b8b3ff', glow: '#272644', copy: 'You are a tiny, beautiful part of it.', sky: '#10111e' },
];

function toast(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 2400);
}

function material(color, metalness = .3, roughness = .22) {
  return new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: .9 });
}

function addObject(group, geometry, mat, position, rotation = [0, 0, 0], speed = 1) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.userData = { home: mesh.position.clone(), rotation: mesh.rotation.clone(), phase: Math.random() * Math.PI * 2, speed, wobble: .06 + Math.random() * .1, interactive: true };
  group.add(mesh);
  group.userData.objects.push(mesh);
  return mesh;
}

function addOrbit(group, radius, color, rotation, opacity = .35, width = .008) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, width, 6, 180), new THREE.MeshBasicMaterial({ color, transparent: true, opacity }));
  ring.rotation.set(...rotation);
  group.add(ring);
  return ring;
}

function createFlower(radius, color) {
  const flower = new THREE.Group();
  const petals = 7;
  const petalGeometry = new THREE.SphereGeometry(radius * .44, 32, 24);
  const mat = material(color, .12, .25);
  for (let i = 0; i < petals; i++) {
    const angle = i / petals * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeometry, mat);
    petal.position.set(Math.cos(angle) * radius * .66, Math.sin(angle) * radius * .66, 0);
    petal.scale.set(1, 1.1, .72);
    flower.add(petal);
  }
  const center = new THREE.Mesh(new THREE.SphereGeometry(radius * .34, 32, 24), material('#5b3d9c', .5, .18));
  center.position.z = radius * .25;
  flower.add(center);
  return flower;
}

function buildWorlds() {
  const acid = new THREE.Group(); acid.userData.objects = [];
  // The hero sculpture: an oversized, softly reflective knot in acid green.
  addObject(acid, new THREE.TorusKnotGeometry(1.27, .43, 210, 36, 2, 3), material('#b6f43c', .32, .24), [.1, .25, 0], [.35, -.4, -.45], .4);
  addObject(acid, new THREE.TorusGeometry(1.02, .29, 40, 100), material('#cd72f0', .5, .15), [-1.65, -1.65, .7], [1.05, .3, -.5], -.5);
  addObject(acid, new THREE.SphereGeometry(.73, 48, 36), material('#e74ec9', .42, .19), [2.1, 1.65, -.25], [0, 0, 0], .3);
  addObject(acid, new THREE.TorusGeometry(.85, .22, 32, 90), material('#ff9164', .2, .23), [-1.2, 2.15, -.7], [.7, .3, .9], .6);
  addObject(acid, new THREE.SphereGeometry(.76, 48, 32), material('#6769ea', .45, .2), [2.0, -1.65, .1], [0, 0, 0], .4);
  addObject(acid, new THREE.SphereGeometry(.2, 24, 16), material('#ffe49a', .1, .2), [-2.25, 1.2, 1.4]);
  addObject(acid, new THREE.SphereGeometry(.13, 24, 16), material('#c7f961'), [2.75, -.1, .6]);
  addObject(acid, new THREE.OctahedronGeometry(.24, 0), material('#c0ed68', .8, .1), [-.6, -2.65, 1.2], [.4, .6, .4]);
  addOrbit(acid, 2.95, '#a4c973', [1.2, .25, -.3], .22);
  addOrbit(acid, 3.2, '#747c4c', [.45, .9, .2], .15, .006);
  const flower = createFlower(.66, '#d9fd86');
  flower.position.set(2.7, 2.7, -.6); flower.rotation.z = .3;
  acid.add(flower); acid.userData.flower = flower;
  worlds.push(acid);

  const candy = new THREE.Group(); candy.userData.objects = [];
  const candyMaterial = material('#eaa0ec', .58, .16);
  candyMaterial.iridescence = .75; candyMaterial.iridescenceIOR = 1.6;
  addObject(candy, new THREE.TorusKnotGeometry(1.28, .48, 220, 40, 3, 2), candyMaterial, [0, .1, 0], [.65, -.2, .3], -.35);
  addObject(candy, new THREE.SphereGeometry(.88, 48, 32), material('#ffba77', .3, .15), [1.8, 1.8, -.5]);
  addObject(candy, new THREE.TorusGeometry(.95, .32, 40, 96), material('#7cbdbd', .48, .17), [-1.8, -.9, .7], [.9, .1, -.6]);
  addObject(candy, new THREE.SphereGeometry(.67, 48, 32), material('#aab4ff', .55, .13), [1.8, -1.9, .6]);
  const pearl = material('#ffe3e8', .55, .15); pearl.iridescence = 1;
  addObject(candy, new THREE.SphereGeometry(.45, 40, 28), pearl, [-1.9, 2, .2]);
  addObject(candy, new THREE.SphereGeometry(.22, 24, 20), material('#ef74ab'), [2.5, -.3, 1]);
  addObject(candy, new THREE.TorusGeometry(.38, .14, 24, 60), material('#ffcd8f'), [-.5, -2.55, 1.1], [.4, .3, -.5]);
  addOrbit(candy, 2.85, '#edb9db', [1.1, -.4, -.5], .3);
  addOrbit(candy, 3.15, '#d38bc9', [.6, 1.1, .4], .15);
  worlds.push(candy);

  const cosmic = new THREE.Group(); cosmic.userData.objects = [];
  const planetMaterial = material('#a094ee', .65, .22); planetMaterial.iridescence = .8;
  const planet = addObject(cosmic, new THREE.SphereGeometry(1.65, 64, 48), planetMaterial, [0, .15, 0], [0, 0, -.4], .1);
  planet.material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    cosmic.userData.shader = shader;
    shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position); float ripple = sin(position.y * 5.0 + uTime * 0.6) * cos(position.x * 3.0 + uTime * 0.25); transformed += normal * ripple * 0.07;`);
  };
  const saturnRing = new THREE.Mesh(new THREE.TorusGeometry(2.3, .065, 12, 180), material('#dbc4ff', .65, .16));
  saturnRing.rotation.set(1.19, .3, -.3); cosmic.add(saturnRing);
  for (let i = 0; i < 7; i++) addOrbit(cosmic, 2.01 + i * .105, i % 2 ? '#9891d3' : '#d3c4ff', [1.19, .3, -.3], .2 + (i % 3) * .08, .01);
  addObject(cosmic, new THREE.IcosahedronGeometry(.6, 0), material('#8dbbd5', .78, .14), [-1.9, -1.65, .8], [.3, .6, .2]);
  addObject(cosmic, new THREE.SphereGeometry(.54, 32, 24), material('#f1ad82', .35, .24), [2.1, 1.9, 0]);
  addObject(cosmic, new THREE.TorusKnotGeometry(.45, .16, 100, 20), material('#c0f77c', .7, .15), [-1.9, 2, -.1], [.2, .3, .4]);
  addObject(cosmic, new THREE.OctahedronGeometry(.3, 0), material('#f7daaf', .8, .1), [2.2, -1.7, .5], [.4, .2, .2]);
  addOrbit(cosmic, 3.1, '#9c9de1', [.7, -.7, .1], .2);
  worlds.push(cosmic);
  for (const [index, group] of worlds.entries()) {
    group.visible = index === 0;
    scene.add(group);
  }
}

function buildParticles() {
  const count = window.innerWidth < 600 ? 170 : 340;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - .4) * 24;
    positions[i * 3 + 1] = (Math.random() - .5) * 15;
    positions[i * 3 + 2] = -3 - Math.random() * 8;
    color.setHSL(.22 + Math.random() * .1, .25, .3 + Math.random() * .3);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  stars = new THREE.Points(geometry, new THREE.PointsMaterial({ size: .027, vertexColors: true, transparent: true, opacity: .55, depthWrite: false }));
  scene.add(stars);
  // Crisp little four-point stars give depth without filling the page with noise.
  for (let i = 0; i < 10; i++) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? '#afba92' : '#e3d4fa', transparent: true, opacity: .3 });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(.012, .14), mat);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(.14, .012), mat);
    group.add(a, b);
    group.position.set(Math.random() * 10 - 1.5, Math.random() * 8 - 3, -2 - Math.random() * 2);
    scene.add(group);
  }
}

function init() {
  try {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, .1, 100);
    camera.position.set(0, 0, 19);
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
    renderer.setClearColor(0x101110, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .98;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    mount.appendChild(renderer.domElement);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = new RoomEnvironment();
    environmentTarget = pmrem.fromScene(environment, .04);
    scene.environment = environmentTarget.texture;
    environment.dispose(); pmrem.dispose();
    scene.add(new THREE.AmbientLight('#d3ddc4', .7));
    const key = new THREE.DirectionalLight('#fff8e0', 2.8);
    key.position.set(-3, 6, 7); scene.add(key);
    const pink = new THREE.PointLight('#ff93f2', 35, 22, 2);
    pink.position.set(6, 2, 4); scene.add(pink);
    const blue = new THREE.PointLight('#c0d5ff', 28, 20, 2);
    blue.position.set(-1, -3, 4); scene.add(blue);
    buildWorlds(); buildParticles();
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .22, .5, 1.3);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    resize();
    hasWebGL = true;
    renderer.setAnimationLoop(animate);
    renderer.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault(); renderer.setAnimationLoop(null); hasWebGL = false;
      $('#fallback').hidden = false;
      $('#fallback p').textContent = 'The 3D canvas took a break. Reload to bring it back.';
      toast('The 3D canvas paused. Reload to reconnect.');
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());
  } catch (error) {
    console.error('The 3D experience could not start:', error);
    $('#fallback').hidden = false;
    $('#enter-button').disabled = true;
    $('#enter-button').querySelector('span').textContent = 'WEBGL UNAVAILABLE';
  } finally {
    setTimeout(() => container.classList.add('loaded'), 400);
  }
}

function resize() {
  if (!renderer) return;
  const width = container.clientWidth, height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer?.setSize(width, height);
  positionWorlds(true);
}

function positionWorlds(immediate = false) {
  const width = container.clientWidth, height = container.clientHeight;
  const visibleHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
  const visibleWidth = visibleHeight * width / height;
  const mobile = width <= 540;
  const tablet = width <= 800;
  const targetX = immersive ? 0 : mobile ? visibleWidth * .13 : tablet ? visibleWidth * .21 : visibleWidth * .235;
  const targetY = immersive ? .3 : mobile ? -1.0 : tablet ? -.25 : .85;
  const scale = immersive ? (mobile ? .68 : tablet ? .9 : 1.12) : mobile ? .52 : tablet ? .7 : width < 1150 ? .91 : 1.08;
  for (let i = 0; i < worlds.length; i++) {
    const group = worlds[i];
    const blend = immediate || paused ? 1 : .045;
    group.position.x = THREE.MathUtils.lerp(group.position.x, targetX, blend);
    group.position.y = THREE.MathUtils.lerp(group.position.y, targetY, blend);
    const reveal = i === activeWorld ? Math.min(1, worldChange) : 0;
    const targetScale = scale * (1 + pulse * .075) * (.8 + .2 * reveal);
    group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), immediate ? 1 : .12);
  }
}

function animate(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, .05);
  lastTime = time;
  if (!isVisible || document.hidden) return;
  if (!paused) elapsed += dt * (.25 + intensity * 1.05);
  worldChange = Math.min(1, worldChange + dt * 2.5);
  pulse *= Math.exp(-dt * 3);
  smoothedPointer.lerp(pointer, .025);
  spin = THREE.MathUtils.lerp(spin, spinTarget, .08);
  tilt = THREE.MathUtils.lerp(tilt, tiltTarget, .08);
  positionWorlds();
  for (let index = 0; index < worlds.length; index++) {
    const group = worlds[index];
    if (!group.visible) continue;
    group.rotation.y = spin + (paused ? 0 : Math.sin(elapsed * .12) * .09 + smoothedPointer.x * .08);
    group.rotation.x = tilt + (paused ? 0 : smoothedPointer.y * -.04);
    for (const mesh of group.userData.objects) {
      const data = mesh.userData;
      const phase = elapsed * data.speed;
      mesh.position.y = data.home.y + (paused ? 0 : Math.sin(phase + data.phase) * data.wobble);
      mesh.rotation.x = data.rotation.x + elapsed * data.speed * .1;
      mesh.rotation.y = data.rotation.y + elapsed * data.speed * .13;
      mesh.rotation.z = data.rotation.z + Math.sin(elapsed * .2 + data.phase) * .075;
    }
    if (group.userData.flower) group.userData.flower.rotation.z = elapsed * .1;
    if (group.userData.shader) group.userData.shader.uniforms.uTime.value = elapsed;
  }
  if (!paused) stars.rotation.y = elapsed * .007;
  for (let i = bursts.length - 1; i >= 0; i--) {
    const burst = bursts[i];
    burst.life -= dt;
    const data = burst.mesh.geometry.attributes.position;
    for (let n = 0; n < data.count; n++) {
      data.array[n * 3] += burst.velocity[n * 3] * dt;
      data.array[n * 3 + 1] += burst.velocity[n * 3 + 1] * dt;
      data.array[n * 3 + 2] += burst.velocity[n * 3 + 2] * dt;
      burst.velocity[n * 3 + 1] -= dt * .32;
    }
    data.needsUpdate = true;
    burst.mesh.material.opacity = Math.max(0, burst.life / 1.8);
    if (burst.life <= 0) { scene.remove(burst.mesh); burst.mesh.geometry.dispose(); burst.mesh.material.dispose(); bursts.splice(i, 1); }
  }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const ripple = ripples[i];
    ripple.life -= dt;
    const size = 1 + (1 - ripple.life / 1.2) * 6;
    ripple.mesh.scale.setScalar(size);
    ripple.mesh.material.opacity = Math.max(0, ripple.life / 1.2) * .45;
    if (ripple.life <= 0) { scene.remove(ripple.mesh); ripple.mesh.geometry.dispose(); ripple.mesh.material.dispose(); ripples.splice(i, 1); }
  }
  bloom.strength = .17 + intensity * .1 + pulse * .08;
  composer.render();
}

function burstAt(position = worlds[activeWorld]?.position) {
  if (!hasWebGL || !position) return;
  audio.puff(true);
  if (paused) { toast('A little spark of joy.'); return; }
  pulse = 1;
  if (bursts.length > 4) return;
  const count = window.innerWidth < 600 ? 60 : 130;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [configs[activeWorld].accent, '#f49fdf', '#a19aff', '#ffb55f'];
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    positions.set([position.x, position.y, position.z + 2], i * 3);
    const direction = new THREE.Vector3(Math.random() - .5, Math.random() - .4, Math.random() - .5).normalize();
    direction.multiplyScalar(1.1 + Math.random() * 2.6);
    velocities.set(direction.toArray(), i * 3);
    color.set(palette[i % palette.length]); colors.set([color.r, color.g, color.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Points(geometry, new THREE.PointsMaterial({ size: .035, vertexColors: true, transparent: true, depthWrite: false }));
  scene.add(mesh); bursts.push({ mesh, velocity: velocities, life: 1.8 });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(.45, .455, 100), new THREE.MeshBasicMaterial({ color: configs[activeWorld].accent, transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false }));
  ripple.position.copy(position); ripple.position.z += 2;
  scene.add(ripple); ripples.push({ mesh: ripple, life: 1.2 });
}

function setWorld(index, announce = true) {
  activeWorld = index;
  worldChange = 0;
  spinTarget = 0; tiltTarget = 0;
  const config = configs[index];
  document.documentElement.style.setProperty('--accent', config.accent);
  $('.ambient-light').style.background = `radial-gradient(ellipse at ${immersive ? '50%' : '77%'} 38%, ${config.glow}99, transparent 53%)`;
  $('#scene-caption-number').textContent = `WORLD 00${index + 1}`;
  $('#scene-caption-title').textContent = config.name.toUpperCase();
  $('#immersive-title').textContent = `${config.name}.`;
  document.querySelectorAll('.world-tab').forEach((button, i) => {
    button.classList.toggle('selected', i === index);
    button.setAttribute('aria-selected', String(i === index));
    button.tabIndex = i === index ? 0 : -1;
    button.style.borderColor = i === index ? config.accent + '99' : '';
    button.style.background = i === index ? config.accent + '0d' : '';
  });
  worlds.forEach((group, i) => { group.visible = i === index; });
  audio.setWorld(index);
  updateIntensity();
  if (announce) toast(config.copy);
}

function updateIntensity() {
  intensity = Number($('#intensity').value) / 100;
  audio.intensity = intensity;
  $('#intensity-value').textContent = intensity < .3 ? 'EASY DOES IT' : intensity < .75 ? 'A LITTLE EXTRA' : 'FULL DOPAMINE';
  $('#intensity').style.background = `linear-gradient(to right, ${configs[activeWorld].accent} ${intensity * 100}%, #3a4231 ${intensity * 100}%)`;
}

function setImmersive(value) {
  if (value && !hasWebGL) return;
  immersive = value;
  container.classList.toggle('immersed', value);
  $('#back-button').hidden = !value;
  $('.hero-copy').inert = value;
  $('.immersive-heading').setAttribute('aria-hidden', String(!value));
  spinTarget = 0; tiltTarget = 0;
  if (value) { mount.focus({ preventScroll: true }); toast('No rush. You’re on your own time now.'); }
  else $('#enter-button').focus({ preventScroll: true });
  audio.puff();
}

async function toggleSound() {
  const button = $('#sound-button');
  button.disabled = true;
  try {
    const enabled = await audio.toggle();
    button.setAttribute('aria-pressed', String(enabled));
    button.setAttribute('aria-label', enabled ? 'Turn sound off' : 'Turn sound on');
    $('#sound-label').textContent = enabled ? 'SOUND ON' : 'SOUND OFF';
    toast(enabled ? 'A little better with headphones.' : 'A quiet kind of happy.');
  } catch { toast('Sound isn’t available in this browser.'); }
  finally { button.disabled = false; }
}

function setPaused(value) {
  paused = value;
  container.classList.toggle('motion-paused', value);
  $('#motion-button').setAttribute('aria-pressed', String(value));
  $('#motion-label').textContent = value ? 'RESUME MOTION' : 'PAUSE MOTION';
  $('.motion-indicator').textContent = value ? '▷' : 'Ⅱ';
  if (value) {
    for (const burst of bursts) { scene?.remove(burst.mesh); burst.mesh.geometry.dispose(); burst.mesh.material.dispose(); }
    for (const ripple of ripples) { scene?.remove(ripple.mesh); ripple.mesh.geometry.dispose(); ripple.mesh.material.dispose(); }
    bursts.length = 0; ripples.length = 0; pulse = 0;
  }
}

document.querySelectorAll('.world-tab').forEach((button) => {
  button.addEventListener('click', () => setWorld(Number(button.dataset.world)));
  button.addEventListener('keydown', (event) => {
    let next;
    if (event.key === 'ArrowRight') next = (activeWorld + 1) % 3;
    if (event.key === 'ArrowLeft') next = (activeWorld + 2) % 3;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = 2;
    if (next !== undefined) { event.preventDefault(); setWorld(next); $(`#tab-${next}`).focus(); }
  });
});
$('#intensity').addEventListener('input', updateIntensity);
$('#sound-button').addEventListener('click', toggleSound);
$('#enter-button').addEventListener('click', () => setImmersive(true));
$('#back-button').addEventListener('click', () => setImmersive(false));
$('#shuffle-button').addEventListener('click', () => {
  setWorld((activeWorld + 1 + Math.floor(Math.random() * 2)) % 3, false);
  $('#intensity').value = 40 + Math.floor(Math.random() * 60); updateIntensity();
  spinTarget = Math.random() * 2 - 1;
  burstAt(); toast(`A little ${configs[activeWorld].name.toLowerCase()} looks good on you.`);
});
$('#motion-button').addEventListener('click', () => { setPaused(!paused); toast(paused ? 'Take it all in. At your own pace.' : 'Back in the flow.'); });
reducedMotion.addEventListener('change', (event) => setPaused(event.matches));
$('#about-button').addEventListener('click', () => $('#about-dialog').showModal());
$('#close-about').addEventListener('click', () => $('#about-dialog').close());
$('#about-play').addEventListener('click', () => { $('#about-dialog').close(); setImmersive(true); });
$('#about-dialog').addEventListener('click', (event) => {
  const rect = $('#about-dialog').getBoundingClientRect();
  if (event.target === $('#about-dialog') && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) $('#about-dialog').close();
});
for (const element of [$('.wordmark'), $('#playground-link')]) element.addEventListener('click', (event) => { event.preventDefault(); setImmersive(false); });
document.addEventListener('keydown', (event) => {
  if ($('#about-dialog').open || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
  if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
  if (['1', '2', '3'].includes(event.key)) setWorld(Number(event.key) - 1);
  if (event.key.toLowerCase() === 'm') toggleSound();
  if (event.key === 'Escape' && immersive) setImmersive(false);
  if (event.code === 'Space' && !event.target.closest('button,a,input')) { event.preventDefault(); burstAt(); }
});

let dragging = false, moved = false, startX = 0, startY = 0, lastX = 0, lastY = 0;
container.addEventListener('pointermove', (event) => {
  const rect = container.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  if (dragging) {
    if (Math.abs(event.clientX - startX) + Math.abs(event.clientY - startY) > 5) moved = true;
    spinTarget += (event.clientX - lastX) * .006;
    tiltTarget = THREE.MathUtils.clamp(tiltTarget + (event.clientY - lastY) * .004, -.75, .75);
    lastX = event.clientX; lastY = event.clientY;
  }
});
container.addEventListener('pointerdown', (event) => {
  if (event.target.closest('a,button,input,dialog,.control-deck,.header,.hero-copy,.footer') || !hasWebGL || event.button !== 0) return;
  dragging = true; moved = false; startX = lastX = event.clientX; startY = lastY = event.clientY;
  container.setPointerCapture(event.pointerId);
  container.style.cursor = 'grabbing';
});
container.addEventListener('pointerup', (event) => {
  if (!dragging) return;
  dragging = false; container.style.cursor = '';
  if (container.hasPointerCapture(event.pointerId)) container.releasePointerCapture(event.pointerId);
  if (!moved) {
    const rect = container.getBoundingClientRect();
    const point = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(point, camera);
    const hits = raycaster.intersectObjects(worlds[activeWorld].children, true);
    if (hits.length) burstAt(hits[0].point);
    else { raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), worldPosition); burstAt(worldPosition); }
  }
});
container.addEventListener('pointercancel', () => { dragging = false; container.style.cursor = ''; });
container.addEventListener('lostpointercapture', () => { dragging = false; container.style.cursor = ''; });
window.addEventListener('resize', resize);
new ResizeObserver(resize).observe(container);
new IntersectionObserver(([entry]) => { isVisible = entry.isIntersecting; }, { threshold: .01 }).observe(container);
document.addEventListener('visibilitychange', () => { if (document.hidden) audio.suspend(); else audio.resume(); });
window.addEventListener('pagehide', () => audio.suspend());
window.addEventListener('pageshow', () => audio.resume());
setPaused(paused);
init();
setWorld(0, false);
