// Gurken-Sushi Man: erster Prototyp
// Alles ist aus einfachen 3D-Formen gebaut (Zylinder, Kugeln, Kisten).

import * as THREE from 'three';

// ------------------------------------------------------------
// Einstellungen (hier kann man das Spiel leicht verändern)
// ------------------------------------------------------------
const SETTINGS = {
  roomSize: 40,            // Breite und Länge des weißen Raums
  wallHeight: 4,
  playerSpeed: 6,          // Laufgeschwindigkeit
  playerTurnSpeed: 2.6,    // Drehgeschwindigkeit
  playerRadius: 0.6,
  maxHealth: 6,            // in halben Herzen: 6 = 3 Herzen
  invulnerableTime: 1.2,   // Sekunden unverwundbar nach einem Treffer

  swingTime: 0.3,          // so lange dauert ein Schlag mit dem Essstäbchen
  swingCooldown: 0.45,
  chopstickReach: 2.6,     // Reichweite (vom Spieler bis zur Avocado-Mitte)
  chopstickDamage: 50,

  avocadoHealth: 100,
  avocadoSightRange: 22,   // so weit können Avocados sehen
  avocadoChargeTime: 2.0,  // so lange muss eine Avocado Dich sehen, bevor sie schießt
  avocadoReloadTime: 1.2,  // so lange wächst der Kern nach
  avocadoTurnSpeed: 3.0,
  pitSpeed: 11,
  pitDamage: 1,            // 1 = ein halbes Herz
};

const HALF = SETTINGS.roomSize / 2;

// Säulen im Raum, hinter denen man sich verstecken kann
const PILLARS = [
  { x: -6, z: -3, w: 2, d: 2 },
  { x: 7, z: 1, w: 2, d: 2 },
  { x: 1, z: -11, w: 4, d: 1.5 },
];

const AVOCADO_SPAWNS = [
  { x: -11, z: -10 },
  { x: 11, z: -9 },
  { x: 12, z: 9 },
];

const PLAYER_START = { x: 0, z: 15, heading: Math.PI };

// ------------------------------------------------------------
// Grundgerüst: Renderer, Szene, Kamera, Licht
// ------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd8dc, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(8, 18, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -HALF - 2;
sun.shadow.camera.right = HALF + 2;
sun.shadow.camera.top = HALF + 2;
sun.shadow.camera.bottom = -HALF - 2;
sun.shadow.bias = -0.0005;
scene.add(sun);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ------------------------------------------------------------
// Der weiße Raum
// ------------------------------------------------------------
function buildRoom() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(SETTINGS.roomSize, SETTINGS.roomSize),
    new THREE.MeshStandardMaterial({ color: 0xf7f7f7, roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Ganz feine Linien auf dem Boden, damit man sieht, dass man sich bewegt
  const grid = new THREE.GridHelper(SETTINGS.roomSize, 20, 0xe2e2e2, 0xe2e2e2);
  grid.position.y = 0.01;
  scene.add(grid);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const h = SETTINGS.wallHeight;
  const walls = [
    { x: 0, z: -HALF, w: SETTINGS.roomSize, d: 0.4 },
    { x: 0, z: HALF, w: SETTINGS.roomSize, d: 0.4 },
    { x: -HALF, z: 0, w: 0.4, d: SETTINGS.roomSize },
    { x: HALF, z: 0, w: 0.4, d: SETTINGS.roomSize },
  ];
  for (const wl of walls) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wl.w, h, wl.d), wallMat);
    wall.position.set(wl.x, h / 2, wl.z);
    wall.receiveShadow = true;
    scene.add(wall);
  }

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.8 });
  for (const p of PILLARS) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(p.w, h, p.d), pillarMat);
    pillar.position.set(p.x, h / 2, p.z);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    scene.add(pillar);
  }
}
buildRoom();

// ------------------------------------------------------------
// Gurken-Sushi Man (Gurken-Maki)
// ------------------------------------------------------------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

