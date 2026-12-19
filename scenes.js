'use strict';

// Rendering for every view, built on three.js (vendor/three.min.js, global THREE).
// Loaded before game.js; the helpers and field size below are shared with it.

const TAU = Math.PI * 2;
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = list => list[Math.floor(Math.random() * list.length)];

// The habitat is simulated on a W × H field in pixels; S converts field pixels to world units.
const W = 900;
const H = 570;
const S = 0.02;
// Creatures are drawn larger than their collision radius so they read well from the camera.
const VISUAL_SCALE = 1.3;

const toX = x => (x - W / 2) * S;
const toZ = y => (y - H / 2) * S;

/* ---------- Shared helpers ---------- */

// Small deterministic generator so a planet keeps the same continents while sliders move.
function seeded(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function blob(g, x, y, rx, ry, color) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fillStyle = color;
  g.fill();
}

const GLOW_TEXTURE = canvasTexture(128, 128, g => {
  const gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.3, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 128, 128);
});

const glowMaterials = new Map();
// shared: false gives the sprite its own material so its opacity can be animated alone.
function glowSprite(color, size, opacity, shared = true, additive = true) {
  const key = color + opacity + additive;
  const make = () => new THREE.SpriteMaterial({ map: GLOW_TEXTURE, color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  if (shared && !glowMaterials.has(key)) glowMaterials.set(key, make());
  const sprite = new THREE.Sprite(shared ? glowMaterials.get(key) : make());
  sprite.scale.setScalar(size);
  return sprite;
}

function textSprite(color, height) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
  sprite.renderOrder = 10;
  sprite.userData.color = color;
  sprite.userData.height = height;
  return sprite;
}

function setSpriteText(sprite, text) {
  if (sprite.userData.text === text) return;
  sprite.userData.text = text;
  if (sprite.material.map) sprite.material.map.dispose();
  const font = '700 48px "Segoe UI", system-ui, sans-serif';
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = font;
  const width = Math.ceil(measure.measureText(text).width) + 20;
  sprite.material.map = canvasTexture(width, 64, g => {
    g.font = font;
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,0.85)';
    g.shadowBlur = 8;
    g.fillStyle = sprite.userData.color;
    g.fillText(text, 10, 34);
  });
  sprite.material.needsUpdate = true;
  sprite.scale.set(sprite.userData.height * width / 64, sprite.userData.height, 1);
}

const GEOMETRY = {
  sphere: new THREE.SphereGeometry(1, 16, 12),
  smoothSphere: new THREE.SphereGeometry(1, 48, 32),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 10),
  taper: new THREE.CylinderGeometry(0.35, 1, 1, 9),
  cone: new THREE.ConeGeometry(1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
  rock: new THREE.DodecahedronGeometry(1, 0),
  disc: new THREE.CircleGeometry(1, 48),
  ring: new THREE.RingGeometry(0.94, 1, 64),
  torus: new THREE.TorusGeometry(1, 0.06, 8, 64),
  // A loose loop of DNA, as it floats in a cell with no nucleus.
  dnaLoop: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => {
    const angle = i / 14 * TAU;
    const reach = 0.38 + 0.14 * Math.sin(i * 2.7);
    return new THREE.Vector3(Math.cos(angle) * reach, 0.12 * Math.sin(i * 1.9), Math.sin(angle) * reach * 0.85);
  }), true), 70, 0.035, 5, true)
};

// Materials are shared by colour and options, so models can be created and dropped freely.
const materials = new Map();
function material(color, options = {}) {
  const key = color + JSON.stringify(options);
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, flatShading: true }, options)));
  return materials.get(key);
}

function part(shape, color, scale, position, options, rotation) {
  const mesh = new THREE.Mesh(GEOMETRY[shape], material(color, options));
  mesh.scale.set(scale[0], scale[1], scale[2]);
  if (position) mesh.position.set(position[0], position[1], position[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.castShadow = true;
  return mesh;
}

// A cell membrane: clear in the middle and solid at the rim, where the eye looks through the most
// membrane (a Fresnel rim). The surface ripples, and each cell ripples out of step with the others.
const MEMBRANE_TIME = { value: 0 };
const membraneMaterials = new Map();
function membraneMaterial(fill, rim) {
  const key = fill + rim;
  if (!membraneMaterials.has(key)) {
    membraneMaterials.set(key, new THREE.ShaderMaterial({
      uniforms: { time: MEMBRANE_TIME, fill: { value: new THREE.Color(fill) }, rim: { value: new THREE.Color(rim) } },
      vertexShader: `
        uniform float time;
        varying vec3 vNormal;
        varying vec3 vToCamera;
        void main() {
          float phase = modelMatrix[3].x * 3.1 + modelMatrix[3].z * 1.7;
          vec3 ripple = position * (1.0 + 0.035 * sin(position.x * 4.0 + time * 2.0 + phase) + 0.03 * sin(position.z * 5.0 - time * 1.6 + phase));
          vec4 viewPosition = modelViewMatrix * vec4(ripple, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vToCamera = normalize(-viewPosition.xyz);
          gl_Position = projectionMatrix * viewPosition;
        }`,
      fragmentShader: `
        uniform vec3 fill;
        uniform vec3 rim;
        varying vec3 vNormal;
        varying vec3 vToCamera;
        void main() {
          float edge = pow(1.0 - abs(dot(normalize(vNormal), vToCamera)), 2.0);
          gl_FragColor = vec4(mix(fill, rim, edge), 0.22 + 0.78 * edge);
        }`,
      transparent: true,
      depthWrite: false
    }));
  }
  return membraneMaterials.get(key);
}

function membrane(colors, scale, position) {
  const mesh = new THREE.Mesh(GEOMETRY.smoothSphere, membraneMaterial(colors.body, colors.light));
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = true;
  return mesh;
}

// A whip of beads trailing behind a cell (-X) that beats in a wave. Returns the animation.
function flagellum(g, start, color, r) {
  const beads = [];
  for (let i = 1; i <= 8; i++) {
    const bead = part('sphere', color, [r * 0.08, r * 0.08, r * 0.08], [-start - i * r * 0.2, r, 0]);
    beads.push(bead);
    g.add(bead);
  }
  return time => beads.forEach((bead, i) => { bead.position.z = Math.sin(i * 0.9 - time * 8) * r * 0.3; });
}

function makeRenderer(canvas, shadows) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(canvas.width, canvas.height, false);
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  return renderer;
}

function starField(count, radius) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const direction = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(radius * rand(0.8, 1));
    positions.set([direction.x, direction.y, direction.z], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#dbe9ff', size: 0.9, depthWrite: false }));
}

// Points whose positions are recomputed every frame (bubbles, ash, rain).
function particles(count, color, size, opacity) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false }));
  points.userData.seeds = Array.from({ length: count }, () => [Math.random(), Math.random(), Math.random()]);
  points.frustumCulled = false;
  return points;
}

function moveParticles(points, place) {
  const position = points.geometry.attributes.position;
  points.userData.seeds.forEach((seed, i) => {
    const [x, y, z] = place(seed, i);
    position.setXYZ(i, x, y, z);
  });
  position.needsUpdate = true;
}

/* ---------- Planets ---------- */

const PLANET_LOOKS = {
  hot: ['#e08a45', '#7a2e17'], cold: ['#f1f8fc', '#9cc3dc'], airless: ['#a3a39c', '#55554f'],
  dry: ['#d8b06c', '#8a6331'], short: ['#8a4a34', '#2e1711']
};

// Lines of the ice cracks on a starless world, shared by its colour and glow maps.
function crackLines(random) {
  return Array.from({ length: 14 }, () => {
    const points = [[random() * 512, 40 + random() * 176]];
    for (let i = 0; i < 6; i++) {
      const [x, y] = points[points.length - 1];
      points.push([x + (random() - 0.5) * 90, clamp(y + (random() - 0.5) * 50, 10, 246)]);
    }
    return points;
  });
}

function strokeLines(g, lines, color, width) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = 'round';
  for (const points of lines) {
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
}