function buildPlayer() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const height = 0.9;
  // Außen: dunkelgrünes Nori-Algenblatt
  const nori = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, height, 40), mat(0x1c3a1a, { roughness: 0.5 }));
  // Weißer Reis
  const rice = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, height + 0.02, 40), mat(0xffffff, { roughness: 1 }));
  // Grüne Gurke in der Mitte
  const cucumber = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, height + 0.04, 24), mat(0x7cc242, { roughness: 0.4 }));
  const cucumberSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, height + 0.035, 24), mat(0x2f6b1f));
  for (const m of [nori, rice, cucumberSkin, cucumber]) {
    m.position.y = height / 2 + 0.12;
    m.castShadow = true;
    body.add(m);
  }

  // Augen und Mund vorne (vorne ist +Z)
  const eyeWhite = mat(0xffffff, { roughness: 0.3 });
  const eyeBlack = mat(0x111111, { roughness: 0.2 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), eyeWhite);
    eye.position.set(side * 0.2, 0.75, 0.53);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), eyeBlack);
    pupil.position.set(side * 0.2, 0.76, 0.65);
    body.add(eye, pupil);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 8, 16, Math.PI), mat(0xff6f6f));
  smile.position.set(0, 0.5, 0.6);
  smile.rotation.z = Math.PI;
  body.add(smile);

  // Kleine Füße
  for (const side of [-1, 1]) {
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), mat(0x14290f));
    foot.scale.set(1, 0.6, 1.4);
    foot.position.set(side * 0.28, 0.1, 0.1);
    foot.castShadow = true;
    body.add(foot);
  }

  // Das goldene Essstäbchen (sitzt an einem Drehpunkt rechts am Körper)
  const chopstickPivot = new THREE.Group();
  chopstickPivot.position.set(-0.62, 0.6, 0);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffc629, metalness: 0.6, roughness: 0.25, emissive: 0x5a3c00, emissiveIntensity: 0.4,
  });
  const chopstick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.055, 1.7, 12), gold);
  chopstick.rotation.x = Math.PI / 2; // liegt jetzt entlang +Z
  chopstick.position.z = 0.85;
  chopstick.castShadow = true;
  chopstickPivot.add(chopstick);
  group.add(chopstickPivot);

  scene.add(group);
  return { group, body, chopstickPivot };
}

// ------------------------------------------------------------
// Avocado-Gegner (der Länge nach halbiert, mit Kern)
// ------------------------------------------------------------

// Macht aus einer Ellipse eine Birnenform: oben schmaler als unten
function pearify(geometry) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const squeeze = y > 0 ? 1 - 0.38 * y : 1 + 0.08 * y;
    pos.setX(i, pos.getX(i) * squeeze);
    pos.setZ(i, pos.getZ(i) * (y > 0 ? 1 - 0.2 * y : 1));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function buildAvocado(x, z) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.05;
  group.add(body);

  // Hintere Hälfte: dunkelgrüne Schale (halbe Kugel, gestreckt)
  const shellGeo = new THREE.SphereGeometry(1, 32, 24, Math.PI, Math.PI);
  shellGeo.scale(0.8, 1.05, 0.55);
  const shell = new THREE.Mesh(pearify(shellGeo), mat(0x2c4a17, { roughness: 0.85, side: THREE.DoubleSide }));
  shell.castShadow = true;
  body.add(shell);

  // Schnittfläche vorne: Rand, hellgrünes Fruchtfleisch, gelbe Mitte
  const faceLayer = (radius, color, zOff) => {
    const g = new THREE.CircleGeometry(1, 48);
    g.scale(0.8 * radius, 1.05 * radius, 1);
    const m = new THREE.Mesh(pearify(g), mat(color, { roughness: 0.6 }));
    m.position.z = zOff;
    body.add(m);
    return m;
  };
  faceLayer(1.0, 0x2c4a17, 0.0);
  faceLayer(0.94, 0xb5d65a, 0.004);
  faceLayer(0.66, 0xe8eb8c, 0.008);

  // Der Kern (schaut halb aus dem Bauch heraus)
  const pitMat = mat(0x7a4a21, { roughness: 0.45, emissive: 0xff0000, emissiveIntensity: 0 });
  const pit = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 24), pitMat);
  pit.scale.set(1, 1.1, 1);
  pit.position.set(0, -0.28, 0.02);
  pit.castShadow = true;
  body.add(pit);

  // Böse Augen und Augenbrauen
  const eyeWhite = mat(0xffffff, { roughness: 0.3 });
  const eyeBlack = mat(0x111111);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), eyeWhite);
    eye.scale.z = 0.5;
    eye.position.set(side * 0.2, 0.32, 0.03);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), eyeBlack);
    pupil.position.set(side * 0.2, 0.3, 0.08);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.05), eyeBlack);
    brow.position.set(side * 0.2, 0.47, 0.05);
    brow.rotation.z = side * -0.45;
    body.add(eye, pupil, brow);
  }

  // Lebensbalken über dem Kopf (dreht sich immer zur Kamera)
  const hpBar = new THREE.Group();
  const hpBack = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.16), new THREE.MeshBasicMaterial({ color: 0x333333 }));
  const hpFill = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.1), new THREE.MeshBasicMaterial({ color: 0x4caf50 }));
  hpFill.position.z = 0.01;
  hpBar.add(hpBack, hpFill);
  scene.add(hpBar);

  group.position.set(x, 0, z);
  scene.add(group);

  return {
    group, body, pit, pitMat, hpBar, hpFill,
    hp: SETTINGS.avocadoHealth,
    heading: Math.random() * Math.PI * 2,
    sightTimer: 0,
    reloadTimer: 0,
    flashTimer: 0,
    dying: 0,
    alive: true,
    bobOffset: Math.random() * 10,
    knockback: new THREE.Vector3(),
  };
}

// ------------------------------------------------------------
// Kleine Geräusche (ohne Sounddateien, direkt erzeugt)
// ------------------------------------------------------------
let audioCtx = null;
function beep(freq, duration, type = 'square', volume = 0.08, slideTo = null) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + duration);
  } catch (e) {
    // Kein Ton möglich, ist nicht schlimm
  }
}
const sounds = {
  swing: () => beep(900, 0.12, 'sawtooth', 0.04, 300),
  hit: () => beep(220, 0.15, 'square', 0.08, 110),
  shoot: () => beep(500, 0.18, 'triangle', 0.12, 150),
  hurt: () => beep(160, 0.3, 'sawtooth', 0.1, 60),
  pop: () => beep(700, 0.25, 'triangle', 0.12, 1400),
  win: () => { beep(523, 0.15, 'square', 0.06); setTimeout(() => beep(659, 0.15, 'square', 0.06), 150); setTimeout(() => beep(784, 0.3, 'square', 0.06), 300); },
};

// ------------------------------------------------------------
// Hilfsfunktionen für Kollisionen und Sichtlinie
// ------------------------------------------------------------

// Schiebt einen Kreis (x, z, Radius) aus Wänden und Säulen heraus
function resolveCollisions(pos, radius) {
  const limit = HALF - 0.2 - radius;
  pos.x = THREE.MathUtils.clamp(pos.x, -limit, limit);
  pos.z = THREE.MathUtils.clamp(pos.z, -limit, limit);
  for (const p of PILLARS) {
    const cx = THREE.MathUtils.clamp(pos.x, p.x - p.w / 2, p.x + p.w / 2);
    const cz = THREE.MathUtils.clamp(pos.z, p.z - p.d / 2, p.z + p.d / 2);
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist < radius && dist > 0.0001) {
      pos.x = cx + (dx / dist) * radius;
      pos.z = cz + (dz / dist) * radius;
    }
  }
}

// Prüft, ob die Strecke von a nach b durch eine Säule geht
function segmentHitsBox(ax, az, bx, bz, box, pad = 0) {
  const minX = box.x - box.w / 2 - pad, maxX = box.x + box.w / 2 + pad;
  const minZ = box.z - box.d / 2 - pad, maxZ = box.z + box.d / 2 + pad;
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  for (const [p, d, min, max] of [[ax, dx, minX, maxX], [az, dz, minZ, maxZ]]) {
    if (Math.abs(d) < 1e-9) {
      if (p < min || p > max) return false;
    } else {
      let ta = (min - p) / d, tb = (max - p) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) return false;
    }
  }
  return true;
}

function hasLineOfSight(ax, az, bx, bz) {
  return !PILLARS.some((p) => segmentHitsBox(ax, az, bx, bz, p));
}