function planetTextures(condition, rogue) {
  const random = seeded(11);
  if (rogue) {
    const cracks = crackLines(seeded(5));
    const map = canvasTexture(512, 256, (g, w, h) => {
      const ice = g.createLinearGradient(0, 0, 0, h);
      ice.addColorStop(0, '#e8f3fa');
      ice.addColorStop(0.5, '#b9d0de');
      ice.addColorStop(1, '#e8f3fa');
      g.fillStyle = ice;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 300; i++) blob(g, random() * w, random() * h, 2 + random() * 8, 1 + random() * 3, 'rgba(120,150,175,0.25)');
      strokeLines(g, cracks, '#8a5a40', 3);
    });
    const emissiveMap = canvasTexture(512, 256, (g, w, h) => {
      g.fillStyle = '#000000';
      g.fillRect(0, 0, w, h);
      g.shadowColor = '#ff8a3c';
      g.shadowBlur = 8;
      strokeLines(g, cracks, '#ff7a2a', 3);
    });
    return { map, emissiveMap };
  }
  const map = canvasTexture(512, 256, (g, w, h) => {
    if (condition.state === 'ok') {
      const sea = g.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, '#1b4f96');
      sea.addColorStop(0.5, '#3d8fdc');
      sea.addColorStop(1, '#1b4f96');
      g.fillStyle = sea;
      g.fillRect(0, 0, w, h);
      const continents = Math.round((100 - world.water) / 100 * 14);
      for (let i = 0; i < continents; i++) {
        const cx = random() * w;
        const cy = h * (0.2 + random() * 0.6);
        const green = ['#5fae5a', '#4f9a4a', '#8aa35a', '#a38a5a'];
        for (let k = 0; k < 14; k++) {
          const x = cx + (random() - 0.5) * 90;
          const y = cy + (random() - 0.5) * 50;
          const color = green[Math.floor(random() * green.length)];
          for (const shift of [-w, 0, w]) blob(g, x + shift, y, 10 + random() * 22, 6 + random() * 14, color);
        }
      }
      // Colder worlds have bigger polar ice caps.
      const cap = h * clamp((22 - condition.tempC) / 60, 0.03, 0.42);
      for (let x = 0; x < w; x += 8) {
        blob(g, x, 0, 10, cap + random() * 8, '#f4f9fc');
        blob(g, x, h, 10, cap + random() * 8, '#f4f9fc');
      }
    } else {
      const [light, dark] = PLANET_LOOKS[condition.state];
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        g.globalAlpha = 0.35;
        const x = random() * w;
        const y = random() * h;
        blob(g, x, y, 6 + random() * 30, 3 + random() * 12, dark);
      }
      g.globalAlpha = 1;
      if (condition.state === 'airless') {
        for (let i = 0; i < 40; i++) {
          const x = random() * w;
          const y = random() * h;
          const r = 3 + random() * 10;
          g.strokeStyle = dark;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(x, y, r, 0, TAU);
          g.stroke();
        }
      }
      if (condition.state === 'hot') strokeLines(g, crackLines(random), '#ffb347', 2);
    }
  });
  return { map, emissiveMap: condition.state === 'hot' ? map : null };
}

const CLOUD_TEXTURE = canvasTexture(512, 256, (g, w, h) => {
  const random = seeded(3);
  for (let i = 0; i < 90; i++) {
    const x = random() * w;
    const y = h * (0.1 + random() * 0.8);
    g.globalAlpha = 0.35 + random() * 0.4;
    for (const shift of [-w, 0, w]) blob(g, x + shift, y, 14 + random() * 40, 3 + random() * 7, '#ffffff');
  }
});

function makePlanet(radius) {
  const surfaceMaterial = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const surfaceMesh = new THREE.Mesh(GEOMETRY.smoothSphere, surfaceMaterial);
  const clouds = new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshStandardMaterial({ map: CLOUD_TEXTURE, transparent: true, depthWrite: false }));
  const air = new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  surfaceMesh.scale.setScalar(radius);
  clouds.scale.setScalar(radius * 1.015);
  air.scale.setScalar(radius * 1.13);
  const group = new THREE.Group();
  group.add(surfaceMesh, clouds, air);
  return { group, surface: surfaceMesh, clouds, air, key: null };
}

// Repaints the planet only when what it looks like has changed.
function dressPlanet(planet, condition) {
  const rogue = world.star === 'none' && condition.state === 'ok';
  const key = [condition.state, rogue, Math.round(world.water / 5), Math.round(condition.tempC / 5)].join();
  const surfaceMaterial = planet.surface.material;
  if (planet.key !== key) {
    if (surfaceMaterial.map) surfaceMaterial.map.dispose();
    if (surfaceMaterial.emissiveMap && surfaceMaterial.emissiveMap !== surfaceMaterial.map) surfaceMaterial.emissiveMap.dispose();
    const textures = planetTextures(condition, rogue);
    surfaceMaterial.map = textures.map;
    surfaceMaterial.emissiveMap = textures.emissiveMap;
    surfaceMaterial.emissive.set(textures.emissiveMap ? '#ffffff' : '#000000');
    surfaceMaterial.emissiveIntensity = rogue ? 1 : 0.35;
    surfaceMaterial.needsUpdate = true;
    planet.key = key;
  }
  planet.air.visible = world.air >= 10 && !rogue && condition.state !== 'short';
  planet.air.material.opacity = clamp(world.air / 400, 0.06, 0.45);
  planet.clouds.visible = condition.state === 'ok' && !rogue;
  planet.clouds.material.opacity = clamp(world.air / 150, 0.2, 0.9);
}

/* ---------- Solar system builder ---------- */

const spaceView = (() => {
  const canvas = document.getElementById('space');
  const renderer = makeRenderer(canvas, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050d16');
  const camera = new THREE.PerspectiveCamera(45, canvas.width / canvas.height, 0.1, 500);
  const view = {
    renderer, scene, camera,
    stars: starField(1500, 180),
    ambient: new THREE.AmbientLight('#ffffff', 0.08),
    light: new THREE.PointLight('#ffffff', 4, 0, 0),
    star: new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshBasicMaterial()),
    starGlow: glowSprite('#ffffff', 1, 1, false),
    zone: new THREE.Mesh(new THREE.RingGeometry(1, 2, 128), new THREE.MeshBasicMaterial({ color: '#9ae6b1', transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false })),
    zoneLabel: textSprite('#9ae6b1', 0.7),
    orbit: new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 128 }, (_, i) => new THREE.Vector3(Math.cos(i / 128 * TAU), 0, Math.sin(i / 128 * TAU)))), new THREE.LineBasicMaterial({ color: '#e9f4ed', transparent: true, opacity: 0.35 })),
    planet: makePlanet(0.45),
    nameLabel: textSprite('#e9f4ed', 0.8),
    shell: new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshBasicMaterial({ color: '#bfe0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })),
    flash: glowSprite('#ffffff', 1, 1, false),
    boomLabel: textSprite('#ffffff', 2),
    yaw: 0.6, pitch: 0.5, distance: 26, time: 0, orbitAngle: 0, zoneFor: null, drag: null
  };
  view.zone.rotation.x = -Math.PI / 2;
  setSpriteText(view.zoneLabel, 'HABITABLE ZONE');
  setSpriteText(view.boomLabel, 'SUPERNOVA!');
  scene.add(view.stars, view.ambient, view.light, view.star, view.starGlow, view.zone, view.zoneLabel, view.orbit, view.planet.group, view.nameLabel, view.shell, view.flash, view.boomLabel);

  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    view.drag = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', event => {
    if (!view.drag) return;
    view.yaw -= (event.clientX - view.drag.x) * 0.006;
    view.pitch = clamp(view.pitch + (event.clientY - view.drag.y) * 0.006, 0.08, 1.45);
    view.drag = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointerup', () => { view.drag = null; });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    view.distance = clamp(view.distance * (1 + event.deltaY * 0.001), 8, 50);
  }, { passive: false });
  return view;
})();

// Distances are shown on a log scale so the whole slider range fits on screen.
function orbitRadius3d(distance) {
  const range = STARS[world.star].orbit;
  return 3 + 9 * clamp(Math.log(distance / range[0]) / Math.log(range[1] / range[0]), 0, 1);
}