function pointInPillar(x, z) {
  return PILLARS.some((p) => Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2);
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ------------------------------------------------------------
// HUD: Herzen und Gegnerzahl
// ------------------------------------------------------------
const heartsEl = document.getElementById('hearts');
const enemiesEl = document.getElementById('enemies');
const overlayEl = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');
const overlayStart = document.getElementById('overlay-start');

const flashEl = document.createElement('div');
Object.assign(flashEl.style, {
  position: 'fixed', inset: '0', background: 'rgba(255,0,0,0.35)',
  opacity: '0', pointerEvents: 'none', transition: 'opacity 0.25s',
});
document.body.appendChild(flashEl);

const HEART_PATH = 'M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4 6.3 4c2.3 0 3.8 1.3 5.7 3.4C13.9 5.3 15.4 4 17.7 4c4 0 5.9 4.4 4.3 7.7C19.5 16.4 12 21 12 21z';
function heartSvg(kind) {
  const fill = kind === 'full' ? '#e53935' : kind === 'half' ? 'url(#halfHeart)' : '#dddddd';
  return `<svg viewBox="0 0 24 24"><defs><linearGradient id="halfHeart">` +
    `<stop offset="50%" stop-color="#e53935"/><stop offset="50%" stop-color="#dddddd"/></linearGradient></defs>` +
    `<path d="${HEART_PATH}" fill="${fill}" stroke="#7a1010" stroke-width="1.2"/></svg>`;
}

function updateHud() {
  let html = '';
  for (let i = 0; i < SETTINGS.maxHealth / 2; i++) {
    const left = game.health - i * 2;
    html += heartSvg(left >= 2 ? 'full' : left === 1 ? 'half' : 'empty');
  }
  heartsEl.innerHTML = html;
  const alive = game.avocados.filter((a) => a.alive).length;
  enemiesEl.textContent = `🥑 Avocados übrig: ${alive}`;
}

function showOverlay(title, text, startText) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlayStart.innerHTML = startText;
  overlayEl.classList.remove('hidden');
}

// ------------------------------------------------------------
// Spielzustand
// ------------------------------------------------------------
const player = buildPlayer();

const game = {
  state: 'start', // start, playing, gameover, won
  health: SETTINGS.maxHealth,
  invulnerable: 0,
  heading: PLAYER_START.heading,
  swingTimer: 0,
  swingCooldown: 0,
  swingHitDone: false,
  avocados: [],
  pits: [],
  particles: [],
  player,
};
window.game = game; // praktisch zum Ausprobieren in der Browser-Konsole

function clearLevel() {
  for (const a of game.avocados) {
    scene.remove(a.group);
    scene.remove(a.hpBar);
  }
  for (const p of game.pits) scene.remove(p.mesh);
  for (const p of game.particles) scene.remove(p.mesh);
  game.avocados = [];
  game.pits = [];
  game.particles = [];
}

function resetGame() {
  clearLevel();
  game.health = SETTINGS.maxHealth;
  game.invulnerable = 0;
  game.heading = PLAYER_START.heading;
  game.swingTimer = 0;
  game.swingCooldown = 0;
  player.group.position.set(PLAYER_START.x, 0, PLAYER_START.z);
  player.group.visible = true;
  for (const s of AVOCADO_SPAWNS) game.avocados.push(buildAvocado(s.x, s.z));
  snapCamera();
  updateHud();
}

// ------------------------------------------------------------
// Tastatur
// ------------------------------------------------------------
const keys = {};
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;

  if (game.state !== 'playing' && (e.code === 'Enter' || e.code === 'NumpadEnter')) {
    resetGame();
    game.state = 'playing';
    overlayEl.classList.add('hidden');
    return;
  }
  if (game.state === 'playing' && e.code === 'Space' && !e.repeat) startSwing();
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});

// ------------------------------------------------------------
// Spieler: Laufen, Drehen, Kämpfen
// ------------------------------------------------------------
function forwardOf(heading) {
  return new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
}

function startSwing() {
  if (game.swingCooldown > 0) return;
  game.swingTimer = SETTINGS.swingTime;
  game.swingCooldown = SETTINGS.swingCooldown;
  game.swingHitDone = false;
  sounds.swing();
}