function renderSpace(dt) {
  const view = spaceView;
  const info = STARS[world.star];
  const rogue = world.star === 'none';
  const condition = surface();
  view.time += dt;
  if (!view.drag) view.yaw += dt * 0.05;
  view.stars.rotation.y += dt * (rogue ? 0.012 : 0.002);
  dressPlanet(view.planet, condition);
  for (const object of [view.star, view.starGlow, view.zone, view.zoneLabel, view.orbit, view.light]) object.visible = !rogue;
  view.shell.visible = view.flash.visible = view.boomLabel.visible = false;
  view.ambient.color.set(rogue ? '#9fb7ff' : '#ffffff');
  view.ambient.intensity = rogue ? 2.2 : 0.08;

  const planetGroup = view.planet.group;
  let planetScale = 1;
  if (rogue) {
    planetScale = 2.6;
    planetGroup.position.set(0, 0, 0);
    view.planet.surface.material.emissiveIntensity = 0.8 + 0.3 * Math.sin(view.time * 2);
  } else {
    const zoneUnit = Math.sqrt(info.luminosity);
    if (view.zoneFor !== world.star) {
      const inner = orbitRadius3d(HZ_INNER * zoneUnit);
      const outer = orbitRadius3d(HZ_OUTER * zoneUnit);
      view.zone.geometry.dispose();
      view.zone.geometry = new THREE.RingGeometry(inner, outer, 128);
      view.zoneLabel.position.set(0, 0.2, (inner + outer) / 2);
      view.zoneFor = world.star;
    }
    const radius = orbitRadius3d(world.orbit);
    view.orbit.scale.setScalar(radius);
    // Kepler's third law: a wider orbit takes longer to go around.
    view.orbitAngle += dt * 0.9 / Math.pow(radius / 3, 1.5);
    planetGroup.position.set(Math.cos(view.orbitAngle) * radius, 0, Math.sin(view.orbitAngle) * radius);
    view.star.material.color.set(info.core);
    view.starGlow.material.color.set(info.color);
    view.light.color.set(info.core);
    view.light.intensity = 4;

    // A blue giant loops through its death: shine, swell, then explode.
    const cycle = world.star === 'blue' ? view.time % 9 : 0;
    const exploding = cycle > 6;
    const swell = cycle > 5 && !exploding ? 1 + (cycle - 5) * 0.5 : 1;
    const pulse = 1 + 0.04 * Math.sin(view.time * 2);
    view.star.scale.setScalar(info.size * swell);
    view.starGlow.scale.setScalar(info.size * 7 * swell * pulse);
    if (exploding) {
      const progress = (cycle - 6) / 3;
      view.star.visible = view.starGlow.visible = false;
      view.shell.visible = view.flash.visible = view.boomLabel.visible = true;
      view.shell.scale.setScalar(1 + progress * 30);
      view.shell.material.opacity = (1 - progress) * 0.5;
      view.flash.scale.setScalar(4 + progress * 70);
      view.flash.material.opacity = Math.max(0, 0.9 - progress * 2.5);
      view.boomLabel.position.set(0, 4, 0);
      view.boomLabel.material.opacity = 1 - progress;
      view.light.intensity = 4 + 20 * (1 - progress);
    }
  }
  planetGroup.scale.setScalar(planetScale);
  view.planet.surface.rotation.y += dt * 0.3;
  view.planet.clouds.rotation.y += dt * 0.38;
  setSpriteText(view.nameLabel, world.name);
  view.nameLabel.position.copy(planetGroup.position).y += 0.45 * planetScale + 0.6;

  const distance = view.distance * (rogue ? 0.4 : 1);
  view.camera.position.set(Math.sin(view.yaw) * Math.cos(view.pitch) * distance, Math.sin(view.pitch) * distance, Math.cos(view.yaw) * Math.cos(view.pitch) * distance);
  view.camera.lookAt(0, 0, 0);
  view.renderer.render(view.scene, view.camera);
}

/* ---------- Creatures ---------- */

const PREDATOR_COLORS = { body: '#f08b7c', dark: '#a8473f', light: '#ffd2ca' };
const PREY_COLORS = { body: '#ffa552', dark: '#b0601f', light: '#ffe2c4' };

function addEye(parent, x, y, z, size) {
  parent.add(part('sphere', '#ffffff', [size, size, size], [x, y, z], { flatShading: false, roughness: 0.3 }));
  parent.add(part('sphere', '#10222a', [size * 0.55, size * 0.55, size * 0.55], [x + size * 0.6, y, z], { flatShading: false, roughness: 0.2 }));
}

function addEyes(parent, x, y, spread, size) {
  for (const side of [-1, 1]) addEye(parent, x, y, side * spread, size);
}

// A limb hanging from a pivot. splay tips it sideways; it swings about axis 'y' (sprawling legs) or 'z' (upright legs).
function addLimb(parent, limbs, at, length, width, color, splay, phase, axis) {
  const swing = new THREE.Group();
  swing.position.set(at[0], at[1], at[2]);
  const tilt = new THREE.Group();
  tilt.rotation.x = splay;
  swing.add(tilt);
  tilt.add(part('cylinder', color, [width, length, width], [0, -length / 2, 0]));
  parent.add(swing);
  limbs.push({ pivot: swing, phase, axis });
}

function addTail(parent, at, color, scale, offset) {
  const pivot = new THREE.Group();
  pivot.position.set(at[0], at[1], at[2]);
  pivot.add(part('cone', color, scale, [-offset, 0, 0], {}, [0, 0, Math.PI / 2]));
  parent.add(pivot);
  return pivot;
}