function updatePlayer(dt) {
  if (keys.ArrowLeft) game.heading += SETTINGS.playerTurnSpeed * dt;
  if (keys.ArrowRight) game.heading -= SETTINGS.playerTurnSpeed * dt;

  let move = 0;
  if (keys.ArrowUp) move += 1;
  if (keys.ArrowDown) move -= 0.6;

  const pos = player.group.position;
  const fwd = forwardOf(game.heading);
  pos.addScaledVector(fwd, move * SETTINGS.playerSpeed * dt);
  resolveCollisions(pos, SETTINGS.playerRadius);

  // Nicht durch Avocados hindurchlaufen
  for (const a of game.avocados) {
    if (!a.alive) continue;
    const dx = pos.x - a.group.position.x;
    const dz = pos.z - a.group.position.z;
    const d = Math.hypot(dx, dz);
    const minD = SETTINGS.playerRadius + 0.75;
    if (d < minD && d > 0.0001) {
      pos.x = a.group.position.x + (dx / d) * minD;
      pos.z = a.group.position.z + (dz / d) * minD;
    }
  }

  player.group.rotation.y = game.heading;

  // Wackeln beim Laufen
  const t = performance.now() / 1000;
  player.body.position.y = move !== 0 ? Math.abs(Math.sin(t * 12)) * 0.12 : 0;
  player.body.rotation.z = move !== 0 ? Math.sin(t * 12) * 0.06 : 0;

  // Blinken, wenn man gerade getroffen wurde
  if (game.invulnerable > 0) {
    game.invulnerable -= dt;
    player.group.visible = Math.floor(game.invulnerable * 12) % 2 === 0;
  } else {
    player.group.visible = true;
  }

  // Essstäbchen-Schlag: von rechts nach links vor dem Körper vorbei
  game.swingCooldown = Math.max(0, game.swingCooldown - dt);
  const pivot = player.chopstickPivot;
  if (game.swingTimer > 0) {
    game.swingTimer -= dt;
    const p = 1 - Math.max(0, game.swingTimer) / SETTINGS.swingTime; // 0 bis 1
    pivot.rotation.set(-0.15, THREE.MathUtils.lerp(-1.5, 1.3, p), 0, 'YXZ');
    if (!game.swingHitDone && p >= 0.4) {
      game.swingHitDone = true;
      checkChopstickHit();
    }
  } else {
    // Ruheposition: Stäbchen schräg nach oben gehalten
    pivot.rotation.set(-0.9, -0.35, 0, 'YXZ');
  }
}

function checkChopstickHit() {
  const pos = player.group.position;
  const fwd = forwardOf(game.heading);
  for (const a of game.avocados) {
    if (!a.alive) continue;
    const to = new THREE.Vector3().subVectors(a.group.position, pos);
    to.y = 0;
    const dist = to.length();
    if (dist > SETTINGS.chopstickReach) continue;
    to.normalize();
    if (fwd.dot(to) < 0.35) continue; // Avocado muss vor einem stehen
    damageAvocado(a, SETTINGS.chopstickDamage, to);
  }
}

// ------------------------------------------------------------
// Avocados
// ------------------------------------------------------------
function damageAvocado(a, amount, dir) {
  a.hp = Math.max(0, a.hp - amount);
  a.flashTimer = 0.2;
  a.knockback.copy(dir).multiplyScalar(6);
  sounds.hit();
  spawnParticles(a.group.position.clone().setY(1.2), 0xb5d65a, 10);
  if (a.hp <= 0) {
    a.alive = false;
    a.dying = 0.5;
    a.hpBar.visible = false;
    sounds.pop();
    spawnParticles(a.group.position.clone().setY(1), 0x2c4a17, 20);
    updateHud();
    if (game.avocados.every((x) => !x.alive)) {
      game.state = 'won';
      sounds.win();
      setTimeout(() => showOverlay('Gewonnen!', 'Gurken-Sushi Man hat alle Avocados besiegt!',
        'Drücke <kbd>Enter</kbd> für eine neue Runde'), 700);
    }
  }
}

function updateAvocados(dt) {
  const ppos = player.group.position;
  const t = performance.now() / 1000;

  for (const a of game.avocados) {
    const apos = a.group.position;

    if (!a.alive) {
      if (a.dying > 0) {
        a.dying -= dt;
        const s = Math.max(0.01, a.dying / 0.5);
        a.group.scale.setScalar(s);
        a.group.rotation.y += dt * 15;
        if (a.dying <= 0) scene.remove(a.group);
      }
      continue;
    }

    // Rückstoß nach einem Treffer
    if (a.knockback.lengthSq() > 0.001) {
      apos.addScaledVector(a.knockback, dt);
      a.knockback.multiplyScalar(Math.exp(-10 * dt));
      resolveCollisions(apos, 0.75);
    }

    const dx = ppos.x - apos.x;
    const dz = ppos.z - apos.z;
    const dist = Math.hypot(dx, dz);
    const sees = game.state === 'playing' && dist < SETTINGS.avocadoSightRange &&
      hasLineOfSight(apos.x, apos.z, ppos.x, ppos.z);

    if (sees) {
      // Zum Spieler drehen
      const target = Math.atan2(dx, dz);
      const diff = angleDiff(target, a.heading);
      a.heading += THREE.MathUtils.clamp(diff, -SETTINGS.avocadoTurnSpeed * dt, SETTINGS.avocadoTurnSpeed * dt);
    } else {
      // Langsam umherschauen
      a.heading += Math.sin(t * 0.5 + a.bobOffset) * 0.4 * dt;
    }
    a.group.rotation.y = a.heading;

    // Kern nachwachsen lassen
    if (a.reloadTimer > 0) {
      a.reloadTimer -= dt;
      const s = 1 - Math.max(0, a.reloadTimer) / SETTINGS.avocadoReloadTime;
      a.pit.scale.set(s, s * 1.1, s);
      a.sightTimer = 0;
    } else if (sees) {
      a.sightTimer += dt;
      if (a.sightTimer >= SETTINGS.avocadoChargeTime) {
        shootPit(a);
        a.sightTimer = 0;
        a.reloadTimer = SETTINGS.avocadoReloadTime;
      }
    } else {
      a.sightTimer = 0;
    }

    // Warnung: Kern glüht rot und Avocado zittert kurz vor dem Schuss
    const charge = a.sightTimer / SETTINGS.avocadoChargeTime;
    a.pitMat.emissiveIntensity = charge * charge * 1.2;
    const shake = charge > 0.7 ? (charge - 0.7) * 0.25 : 0;
    a.body.position.x = Math.sin(t * 60) * shake;
    a.body.position.y = 1.05 + Math.sin(t * 2 + a.bobOffset) * 0.05;

    // Weiß aufblitzen bei Treffer
    if (a.flashTimer > 0) {
      a.flashTimer -= dt;
      a.body.scale.setScalar(1 + a.flashTimer * 0.8);
    } else {
      a.body.scale.setScalar(1);
    }

    // Lebensbalken
    a.hpBar.position.set(apos.x, 2.6, apos.z);
    a.hpBar.quaternion.copy(camera.quaternion);
    const frac = a.hp / SETTINGS.avocadoHealth;
    a.hpFill.scale.x = Math.max(0.001, frac);
    a.hpFill.position.x = -0.6 * (1 - frac);
    a.hpFill.material.color.set(frac > 0.5 ? 0x4caf50 : 0xff9800);
  }
}

// ------------------------------------------------------------
// Fliegende Avocado-Kerne
// ------------------------------------------------------------
const pitGeo = new THREE.SphereGeometry(0.3, 16, 16);
const flyingPitMat = mat(0x7a4a21, { roughness: 0.45, emissive: 0x551100, emissiveIntensity: 0.5 });

function shootPit(a) {
  const start = new THREE.Vector3();
  a.pit.getWorldPosition(start);
  const target = player.group.position.clone().setY(0.55);
  const vel = target.sub(start).normalize().multiplyScalar(SETTINGS.pitSpeed);

  const mesh = new THREE.Mesh(pitGeo, flyingPitMat);
  mesh.position.copy(start);
  mesh.castShadow = true;
  scene.add(mesh);
  game.pits.push({ mesh, vel, life: 4 });

  a.pit.scale.setScalar(0.001);
  sounds.shoot();
}