// Each maker builds a model facing +X with its feet at y = 0. It may return an extra animation step.
const CREATURE_MODELS = {
  cell(g, r, c) {
    g.add(membrane(c, [r, r * 0.8, r], [0, r, 0]));
    g.add(part('dnaLoop', c.dark, [r, r, r], [0, r, 0]));
    for (let i = 0; i < 6; i++) g.add(part('sphere', c.light, [r * 0.07, r * 0.07, r * 0.07], [Math.cos(i * 1.9) * r * 0.62, r * (1 + Math.sin(i * 2.3) * 0.2), Math.sin(i * 1.9) * r * 0.5]));
    return flagellum(g, r, c.light, r);
  },
  complex(g, r, c) {
    g.add(membrane(c, [r * 1.25, r * 0.7, r], [0, r, 0]));
    g.add(part('sphere', c.dark, [r * 0.38, r * 0.34, r * 0.38], [r * 0.3, r, 0], { roughness: 0.4 }));
    g.add(part('sphere', c.light, [r * 0.13, r * 0.12, r * 0.13], [r * 0.36, r * 1.1, r * 0.08]));
    for (const [x, z, turn] of [[-0.55, 0.4, 0.5], [-0.5, -0.4, -0.6], [0.25, 0.6, 0.2], [-0.1, -0.62, 1.2]]) {
      g.add(part('sphere', '#f4a261', [r * 0.24, r * 0.11, r * 0.11], [x * r, r, z * r], null, [0, turn, 0]));
    }
    return flagellum(g, r * 1.2, c.light, r);
  },
  amoeba(g, r, c) {
    g.add(membrane(c, [r, r * 0.45, r], [0, r * 0.5, 0]));
    g.add(part('sphere', c.dark, [r * 0.3, r * 0.25, r * 0.3], [r * 0.15, r * 0.6, 0]));
    for (let i = 0; i < 5; i++) g.add(part('sphere', c.light, [r * 0.1, r * 0.08, r * 0.1], [Math.cos(i * 2.4) * r * 0.5, r * 0.55, Math.sin(i * 2.4) * r * 0.5]));
    const feet = [];
    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * TAU;
      const foot = membrane(c, [r * 0.4, r * 0.3, r * 0.4], [Math.cos(angle) * r * 0.85, r * 0.4, Math.sin(angle) * r * 0.85]);
      feet.push(foot);
      g.add(foot);
    }
    return time => feet.forEach((foot, i) => {
      const size = r * (0.35 + 0.15 * Math.sin(time * 1.5 + i * 1.7));
      foot.scale.set(size, size * 0.75, size);
    });
  },
  arthropod(g, r, c, limbs) {
    const y = r * 0.55;
    g.add(part('sphere', c.body, [r * 1.4, r * 0.45, r * 0.8], [0, y, 0]));
    for (let i = -2; i <= 1; i++) {
      const x = i * r * 0.42;
      const across = Math.sqrt(1 - Math.pow(x / (r * 1.4), 2));
      g.add(part('box', c.dark, [r * 0.08, r * 0.08, r * 1.5 * across], [x, y + r * 0.43 * across, 0]));
    }
    for (let i = -2; i <= 2; i++) {
      for (const side of [-1, 1]) addLimb(g, limbs, [i * r * 0.45, y, side * r * 0.55], r * 0.75, r * 0.06, c.dark, -side * 1.0, i + (side > 0 ? 0 : Math.PI), 'y');
    }
    for (const side of [-1, 1]) g.add(part('cylinder', c.dark, [r * 0.04, r * 0.9, r * 0.04], [r * 1.7, y + r * 0.2, side * r * 0.3], {}, [side * 0.5, 0, -1.25]));
    addEyes(g, r * 0.95, y + r * 0.3, r * 0.35, r * 0.14);
  },
  anomalocaris(g, r, c) {
    const y = r * 0.6;
    g.add(part('sphere', c.body, [r * 1.5, r * 0.3, r * 0.5], [0, y, 0]));
    const flaps = [];
    for (let i = 0; i < 7; i++) {
      for (const side of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(r * 0.9 - i * r * 0.35, y, side * r * 0.4);
        pivot.add(part('sphere', c.dark, [r * 0.18, r * 0.04, r * 0.38], [0, 0, side * r * 0.3]));
        g.add(pivot);
        flaps.push({ pivot, i, side });
      }
    }
    for (let k = -1; k <= 1; k++) g.add(part('sphere', c.dark, [r * 0.45, r * 0.04, r * 0.18], [-r * 1.75, y, k * r * 0.3], {}, [0, k * 0.5, 0]));
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(r * 1.4, y, side * r * 0.18);
      for (let i = 0; i < 5; i++) arm.add(part('sphere', c.dark, [r * 0.11, r * 0.11, r * 0.11], [i * r * 0.17, -i * i * r * 0.035, 0]));
      g.add(arm);
      arms.push(arm);
      g.add(part('cylinder', c.dark, [r * 0.04, r * 0.3, r * 0.04], [r * 1.1, y + r * 0.2, side * r * 0.45]));
      addEye(g, r * 1.1, y + r * 0.38, side * r * 0.45, r * 0.13);
    }
    return time => {
      for (const flap of flaps) flap.pivot.rotation.x = flap.side * Math.sin(time * 6 - flap.i * 0.7) * 0.5;
      for (const arm of arms) arm.rotation.z = -0.3 + Math.sin(time * 3) * 0.25;
    };
  },
  fish(g, r, c) {
    const y = r * 0.9;
    g.add(part('sphere', c.body, [r * 1.5, r * 0.7, r * 0.48], [0, y, 0]));
    if (c.armour) g.add(part('sphere', c.dark, [r * 0.8, r * 0.74, r * 0.52], [r * 0.75, y, 0]));
    const tail = new THREE.Group();
    tail.position.set(-r * 1.3, y, 0);
    tail.add(part('cone', c.dark, [r * 0.6, r * 0.9, r * 0.08], [-r * 0.4, 0, 0], {}, [0, 0, -Math.PI / 2]));
    g.add(tail);
    g.add(part('cone', c.dark, [r * 0.35, r * 0.5, r * 0.05], [-r * 0.1, y + r * 0.8, 0]));
    const fins = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(r * 0.3, y - r * 0.25, side * r * 0.4);
      pivot.add(part('sphere', c.dark, [r * 0.35, r * 0.04, r * 0.18], [0, 0, side * r * 0.15]));
      g.add(pivot);
      fins.push({ pivot, side });
    }
    addEyes(g, r * 1.1, y + r * 0.2, r * 0.32, r * 0.14);
    return (time, walk) => {
      tail.rotation.y = Math.sin(time * (walk ? 10 : 4)) * 0.45;
      for (const fin of fins) fin.pivot.rotation.x = fin.side * Math.sin(time * 5) * 0.4;
    };
  },
  tetrapod(g, r, c, limbs) {
    const y = r * 0.55;
    g.add(part('sphere', c.body, [r * 1.4, r * 0.42, r * 0.6], [0, y, 0]));
    g.add(part('sphere', c.body, [r * 0.6, r * 0.35, r * 0.5], [r * 1.45, y + r * 0.05, 0]));
    const tail = addTail(g, [-r * 1.2, y, 0], c.body, [r * 0.3, r * 1.6, r * 0.22], r * 0.8);
    for (let i = -2; i <= 2; i++) g.add(part('sphere', c.dark, [r * 0.1, r * 0.06, r * 0.1], [i * r * 0.4, y + r * 0.38, 0]));
    for (const x of [r * 0.75, -r * 0.75]) {
      for (const side of [-1, 1]) addLimb(g, limbs, [x, y, side * r * 0.45], r * 0.65, r * 0.11, c.dark, -side * 0.9, (x > 0) === (side > 0) ? 0 : Math.PI, 'y');
    }
    addEyes(g, r * 1.7, y + r * 0.25, r * 0.28, r * 0.12);
    return (time, walk) => { tail.rotation.y = Math.sin(time * (walk ? 10 : 4)) * 0.35; };
  },
  mammal(g, r, c, limbs) {
    const y = r * 0.95;
    g.add(part('sphere', c.body, [r * 1.3, r * 0.62, r * 0.65], [0, y, 0]));
    g.add(part('sphere', c.body, [r * 0.55, r * 0.48, r * 0.48], [r * 1.3, y + r * 0.2, 0]));
    g.add(part('sphere', c.body, [r * 0.3, r * 0.22, r * 0.25], [r * 1.75, y + r * 0.1, 0]));
    g.add(part('sphere', '#f7b7b0', [r * 0.09, r * 0.08, r * 0.09], [r * 2.03, y + r * 0.12, 0]));
    for (const side of [-1, 1]) {
      g.add(part('sphere', c.dark, [r * 0.12, r * 0.2, r * 0.16], [r * 1.15, y + r * 0.65, side * r * 0.3]));
      if (c.fangs) g.add(part('cone', '#ffffff', [r * 0.06, r * 0.45, r * 0.06], [r * 1.85, y - r * 0.2, side * r * 0.1], {}, [Math.PI, 0, 0]));
    }
    const tail = new THREE.Group();
    tail.position.set(-r * 1.2, y + r * 0.1, 0);
    tail.add(part('cylinder', c.dark, [r * 0.07, r * 1.1, r * 0.07], [-r * 0.46, r * 0.3, 0], {}, [0, 0, 1.0]));
    g.add(tail);
    for (const x of [r * 0.7, -r * 0.7]) {
      for (const side of [-1, 1]) addLimb(g, limbs, [x, y - r * 0.3, side * r * 0.35], y - r * 0.3, r * 0.12, c.dark, 0, (x > 0) === (side > 0) ? 0 : Math.PI, 'z');
    }
    addEyes(g, r * 1.62, y + r * 0.33, r * 0.2, r * 0.09);
    return (time, walk) => { tail.rotation.y = Math.sin(time * (walk ? 10 : 4)) * 0.5; };
  },
  theropod(g, r, c, limbs) {
    const y = r * 1.5;
    g.add(part('sphere', c.body, [r * 1.2, r * 0.5, r * 0.5], [0, y, 0]));
    const tail = addTail(g, [-r * 1.0, y, 0], c.body, [r * 0.4, r * 2.2, r * 0.35], r * 1.1);
    g.add(part('sphere', c.body, [r * 0.75, r * 0.36, r * 0.34], [r * 1.5, y + r * 0.35, 0]));
    g.add(part('sphere', c.dark, [r * 0.6, r * 0.12, r * 0.28], [r * 1.65, y + r * 0.12, 0]));
    for (let i = -1; i <= 1; i++) g.add(part('box', c.dark, [r * 0.12, r * 0.1, r * 0.8], [i * r * 0.4, y + r * 0.45, 0]));
    for (const side of [-1, 1]) g.add(part('cylinder', c.dark, [r * 0.06, r * 0.35, r * 0.06], [r * 0.85, y - r * 0.15, side * r * 0.3], {}, [0, 0, -0.6]));
    for (const side of [-1, 1]) addLimb(g, limbs, [-r * 0.1, y - r * 0.2, side * r * 0.3], y - r * 0.2, r * 0.18, c.dark, 0, side > 0 ? 0 : Math.PI, 'z');
    addEyes(g, r * 1.75, y + r * 0.5, r * 0.2, r * 0.08);
    return (time, walk) => { tail.rotation.y = Math.sin(time * (walk ? 10 : 4)) * 0.3; };
  },
  hominin(g, r, c, limbs) {
    for (const side of [-1, 1]) addLimb(g, limbs, [0, r * 1.0, side * r * 0.17], r * 1.0, r * 0.12, c.dark, 0, side > 0 ? 0 : Math.PI, 'z');
    g.add(part('sphere', c.body, [r * 0.32, r * 0.55, r * 0.42], [0, r * 1.5, 0]));
    for (const side of [-1, 1]) addLimb(g, limbs, [0, r * 1.9, side * r * 0.48], r * 0.8, r * 0.09, c.light, 0, side > 0 ? Math.PI : 0, 'z');
    g.add(part('sphere', c.light, [r * 0.3, r * 0.33, r * 0.3], [r * 0.05, r * 2.35, 0]));
    g.add(part('sphere', c.dark, [r * 0.31, r * 0.25, r * 0.31], [-r * 0.04, r * 2.45, 0]));
    addEyes(g, r * 0.3, r * 2.38, r * 0.1, r * 0.05);
  }
};