function updatePits(dt) {
  const ppos = player.group.position;
  for (const p of game.pits) {
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.rotation.x += dt * 10;
    p.life -= dt;

    const m = p.mesh.position;
    const out = Math.abs(m.x) > HALF - 0.3 || Math.abs(m.z) > HALF - 0.3 || m.y < 0.1;
    if (out || pointInPillar(m.x, m.z)) {
      p.life = 0;
      spawnParticles(m.clone(), 0x7a4a21, 6);
      continue;
    }

    const playerCenter = new THREE.Vector3(ppos.x, 0.6, ppos.z);
    if (game.state === 'playing' && m.distanceTo(playerCenter) < 0.85) {
      p.life = 0;
      hurtPlayer();
    }
  }
  game.pits = game.pits.filter((p) => {
    if (p.life <= 0) scene.remove(p.mesh);
    return p.life > 0;
  });
}

function hurtPlayer() {
  if (game.invulnerable > 0) return;
  game.health = Math.max(0, game.health - SETTINGS.pitDamage);
  game.invulnerable = SETTINGS.invulnerableTime;
  sounds.hurt();
  flashEl.style.opacity = '1';
  setTimeout(() => (flashEl.style.opacity = '0'), 120);
  spawnParticles(player.group.position.clone().setY(0.6), 0xffffff, 10);
  updateHud();
  if (game.health <= 0) {
    game.state = 'gameover';
    player.group.visible = false;
    spawnParticles(player.group.position.clone().setY(0.6), 0x7cc242, 25);
    setTimeout(() => showOverlay('Game Over', 'Die Avocados haben Gurken-Sushi Man erwischt.',
      'Drücke <kbd>Enter</kbd> zum Neustart'), 800);
  }
}

// ------------------------------------------------------------
// Kleine Krümel-Effekte
// ------------------------------------------------------------
const particleGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
function spawnParticles(pos, color, count) {
  const m = mat(color);
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(particleGeo, m);
    mesh.position.copy(pos);
    scene.add(mesh);
    game.particles.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 5 + 1, (Math.random() - 0.5) * 6),
      life: 0.6 + Math.random() * 0.4,
    });
  }
}

function updateParticles(dt) {
  for (const p of game.particles) {
    p.vel.y -= 15 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    if (p.mesh.position.y < 0.06) {
      p.mesh.position.y = 0.06;
      p.vel.set(p.vel.x * 0.5, 0, p.vel.z * 0.5);
    }
    p.mesh.rotation.x += dt * 8;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => {
    if (p.life <= 0) scene.remove(p.mesh);
    return p.life > 0;
  });
}

// ------------------------------------------------------------
// Kamera: schaut von hinten oben auf Gurken-Sushi Man
// ------------------------------------------------------------
const camLook = new THREE.Vector3();

function cameraTarget() {
  const pos = player.group.position;
  const fwd = forwardOf(game.heading);
  const camPos = pos.clone().addScaledVector(fwd, -6.5).setY(4.2);
  const limit = HALF - 0.5;
  camPos.x = THREE.MathUtils.clamp(camPos.x, -limit, limit);
  camPos.z = THREE.MathUtils.clamp(camPos.z, -limit, limit);
  const look = pos.clone().addScaledVector(fwd, 3).setY(0.8);
  return { camPos, look };
}

function snapCamera() {
  const { camPos, look } = cameraTarget();
  camera.position.copy(camPos);
  camLook.copy(look);
  camera.lookAt(camLook);
}

function updateCamera(dt) {
  const { camPos, look } = cameraTarget();
  const k = 1 - Math.exp(-6 * dt);
  camera.position.lerp(camPos, k);
  camLook.lerp(look, k);
  camera.lookAt(camLook);
}

// ------------------------------------------------------------
// Hauptschleife
// ------------------------------------------------------------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);

  if (game.state === 'playing') updatePlayer(dt);
  updateAvocados(dt);
  updatePits(dt);
  updateParticles(dt);
  updateCamera(dt);

  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

resetGame();
loop();