function makeCreature(kind, size, colors) {
  const group = new THREE.Group();
  const limbs = [];
  const extra = CREATURE_MODELS[kind](group, size, colors, limbs);
  group.userData.animate = (time, walk) => {
    for (const limb of limbs) limb.pivot.rotation[limb.axis] = Math.sin(time * 11 + limb.phase) * 0.5 * walk;
    if (extra) extra(time, walk);
  };
  return group;
}

function makeFood(color) {
  const group = new THREE.Group();
  group.add(part('sphere', color, [0.09, 0.09, 0.09], null, { emissive: color, emissiveIntensity: 0.8 }));
  const halo = glowSprite(color, 0.6, 0.55);
  group.add(halo);
  group.userData.animate = (time, item) => {
    group.position.y = 0.22 + Math.sin(time * 3 + item.phase) * 0.05;
    halo.scale.setScalar(0.6 * (1 + 0.2 * Math.sin(time * 3 + item.phase)));
  };
  return group;
}

/* ---------- Habitat scenery ---------- */

// hemi: [sky colour, ground colour, intensity]. water: the scene is under the sea.
const HABITATS = {
  vents: { sky: '#03080f', ground: ['#1d1a18', '#2c2520'], hemi: ['#3a5575', '#1b1a19', 1.4], sun: 0.6, fog: ['#06101a', 14, 34], water: true },
  open: { sky: '#0d5a66', ground: ['#0b4a5a', '#0e5868'], hemi: ['#9be3e8', '#0b3a44', 1.1], sun: 1.6, fog: ['#0a4552', 16, 40], water: true, shafts: true },
  seabed: { sky: '#1668a0', ground: ['#c9b27c', '#b39a63'], hemi: ['#a6d8ff', '#3b5a6a', 1.1], sun: 2, fog: ['#145a8a', 18, 45], water: true, shafts: true },
  reef: { sky: '#1b7fb0', ground: ['#e0cc94', '#cbb47a'], hemi: ['#b6e2ff', '#3b6a7a', 1.1], sun: 2.2, fog: ['#1a6d9c', 18, 45], water: true, shafts: true },
  swamp: { sky: '#4d6b3c', ground: ['#4a5a2c', '#3c4a24'], hemi: ['#d9e8b0', '#3a3020', 1.1], sun: 2, fog: ['#5a6e48', 20, 50] },
  forest: { sky: '#0a1712', ground: ['#16281c', '#0e1a13'], hemi: ['#3a5a8a', '#050805', 0.35], sun: 0.35, sunColor: '#9fb7ff', fog: ['#050c08', 16, 34], night: true },
  savanna: { sky: '#c9b27a', ground: ['#b89a56', '#a68844'], hemi: ['#fff4d6', '#6a5a30', 1.2], sun: 2.8, fog: ['#d8c08a', 24, 60] }
};

function buildDecor(scene) {
  const items = [];
  const add = (type, count) => {
    for (let i = 0; i < count; i++) items.push({ type, x: rand(20, W - 20), y: rand(20, H - 20), size: rand(0.7, 1.4), phase: rand(0, TAU) });
  };
  if (scene === 'vents') add('vent', 6);
  if (scene === 'open') add('speck', 40);
  if (scene === 'seabed') add('frond', 16);
  if (scene === 'reef') { add('coral', 12); add('frond', 8); }
  if (scene === 'swamp') { add('mud', 7); add('reed', 22); }
  if (scene === 'forest') { add('log', 4); add('fern', 18); }
  if (scene === 'savanna') { add('tuft', 50); add('tree', 4); }
  return items;
}

const DECOR_MODELS = {
  vent(item) {
    const s = item.size;
    const group = new THREE.Group();
    group.add(part('taper', '#2b2622', [0.5 * s, 1.4 * s, 0.5 * s], [0, 0.7 * s, 0], { roughness: 1 }));
    group.add(part('disc', '#ff9a4d', [0.17 * s, 0.17 * s, 1], [0, 1.41 * s, 0], { emissive: '#ff7a2a', emissiveIntensity: 1.5 }, [-Math.PI / 2, 0, 0]));
    const vent = glowSprite('#ff8a3c', 1.2 * s, 0.6);
    vent.position.y = 1.5 * s;
    group.add(vent);
    const smoke = Array.from({ length: 6 }, () => glowSprite('#8fa3ad', 1, 0.3, false, false));
    group.add(...smoke);
    group.userData.animate = time => smoke.forEach((puff, i) => {
      const rise = (time * 0.6 + i / 2 + item.phase) % 3;
      puff.position.set(Math.sin(rise * 2 + item.phase) * 0.15, 1.45 * s + rise, 0);
      puff.scale.setScalar(0.3 + rise * 0.35);
      puff.material.opacity = 0.4 * (1 - rise / 3);
    });
    return group;
  },
  speck(item) {
    const group = new THREE.Group();
    group.add(part('sphere', '#b8f0c0', [0.04, 0.04, 0.04], null, { emissive: '#b8f0c0', emissiveIntensity: 0.6 }));
    group.userData.animate = time => { group.position.y = 1 + item.size + Math.sin(time * 0.7 + item.phase) * 0.3; };
    return group;
  },
  frond(item) {
    const s = item.size;
    const group = new THREE.Group();
    const joints = [];
    let parent = group;
    for (let i = 0; i < 5; i++) {
      const joint = new THREE.Group();
      joint.position.y = i ? 0.35 * s : 0;
      joint.add(part('cylinder', '#2f9a6c', [0.05 * s, 0.35 * s, 0.05 * s], [0, 0.175 * s, 0]));
      parent.add(joint);
      joints.push(joint);
      parent = joint;
    }
    group.userData.animate = time => joints.forEach((joint, i) => {
      joint.rotation.z = Math.sin(time * 1.2 + item.phase + i * 0.4) * 0.14;
      joint.rotation.x = Math.cos(time * 0.9 + item.phase) * 0.08;
    });
    return group;
  },
  coral(item) {
    const s = item.size;
    const colors = ['#f28aa5', '#f6b26b', '#c58af2'];
    const color = colors[Math.floor(item.phase) % 3];
    const group = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * TAU + item.phase;
      group.add(part('cylinder', color, [0.06 * s, 0.6 * s, 0.06 * s], [Math.cos(angle) * 0.12 * s, 0.3 * s, Math.sin(angle) * 0.12 * s], {}, [Math.sin(angle) * 0.4, 0, Math.cos(angle) * 0.4]));
      group.add(part('sphere', color, [0.12 * s, 0.12 * s, 0.12 * s], [Math.cos(angle) * 0.3 * s, 0.6 * s, Math.sin(angle) * 0.3 * s]));
    }
    return group;
  },
  mud(item) {
    return part('disc', '#3e2f1e', [1.3 * item.size, 0.6 * item.size, 1], [0, 0.01, 0], { roughness: 0.15, flatShading: false }, [-Math.PI / 2, 0, item.phase]);
  },
  reed(item) {
    const s = item.size;
    const group = new THREE.Group();
    group.add(part('cylinder', '#9fcf7c', [0.025, 1.0 * s, 0.025], [0, 0.5 * s, 0]));
    group.add(part('sphere', '#6b4a2a', [0.05, 0.16 * s, 0.05], [0, 1.0 * s, 0]));
    group.userData.animate = time => { group.rotation.z = Math.sin(time * 1.5 + item.phase) * 0.06; };
    return group;
  },
  log(item) {
    const group = new THREE.Group();
    group.add(part('cylinder', '#4a3423', [0.18, 2.4 * item.size, 0.18], [0, 0.18, 0], {}, [0, 0, Math.PI / 2]));
    group.rotation.y = item.phase;
    return group;
  },
  fern(item) {
    const s = item.size;
    const group = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const angle = item.phase + i / 7 * TAU;
      const leaf = new THREE.Group();
      leaf.rotation.y = angle;
      leaf.add(part('sphere', '#2f7d4c', [0.28 * s, 0.03, 0.08 * s], [0.26 * s, 0.12 * s, 0], {}, [0, 0, 0.45]));
      group.add(leaf);
    }
    return group;
  },
  tuft(item) {
    const s = item.size;
    const group = new THREE.Group();
    for (let i = -2; i <= 2; i++) group.add(part('cone', '#8a9a40', [0.03, 0.35 * s, 0.03], [i * 0.04, 0.17 * s, 0], {}, [0, item.phase, i * 0.25]));
    return group;
  },
  tree(item) {
    const s = item.size;
    const group = new THREE.Group();
    group.add(part('cylinder', '#5a4028', [0.12 * s, 1.6 * s, 0.12 * s], [0, 0.8 * s, 0]));
    group.add(part('sphere', '#4f6b2a', [1.3 * s, 0.25 * s, 1.0 * s], [0, 1.7 * s, 0]));
    group.add(part('sphere', '#62823a', [0.8 * s, 0.2 * s, 0.6 * s], [-0.2 * s, 1.85 * s, -0.1 * s]));
    return group;
  },
  crater(item) {
    const radius = item.size * 70 * S;
    const group = new THREE.Group();
    group.add(part('disc', '#2a1d14', [radius, radius, 1], [0, 0.02, 0], { roughness: 1 }, [-Math.PI / 2, 0, 0]));
    group.add(part('torus', '#6e5037', [radius, radius, radius * 2], [0, 0.02, 0], {}, [-Math.PI / 2, 0, 0]));
    return group;
  }
};

function placeDecor(item) {
  const model = DECOR_MODELS[item.type](item);
  model.position.x = toX(item.x);
  model.position.z = toZ(item.y);
  return model;
}

// Keeps one model per item in group: creates models for new items and drops models whose items are gone.
// The model is remembered on the item itself as item.model.
function syncModels(group, items, make) {
  const live = new Set();
  for (const item of items) {
    if (!item.model) {
      item.model = make(item);
      item.model.userData.offset = rand(0, 10);
      group.add(item.model);
    }
    live.add(item.model);
  }
  for (const child of [...group.children]) if (!live.has(child)) group.remove(child);
}

const groundTextures = new Map();
function groundTexture(colors) {
  const key = colors.join();
  if (!groundTextures.has(key)) {
    const texture = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = colors[0];
      g.fillRect(0, 0, w, h);
      const random = seeded(9);
      for (let i = 0; i < 220; i++) {
        g.globalAlpha = 0.25 + random() * 0.35;
        const x = random() * w;
        const y = random() * h;
        const rx = 4 + random() * 18;
        const ry = 3 + random() * 12;
        for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) blob(g, x + dx, y + dy, rx, ry, colors[1]);
      }
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(26, 26);
    groundTextures.set(key, texture);
  }
  return groundTextures.get(key);
}

/* ---------- Habitat view ---------- */

const oceanCanvas = document.getElementById('ocean');

const habitatView = (() => {
  const renderer = makeRenderer(oceanCanvas, true);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  const hemi = new THREE.HemisphereLight('#ffffff', '#444444', 1);
  const sun = new THREE.DirectionalLight('#fff4e0', 2);
  sun.position.set(6, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -10, near: 1, far: 40 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;

  const shaftTexture = canvasTexture(16, 128, (g, w, h) => {
    const gradient = g.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);
  });
  const shafts = Array.from({ length: 5 }, (_, i) => {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 22), new THREE.MeshBasicMaterial({ map: shaftTexture, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    shaft.position.set(-10 + i * 5, 8, -2);
    shaft.rotation.z = 0.35;
    return shaft;
  });

  const asteroid = new THREE.Group();
  const targetDisc = new THREE.Mesh(GEOMETRY.disc, new THREE.MeshBasicMaterial({ color: '#ff4d3d', transparent: true, opacity: 0.25, depthWrite: false }));
  const targetRing = new THREE.Mesh(GEOMETRY.ring, new THREE.MeshBasicMaterial({ color: '#ff8a7a', side: THREE.DoubleSide }));
  targetDisc.rotation.x = targetRing.rotation.x = -Math.PI / 2;
  const rock = part('rock', '#5a4a40', [0.45, 0.45, 0.45], null, { emissive: '#ff6a2a', emissiveIntensity: 0.6 });
  const rockGlow = glowSprite('#ffb070', 3, 0.9);
  const countdown = textSprite('#ffffff', 1.1);
  const shockwave = new THREE.Mesh(GEOMETRY.torus, new THREE.MeshBasicMaterial({ color: '#ffd0a0', transparent: true, depthWrite: false }));
  shockwave.rotation.x = -Math.PI / 2;
  asteroid.add(targetDisc, targetRing, rock, rockGlow, countdown, shockwave);

  const fire = new THREE.Group();
  const flame = part('cone', '#ffd35a', [0.07, 0.25, 0.07], [0, 0.12, 0], { emissive: '#ff9a3c', emissiveIntensity: 2 });
  fire.add(flame, glowSprite('#ff9a3c', 0.9, 0.9));
  const fireLight = new THREE.PointLight('#ff9a3c', 0, 9, 1.5);
  const fireDisc = new THREE.Mesh(GEOMETRY.disc, new THREE.MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false }));
  fireDisc.rotation.x = -Math.PI / 2;
  const nightLight = new THREE.PointLight('#ffe2b0', 0, 8, 1.2);
  const volcanoGlow = glowSprite('#ff5a2a', 30, 0.6);
  volcanoGlow.position.set(10, 6, -14);

  const view = {
    renderer, scene, camera, hemi, sun, ground, shafts, asteroid, targetDisc, targetRing, rock, rockGlow, countdown, shockwave,
    fire, flame, fireLight, fireDisc, nightLight, volcanoGlow,
    bubbles: particles(80, '#ffffff', 0.08, 0.5),
    ash: particles(500, '#a39a96', 0.16, 0.9),
    decor: new THREE.Group(), food: new THREE.Group(), prey: new THREE.Group(), predators: new THREE.Group(),
    player: null, playerKey: null, key: null,
    tint: document.getElementById('fxTint'), vignette: document.getElementById('fxVignette')
  };
  scene.add(hemi, sun, sun.target, ground, ...shafts, asteroid, fire, fireLight, fireDisc, nightLight, volcanoGlow, view.bubbles, view.ash, view.decor, view.food, view.prey, view.predators);
  return view;
})();

function setHabitat(key) {
  const view = habitatView;
  if (view.key === key) return;
  view.key = key;
  const look = HABITATS[key];
  view.scene.background = new THREE.Color(look.sky);
  view.scene.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]);
  view.hemi.color.set(look.hemi[0]);
  view.hemi.groundColor.set(look.hemi[1]);
  view.sun.color.set(look.sunColor || '#fff4e0');
  view.ground.material.map = groundTexture(look.ground);
  view.ground.material.needsUpdate = true;
  view.bubbles.visible = !!look.water;
  for (const shaft of view.shafts) shaft.visible = !!look.shafts;
}

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// The field point under the pointer, or null when the pointer is above the horizon.
function pointerToField(event) {
  const box = oceanCanvas.getBoundingClientRect();
  const pointer = new THREE.Vector2((event.clientX - box.left) / box.width * 2 - 1, -((event.clientY - box.top) / box.height * 2 - 1));
  raycaster.setFromCamera(pointer, habitatView.camera);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
  return { x: clamp(hit.x / S + W / 2, 0, W), y: clamp(hit.z / S + H / 2, 0, H) };
}

function placeAgent(model, item, angle, lift, time, walk) {
  model.position.set(toX(item.x), lift ? 0.25 + Math.sin(time * 2 + model.userData.offset) * 0.06 : 0, toZ(item.y));
  model.rotation.y = -angle;
  model.userData.animate(time + model.userData.offset, walk);
}

// view: what to show this frame. Lists of items gain a .model (see syncModels).
// { scene, time, decor, food, foodColor, prey, preyKind, preySize, predators, predator, player, fireLeft, fireDistance, disaster, chasing }
function renderHabitat(view) {
  const hv = habitatView;
  const look = HABITATS[view.scene];
  const time = view.time;
  const water = !!look.water;
  MEMBRANE_TIME.value = time;
  setHabitat(view.scene);

  syncModels(hv.decor, view.decor, placeDecor);
  syncModels(hv.food, view.food, () => makeFood(view.foodColor));
  syncModels(hv.prey, view.prey, () => makeCreature(view.preyKind, view.preySize * S * VISUAL_SCALE, PREY_COLORS));
  syncModels(hv.predators, view.predators, () => makeCreature(view.predator.kind, view.predator.radius * S * VISUAL_SCALE, Object.assign({ armour: view.predator.armour, fangs: view.predator.fangs }, PREDATOR_COLORS)));
  for (const item of view.decor) if (item.model.userData.animate) item.model.userData.animate(time);
  for (const item of view.food) {
    item.model.position.x = toX(item.x);
    item.model.position.z = toZ(item.y);
    item.model.userData.animate(time, item);
  }
  for (const item of view.prey) placeAgent(item.model, item, item.heading, water, time, 1);
  for (const item of view.predators) placeAgent(item.model, item, item.heading, water, time, 1);

  const player = view.player;
  const playerKey = player && player.kind + player.colors.body;
  if (hv.playerKey !== playerKey) {
    if (hv.player) hv.scene.remove(hv.player);
    hv.player = player ? makeCreature(player.kind, player.size * S * VISUAL_SCALE, player.colors) : null;
    if (hv.player) {
      // A soft glow under the player's creature so it is easy to find in every scene.
      const marker = glowSprite(player.colors.body, player.size * S * 7, 0.4);
      marker.position.y = 0.05;
      hv.player.add(marker);
      hv.player.userData.offset = 0;
      hv.scene.add(hv.player);
    }
    hv.playerKey = playerKey;
  }
  if (player) {
    placeAgent(hv.player, player, player.angle, water, time, player.moving ? 1 : 0);
    hv.player.visible = player.visible;
  }

  const disaster = view.disaster;
  const volcano = !!disaster && disaster.type === 'volcano';
  hv.hemi.intensity = look.hemi[2] * (volcano ? 0.5 : 1);
  hv.sun.intensity = look.sun * (volcano ? 0.4 : 1);
  hv.volcanoGlow.visible = hv.ash.visible = volcano;
  if (volcano) moveParticles(hv.ash, ([x, y, z]) => [(x - 0.5) * 24, 9 - (time * 1.5 + y * 9) % 9, (z - 0.5) * 16]);
  if (water) moveParticles(hv.bubbles, ([x, y, z]) => [(x - 0.5) * 20 + Math.sin(time + y * 10) * 0.2, (time * 0.8 + y * 6) % 6, (z - 0.5) * 13]);
  hv.shafts.forEach((shaft, i) => { shaft.position.x = -10 + i * 5 + Math.sin(time * 0.3 + i) * 0.8; });

  hv.nightLight.intensity = look.night && player ? 9 : 0;
  if (player) hv.nightLight.position.set(toX(player.x), 2.5, toZ(player.y));

  const burning = !!player && view.fireLeft > 0;
  hv.fire.visible = hv.fireDisc.visible = burning;
  hv.fireLight.intensity = burning ? 14 + Math.sin(time * 25) * 3 : 0;
  if (burning) {
    const handX = toX(player.x) + Math.cos(player.angle + 0.9) * 0.35;
    const handZ = toZ(player.y) + Math.sin(player.angle + 0.9) * 0.35;
    hv.fire.position.set(handX, 0.75, handZ);
    hv.flame.scale.y = 0.25 * (1 + 0.2 * Math.sin(time * 30));
    hv.fireLight.position.set(handX, 1.2, handZ);
    hv.fireDisc.position.set(toX(player.x), 0.03, toZ(player.y));
    hv.fireDisc.scale.setScalar(view.fireDistance * S);
  }

  let shake = 0;
  let flash = 0;
  hv.asteroid.visible = !!disaster && disaster.type === 'asteroid';
  if (hv.asteroid.visible) {
    const x = toX(disaster.x);
    const z = toZ(disaster.y);
    const radius = disaster.radius * S;
    const warning = disaster.t < disaster.warn;
    hv.targetDisc.visible = hv.targetRing.visible = hv.rock.visible = hv.rockGlow.visible = hv.countdown.visible = warning;
    hv.shockwave.visible = !warning;
    if (warning) {
      const progress = disaster.t / disaster.warn;
      const fall = progress * progress;
      hv.targetDisc.position.set(x, 0.03, z);
      hv.targetRing.position.set(x, 0.04, z);
      hv.targetDisc.scale.setScalar(radius);
      hv.targetRing.scale.setScalar(radius);
      hv.targetDisc.material.opacity = 0.22 + 0.12 * Math.sin(time * 12);
      hv.rock.position.set(x - 8 * (1 - fall), 16 * (1 - fall), z - 8 * (1 - fall));
      hv.rock.rotation.set(time * 3, time * 2, 0);
      hv.rockGlow.position.copy(hv.rock.position);
      hv.rockGlow.scale.setScalar(2 + progress * 3);
      setSpriteText(hv.countdown, String(Math.ceil(disaster.warn - disaster.t)));
      hv.countdown.position.set(x, 1.4, z);
    } else {
      const progress = (disaster.t - disaster.warn) / 1.2;
      hv.shockwave.position.set(x, 0.1, z);
      hv.shockwave.scale.setScalar(radius * (0.5 + progress * 2.5));
      hv.shockwave.material.opacity = 1 - progress;
      flash = Math.max(0, 0.85 - progress);
      shake = 0.35 * (1 - progress);
    }
  }
  if (flash > 0) {
    hv.tint.style.background = '#fff4e0';
    hv.tint.style.opacity = flash;
  } else if (volcano) {
    hv.tint.style.background = '#3a1c14';
    hv.tint.style.opacity = 0.35;
  } else if (disaster && disaster.type === 'flare') {
    hv.tint.style.background = '#ff783c';
    hv.tint.style.opacity = 0.22;
  } else {
    hv.tint.style.opacity = 0;
  }
  hv.vignette.style.opacity = view.chasing ? 0.65 + 0.25 * Math.sin(time * 8) : 0;

  hv.camera.position.set(rand(-shake, shake), 15 + rand(-shake, shake), 10.5);
  hv.camera.lookAt(0, 0, 0.9);
  hv.renderer.render(hv.scene, hv.camera);
}

/* ---------- Planet formation ---------- */

const FORMATION_RADIUS = 3;

const LAVA_TEXTURE = canvasTexture(512, 256, (g, w, h) => {
  const random = seeded(21);
  g.fillStyle = '#b3380c';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) {
    g.globalAlpha = 0.3 + random() * 0.5;
    blob(g, random() * w, random() * h, 4 + random() * 22, 3 + random() * 10, random() < 0.6 ? '#ff8a2a' : '#ffe08a');
  }
});
LAVA_TEXTURE.wrapS = THREE.RepeatWrapping;

const CRUST_TEXTURE = canvasTexture(512, 256, (g, w, h) => {
  const random = seeded(33);
  for (let i = 0; i < 70; i++) {
    const x = random() * w;
    const y = random() * h;
    const rx = 15 + random() * 45;
    const ry = 10 + random() * 30;
    for (const shift of [-w, 0, w]) blob(g, x + shift, y, rx, ry, '#2e140c');
  }
});

const ROCK_TEXTURE = canvasTexture(256, 128, (g, w, h) => {
  const random = seeded(44);
  g.fillStyle = '#3a2a22';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    g.globalAlpha = 0.4;
    blob(g, random() * w, random() * h, 3 + random() * 14, 2 + random() * 8, random() < 0.5 ? '#2a1d17' : '#5a463a');
  }
});

const formationView = (() => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#03060c');
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 500);
  scene.add(camera);
  const R = FORMATION_RADIUS;
  const magma = new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshStandardMaterial({ color: '#2a0d05', emissive: '#ffffff', emissiveMap: LAVA_TEXTURE }));
  const crust = new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshStandardMaterial({ map: CRUST_TEXTURE, transparent: true, roughness: 1 }));
  const rockSphere = new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshStandardMaterial({ map: ROCK_TEXTURE, roughness: 1 }));
  const haze = new THREE.Mesh(GEOMETRY.smoothSphere, new THREE.MeshBasicMaterial({ color: '#b9c0c6', transparent: true, depthWrite: false }));
  crust.scale.setScalar(R * 1.004);
  rockSphere.scale.setScalar(R * 0.99);
  haze.scale.setScalar(R * 1.12);
  const planet = makePlanet(R);
  planet.surface.material.transparent = true;
  const heat = glowSprite('#ff7a2a', 1, 0.8, false);
  const rocks = new THREE.InstancedMesh(GEOMETRY.rock, material('#8a7f75'), 260);
  const rockData = Array.from({ length: 260 }, () => ({ angle: rand(0, TAU), dist: rand(R + 1, 13), height: rand(-1.5, 1.5), size: rand(0.05, 0.22), spin: rand(0, TAU) }));
  const plumes = Array.from({ length: 40 }, () => {
    const puff = glowSprite('#c9c9c9', 1, 0.5, false, false);
    puff.userData.direction = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
    puff.userData.phase = Math.random();
    return puff;
  });
  const rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#9cc8ff', transparent: true, opacity: 0.45 }));
  rain.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(300 * 6), 3));
  rain.frustumCulled = false;
  camera.add(rain);
  const sunGlow = glowSprite('#fff5b4', 10, 1);
  sunGlow.position.set(-16, 6, -10);
  const light = new THREE.DirectionalLight('#ffffff', 2.5);
  const ambient = new THREE.AmbientLight('#ffffff', 0.2);
  scene.add(starField(1200, 150), magma, crust, rockSphere, haze, planet.group, heat, rocks, ...plumes, sunGlow, light, ambient);
  return { scene, camera, magma, crust, rockSphere, haze, planet, heat, rocks, rockData, plumes, rain, sunGlow, light, ambient };
})();

// progress: 0 to 1 through the current stage. ventsDecor: scenery for the final, sea-floor stage.
function renderFormation(stage, progress, time, ventsDecor) {
  if (stage.scene === 'vents') {
    renderHabitat({ scene: 'vents', time, decor: ventsDecor, food: [], prey: [], predators: [], player: null, disaster: null, chasing: false });
    return;
  }
  const view = formationView;
  const R = FORMATION_RADIUS;
  const scene = stage.scene;
  for (const object of [view.magma, view.crust, view.rockSphere, view.haze, view.planet.group, view.heat, view.rocks, view.rain, view.sunGlow, ...view.plumes]) object.visible = false;

  const molten = scene === 'accrete' || scene === 'magma' || scene === 'steam';
  if (molten) {
    const size = scene === 'accrete' ? R * Math.max(progress, 0.03) : R;
    const crustAmount = scene === 'steam' ? 0.7 : 0;
    view.magma.visible = view.crust.visible = view.heat.visible = true;
    view.magma.scale.setScalar(size);
    view.crust.scale.setScalar(size * 1.004);
    view.magma.rotation.y = view.crust.rotation.y = time * 0.05;
    LAVA_TEXTURE.offset.x = time * 0.004;
    view.magma.material.emissiveIntensity = 1 + 0.15 * Math.sin(time * 3);
    // Dark crust plates thicken as the planet cools.
    view.crust.material.opacity = 0.35 + crustAmount * 0.6;
    view.heat.scale.setScalar(size * 3.6);
    view.heat.material.opacity = 0.8 * (1 - crustAmount * 0.8);
  }
  if (scene === 'accrete') {
    view.rocks.visible = true;
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    view.rockData.forEach((rock, i) => {
      const dist = rock.dist * (1 - progress * 0.75);
      const angle = rock.angle + time * 3 / rock.dist;
      rotation.setFromEuler(new THREE.Euler(rock.spin + time, rock.spin, 0));
      matrix.compose(new THREE.Vector3(Math.cos(angle) * dist, rock.height * (1 - progress), Math.sin(angle) * dist), rotation, new THREE.Vector3(rock.size, rock.size, rock.size));
      view.rocks.setMatrixAt(i, matrix);
    });
    view.rocks.instanceMatrix.needsUpdate = true;
  }
  if (scene === 'steam') {
    view.haze.visible = true;
    view.haze.material.opacity = progress * 0.35;
    for (const puff of view.plumes) {
      const rise = (time * 0.4 + puff.userData.phase) % 1;
      puff.visible = true;
      puff.position.copy(puff.userData.direction).multiplyScalar(R + rise * 1.6);
      puff.scale.setScalar(0.4 + rise * 1.2);
      puff.material.opacity = 0.5 * (1 - rise);
    }
  }
  const condition = surface();
  if (scene === 'rain' || scene === 'ocean' || scene === 'ice') {
    dressPlanet(view.planet, condition);
    view.planet.group.visible = true;
    view.planet.surface.rotation.y = view.planet.clouds.rotation.y = time * 0.08;
    view.planet.surface.material.opacity = scene === 'rain' ? progress * Math.min(1, world.water / 70) : 1;
    view.planet.surface.material.emissiveIntensity = world.star === 'none' ? 0.8 + 0.3 * Math.sin(time * 2) : 0.35;
  }
  if (scene === 'rain') {
    view.rockSphere.visible = view.haze.visible = view.rain.visible = true;
    view.haze.material.opacity = 0.25;
    view.planet.clouds.visible = true;
    const position = view.rain.geometry.attributes.position;
    for (let i = 0; i < 300; i++) {
      const x = ((i * 0.618) % 1 - 0.5) * 14;
      const y = 5 - (time * 7 + i * 0.37) % 10;
      const z = -4 - (i % 5);
      position.setXYZ(i * 2, x, y, z);
      position.setXYZ(i * 2 + 1, x - 0.06, y - 0.45, z);
    }
    position.needsUpdate = true;
  }
  view.sunGlow.visible = scene === 'ocean';
  view.light.position.copy(scene === 'ocean' ? view.sunGlow.position : new THREE.Vector3(-5, 4, 8));
  view.ambient.intensity = scene === 'ice' ? 0.6 : 0.2;

  const yaw = time * 0.05;
  view.camera.position.set(Math.sin(yaw) * 11, 1.5, Math.cos(yaw) * 11);
  view.camera.lookAt(0, 0, 0);
  habitatView.renderer.render(view.scene, view.camera);
}
