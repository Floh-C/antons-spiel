// Gurken-Sushi Man: erster Prototyp
// Alles ist aus einfachen 3D-Formen gebaut (Zylinder, Kugeln, Kisten).

import * as THREE from 'three';
import { buildKitchen, updateKitchen, OBSTACLES, ROOM_SIZE, WALL_HEIGHT } from './kitchen.js?v=12';
import { buildRoof, updateRoof, ROOF, ROOF_OBSTACLES, ROOF_PLAYER_START, ROOF_BOSS_START, ROOF_SOY_SPAWNS, SKY_COLOR } from './roof.js?v=12';

// Versionsnummer: bei jeder neuen Version um 1 erhöhen (auch in index.html bei ?v=...)
export const VERSION = 12;
document.getElementById('version').textContent = `v${VERSION}`;

// ------------------------------------------------------------
// Einstellungen (hier kann man das Spiel leicht verändern)
// ------------------------------------------------------------
const SETTINGS = {
  roomSize: ROOM_SIZE,     // Breite und Länge der Küche (steht in kitchen.js)
  wallHeight: WALL_HEIGHT,
  playerSpeed: 6,          // Laufgeschwindigkeit
  playerTurnSpeed: 9,      // wie schnell er sich in eine neue Richtung dreht
  curveSpeed: 2.2,         // wie stark er bei hoch + links/rechts eine Kurve läuft
  backwardFactor: 0.7,     // rückwärts ist etwas langsamer
  cameraFollow: 4,         // wie schnell die Kamera hinter ihn schwenkt (größer = schneller)
  camStickTurn: 2.6,       // rechter Stick: wie schnell sich die Kamera dreht
  camStickTilt: 4,         // rechter Stick hoch/runter: wie schnell die Kamera höher/tiefer geht
  camHeightMin: 2.2,
  camHeightMax: 9,
  playerRadius: 0.6,
  maxHealth: 6,            // in halben Herzen: 6 = 3 Herzen
  invulnerableTime: 1.2,   // Sekunden unverwundbar nach einem Treffer

  swingTime: 0.18,         // so lange dauert ein Schlag mit dem Essstäbchen
  swingCooldown: 0.32,
  chopstickReach: 2.8,     // Reichweite (vom Spieler bis zur Avocado-Mitte)
  chopstickDamage: 50,

  avocadoHealth: 100,
  avocadoSightRange: 22,   // so weit können Avocados sehen
  avocadoChargeTime: 2.0,  // so lange muss eine Avocado Dich sehen, bevor sie schießt
  avocadoReloadTime: 1.2,  // so lange wächst der Kern nach
  avocadoTurnSpeed: 3.0,
  pitSpeed: 11,
  pitDamage: 1,            // 1 = ein halbes Herz
  waveDelay: 1.8,          // Sekunden Pause, bevor die nächste Welle herunterfällt
  dropHeight: 9,           // aus dieser Höhe fallen die Avocados
  avocadoWalkSpeed: 2.6,   // so schnell laufen die Lauf-Avocados

  // Der Avocado-Boss auf dem Dach
  bossHealth: 500,
  bossDamage: 1,           // 1 = ein halbes Herz
  bossSpeed: 1.3,          // so schnell geht er auf Dich zu (wütend etwas schneller)
  bossFirstThrow: 10,      // nach so vielen Sekunden wirft er die erste halbe Avocado
  bossThrowEvery: 30,      // danach alle 30 Sekunden
  bossSlamEvery: 5,        // wenn er wütend ist: so oft rammt er einen großen Kern in den Boden
  soyPickupRadius: 1.8,    // so nah muss man an einem Sojasoßenpäckchen sein
};

const HALF = SETTINGS.roomSize / 2;

// Hindernisse (Theken, Herd, Kühlschrank) stehen in kitchen.js
const PILLARS = OBSTACLES;

// Hier liegen die Sojasoßenpäckchen (füllen die Herzen wieder auf)
const SOY_SPAWNS = [
  { x: -15, z: -6 },
  { x: 15, z: 6 },
  { x: 5, z: 9 },
  { x: -5, z: -15 },
];

// Avocado-Wellen: erst die erste Welle, dann fallen die nächsten von der Decke
const AVOCADO_WAVES = [
  [
    { x: -11, z: -10 },
    { x: 11, z: -9 },
    { x: 12, z: 9 },
  ],
  [
    { x: -7, z: 7 },
    { x: 9, z: -6 },
    { x: -3, z: -6 },
    { x: 11, z: 12 },
    { x: 0, z: -16 },
  ],
  // moves: true = diese Avocados laufen nach der Landung durch die Küche
  [
    { x: -10, z: -4, moves: true },
    { x: 8, z: 6, moves: true },
    { x: 0, z: -6, moves: true },
  ],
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
// Die Sushi-Küche (siehe kitchen.js)
// ------------------------------------------------------------
buildKitchen(scene);

// ------------------------------------------------------------
// Gurken-Sushi Man (Gurken-Maki)
// ------------------------------------------------------------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
// Fester Zufall, damit die Reiskörner immer gleich aussehen
function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Deckel oben und unten: Nori-Rand, Reiskörner und ein Gurkenstück in der Mitte
function makeRiceTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const mid = size / 2;

  g.fillStyle = '#1c3a1a';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#fbfbf7';
  g.beginPath();
  g.arc(mid, mid, size * 0.45, 0, Math.PI * 2);
  g.fill();

  // Reiskörner
  const rnd = seededRandom(7);
  g.lineWidth = 3;
  for (let i = 0; i < 110; i++) {
    const a = rnd() * Math.PI * 2;
    const r = size * (0.08 + rnd() * 0.34);
    const x = mid + Math.cos(a) * r;
    const y = mid + Math.sin(a) * r;
    g.save();
    g.translate(x, y);
    g.rotate(rnd() * Math.PI);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#c9c9c0';
    g.beginPath();
    g.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.restore();
  }

  // Gurkenstück (wie ein Tortenstück, mit dunkelgrüner Schale oben)
  const wedge = (radius, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(mid, mid + radius * 0.55);
    g.arc(mid, mid + radius * 0.55, radius, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62);
    g.closePath();
    g.fill();
  };
  wedge(120, '#2f6b1f');
  wedge(104, '#8fd14f');
  g.fillStyle = '#d9f2a6';
  g.beginPath();
  g.ellipse(mid, mid - 10, 14, 20, 0, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Umhang mit Schrift (hier kann man die Buchstaben ändern)
const CAPE_TEXT = "G'/S";
function makeCapeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#d32f2f';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#8e1414';
  g.lineWidth = 14;
  g.strokeRect(0, 0, 256, 256);
  g.font = 'bold 100px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = '#5a0a0a';
  g.strokeText(CAPE_TEXT, 128, 118);
  g.fillStyle = '#ffd54f';
  g.fillText(CAPE_TEXT, 128, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Goldenes Essstäbchen mit Beschriftung
function makeChopstickTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 1024;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, '#b8860b');
  grad.addColorStop(0.5, '#ffe27a');
  grad.addColorStop(1, '#b8860b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 1024);
  g.save();
  g.translate(32, 512);
  g.rotate(Math.PI / 2);
  g.font = 'bold 40px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#6b4500';
  g.fillText('GOLDENES ESSSTÄBCHEN', 0, 0);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const RICE_TEXTURE = makeRiceTexture();
const CAPE_TEXTURE = makeCapeTexture();
const CHOPSTICK_TEXTURE = makeChopstickTexture();

// Dünner Stock von Punkt a nach Punkt b (für Arme, Beine, Fühler)
function stick(a, b, radius, material) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true;
  return m;
}

const LEG_HEIGHT = 0.45;
const BODY_HEIGHT = 1.0;
const BODY_RADIUS = 0.6;

// Baut Gurken-Sushi Man. Vorne ist +Z, seine rechte Hand ist bei -X.
function buildPlayer(targetScene) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const limbMat = mat(0x14290f);
  const bodyY = LEG_HEIGHT + BODY_HEIGHT / 2;

  // Körper: Nori außen, Reis und Gurke auf Deckel und Boden
  const noriMat = mat(0x1c3a1a, { roughness: 0.55 });
  const riceMat = new THREE.MeshStandardMaterial({ map: RICE_TEXTURE, roughness: 0.9 });
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(BODY_RADIUS, BODY_RADIUS, BODY_HEIGHT, 48),
    [noriMat, riceMat, riceMat]
  );
  torso.position.y = bodyY;
  torso.castShadow = true;
  body.add(torso);

  // Gesicht vorne: zwei Punktaugen und ein Lächeln
  const eyeWhite = mat(0xffffff, { roughness: 0.3 });
  const eyeBlack = mat(0x111111, { roughness: 0.2 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), eyeWhite);
    eye.position.set(side * 0.2, bodyY + 0.2, 0.55);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), eyeBlack);
    pupil.position.set(side * 0.2, bodyY + 0.2, 0.65);
    body.add(eye, pupil);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 20, Math.PI), mat(0xff8a80));
  smile.position.set(0, bodyY - 0.02, 0.6);
  smile.rotation.z = Math.PI;
  body.add(smile);

  const topY = LEG_HEIGHT + BODY_HEIGHT;

  // Beine: dünne Stöcke mit kleinen Füßen
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.3, LEG_HEIGHT, 0);
    hip.add(stick(new THREE.Vector3(0, 0, 0), new THREE.Vector3(side * 0.12, -LEG_HEIGHT + 0.05, 0), 0.035, limbMat));
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), limbMat);
    foot.scale.set(1, 0.6, 1.6);
    foot.position.set(side * 0.12, -LEG_HEIGHT + 0.05, 0.06);
    hip.add(foot);
    group.add(hip);
    legs.push(hip);
  }

  // Linker Arm (bei +X): angewinkelter Stockarm
  const shoulderL = new THREE.Vector3(BODY_RADIUS - 0.02, bodyY + 0.05, 0);
  const elbowL = new THREE.Vector3(BODY_RADIUS + 0.35, bodyY - 0.05, 0.05);
  const handL = new THREE.Vector3(BODY_RADIUS + 0.25, bodyY - 0.4, 0.15);
  body.add(stick(shoulderL, elbowL, 0.035, limbMat), stick(elbowL, handL, 0.035, limbMat));

  // Rechter Arm mit dem goldenen Essstäbchen. Der Drehpunkt ist die Schulter.
  const armPivot = new THREE.Group();
  armPivot.position.set(-BODY_RADIUS + 0.02, bodyY + 0.05, 0);
  armPivot.add(stick(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0.5), 0.035, limbMat));
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), limbMat);
  hand.position.z = 0.5;
  armPivot.add(hand);

  const chopstickHolder = new THREE.Group();
  chopstickHolder.position.z = 0.5;
  const gold = new THREE.MeshStandardMaterial({
    map: CHOPSTICK_TEXTURE, metalness: 0.5, roughness: 0.3, emissive: 0x5a3c00, emissiveIntensity: 0.35,
  });
  const chopstick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.8, 16), gold);
  chopstick.rotation.x = Math.PI / 2; // liegt entlang +Z, die Spitze zeigt nach vorne
  chopstick.position.z = 0.6;
  chopstick.castShadow = true;
  chopstickHolder.add(chopstick);
  armPivot.add(chopstickHolder);
  body.add(armPivot);

  // Umhang auf dem Rücken mit Schrift, flattert beim Laufen
  const capeW = 1.15, capeH = 0.85;
  const capeGeo = new THREE.PlaneGeometry(capeW, capeH, 12, 16);
  capeGeo.rotateY(Math.PI); // Vorderseite zeigt nach hinten, damit man die Schrift von hinten lesen kann
  const capeBase = capeGeo.attributes.position.array.slice();
  const cape = new THREE.Mesh(capeGeo, new THREE.MeshStandardMaterial({
    map: CAPE_TEXTURE, side: THREE.DoubleSide, roughness: 0.8,
  }));
  cape.position.y = topY - 0.05 - capeH / 2;
  cape.castShadow = true;
  body.add(cape);

  if (targetScene) targetScene.add(group);
  return { group, body, armPivot, chopstickHolder, legs, cape, capeBase, capeH };
}

// Lässt den Umhang wehen. flutter: 0 = steht still, 1 = rennt
function updateCape(p, time, flutter) {
  const pos = p.cape.geometry.attributes.position;
  const base = p.capeBase;
  const R = BODY_RADIUS + 0.06;
  for (let i = 0; i < pos.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const down = THREE.MathUtils.clamp((p.capeH / 2 - y) / p.capeH, 0, 1); // 0 oben, 1 unten
    const hug = -Math.sqrt(Math.max(0.0001, R * R - x * x * 0.8));
    const flare = Math.pow(down, 1.4) * (0.12 + flutter * 0.55);
    const wave = Math.sin(time * (4 + flutter * 6) + y * 5 + x * 3) * (0.03 + flutter * 0.07) * down;
    pos.setXYZ(i, x * (1 + down * 0.25), y + flare * 0.35 * flutter, hug - flare + wave);
  }
  pos.needsUpdate = true;
  p.cape.geometry.computeVertexNormals();
}

// Ruhehaltung: Arm zur Seite, Essstäbchen senkrecht nach oben (wie in der Zeichnung)
function restPose(p) {
  p.armPivot.rotation.set(0.25, -1.25, 0, 'YXZ');
  p.chopstickHolder.rotation.set(-Math.PI / 2 - 0.25, 0, 0);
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

  // Materialien, die bei einem Treffer weiß aufblitzen
  const flashMats = [];
  body.traverse((o) => {
    if (o.isMesh && o.material !== pitMat && !flashMats.includes(o.material)) flashMats.push(o.material);
  });

  return {
    group, body, pit, pitMat, hpBar, hpFill, flashMats,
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
  bonus: () => { beep(523, 0.1, 'sine', 0.1); setTimeout(() => beep(784, 0.1, 'sine', 0.1), 90); setTimeout(() => beep(1047, 0.1, 'sine', 0.1), 180); setTimeout(() => beep(1568, 0.3, 'sine', 0.1), 270); },
  thud: () => beep(120, 0.25, 'square', 0.12, 50),
  alarm: () => { beep(440, 0.15, 'square', 0.07); setTimeout(() => beep(330, 0.15, 'square', 0.07), 180); setTimeout(() => beep(440, 0.15, 'square', 0.07), 360); },
  portal: () => { for (let i = 0; i < 6; i++) setTimeout(() => beep(400 + i * 120, 0.15, 'sine', 0.08), i * 80); },
  roar: () => beep(90, 0.7, 'sawtooth', 0.14, 45),
  throwIt: () => beep(300, 0.3, 'triangle', 0.1, 700),
  slam: () => { beep(70, 0.5, 'square', 0.18, 30); beep(140, 0.3, 'sawtooth', 0.08, 40); },
  heal: () => { beep(660, 0.12, 'sine', 0.1); setTimeout(() => beep(880, 0.12, 'sine', 0.1), 110); setTimeout(() => beep(1320, 0.25, 'sine', 0.1), 220); },
  win: () => { beep(523, 0.15, 'square', 0.06); setTimeout(() => beep(659, 0.15, 'square', 0.06), 150); setTimeout(() => beep(784, 0.3, 'square', 0.06), 300); },
};

// ------------------------------------------------------------
// Hilfsfunktionen für Kollisionen und Sichtlinie
// ------------------------------------------------------------

// Wo sind wir gerade? In der Küche oder auf dem Dach?
function area() {
  if (game.level === 'roof') return { cx: ROOF.x, cz: ROOF.z, half: ROOF.half - 0.2, obstacles: ROOF_OBSTACLES };
  return { cx: 0, cz: 0, half: HALF, obstacles: PILLARS };
}

// Schiebt einen Kreis (x, z, Radius) aus Wänden und Säulen heraus
function resolveCollisions(pos, radius) {
  const ar = area();
  const limit = ar.half - 0.2 - radius;
  pos.x = THREE.MathUtils.clamp(pos.x, ar.cx - limit, ar.cx + limit);
  pos.z = THREE.MathUtils.clamp(pos.z, ar.cz - limit, ar.cz + limit);
  // Große Kerne, die der Boss in den Boden gerammt hat
  for (const bp of game.bigPits) {
    if (bp.state !== 'stuck') continue;
    const dx = pos.x - bp.x, dz = pos.z - bp.z;
    const d = Math.hypot(dx, dz);
    const minD = 1.1 + radius;
    if (d < minD && d > 0.0001) {
      pos.x = bp.x + (dx / d) * minD;
      pos.z = bp.z + (dz / d) * minD;
    }
  }
  for (const p of ar.obstacles) {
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
  return !area().obstacles.some((p) => p.blocksSight !== false && segmentHitsBox(ax, az, bx, bz, p));
}

function pointInPillar(x, z) {
  return area().obstacles.some((p) => p.blocksSight !== false && Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2);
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
function heartSvg(kind, gold = false) {
  const color = gold ? '#ffc629' : '#e53935';
  const id = gold ? 'halfGold' : 'halfHeart';
  const fill = kind === 'full' ? color : kind === 'half' ? `url(#${id})` : '#dddddd';
  const stroke = gold ? '#8a5a00' : '#7a1010';
  return `<svg viewBox="0 0 24 24"${gold ? ' class="gold"' : ''}><defs><linearGradient id="${id}">` +
    `<stop offset="50%" stop-color="${color}"/><stop offset="50%" stop-color="#dddddd" stop-opacity="${gold ? 0 : 1}"/></linearGradient></defs>` +
    `<path d="${HEART_PATH}" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/></svg>`;
}

function updateHud() {
  let html = '';
  for (let i = 0; i < SETTINGS.maxHealth / 2; i++) {
    const left = game.health - i * 2;
    html += heartSvg(left >= 2 ? 'full' : left === 1 ? 'half' : 'empty');
  }
  // Goldenes Extra-Herz (von einem Sojasoßenpäckchen bei vollen Herzen)
  if (game.bonus > 0) html += heartSvg(game.bonus >= 2 ? 'full' : 'half', true);
  heartsEl.innerHTML = html;
  const alive = game.avocados.filter((a) => a.alive).length;
  if (game.level === 'roof') {
    enemiesEl.textContent = alive > 0 ? `Dach  ·  Endboss + ${alive} kleine Avocado${alive > 1 ? 's' : ''}` : 'Dach  ·  Endboss';
  } else if (game.portalOpen) {
    enemiesEl.textContent = 'Alle besiegt! Ab in den Kühlschrank!';
  } else {
    enemiesEl.textContent = `Welle ${game.wave + 1}/${AVOCADO_WAVES.length}  ·  🥑 Avocados übrig: ${alive}`;
  }
  const bar = document.getElementById('bossbar');
  if (game.boss) {
    bar.classList.add('show');
    bar.querySelector('.fill').style.width = `${(100 * game.boss.hp) / SETTINGS.bossHealth}%`;
    bar.classList.toggle('angry', game.boss.angry);
  } else {
    bar.classList.remove('show');
  }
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
const player = buildPlayer(scene);

const game = {
  state: 'start', // start, playing, gameover, won
  health: SETTINGS.maxHealth,
  bonus: 0, // Extra-Herz in halben Herzen: 2 = ganzes Extra-Herz, 1 = halbes, 0 = keins
  invulnerable: 0,
  heading: PLAYER_START.heading,
  targetHeading: PLAYER_START.heading,
  camYaw: PLAYER_START.heading,
  camHeight: 4.6,  // Kamerahöhe (rechter Stick hoch/runter)
  freeCam: false,  // true = Kamera wird mit dem rechten Stick gesteuert und folgt nicht automatisch
  swingTimer: 0,
  swingCooldown: 0,
  swingHits: new Set(),
  avocados: [],
  wave: 0,
  nextWaveTimer: 0,
  pits: [],
  soys: [],
  particles: [],
  level: 'kitchen',      // 'kitchen' oder 'roof'
  checkpoint: 'kitchen', // nach Game Over auf dem Dach geht es beim Boss weiter
  portalOpen: false,
  teleport: 0,
  boss: null,
  bigPits: [],
  shake: 0,
  player,
};
window.game = game; // praktisch zum Ausprobieren in der Browser-Konsole

function clearLevel() {
  for (const a of game.avocados) {
    scene.remove(a.group);
    scene.remove(a.hpBar);
    if (a.shadow) scene.remove(a.shadow);
  }
  for (const p of game.pits) scene.remove(p.mesh);
  for (const p of game.particles) scene.remove(p.mesh);
  for (const p of game.soys) {
    scene.remove(p.group);
    scene.remove(p.ring);
  }
  for (const bp of game.bigPits) removeBigPit(bp);
  if (game.boss) {
    scene.remove(game.boss.group);
    for (const m of game.boss.extra) scene.remove(m);
  }
  game.avocados = [];
  game.pits = [];
  game.particles = [];
  game.soys = [];
  game.bigPits = [];
  game.boss = null;
}

function resetGame() {
  clearLevel();
  game.health = SETTINGS.maxHealth;
  game.bonus = 0;
  game.invulnerable = 0;
  game.swingTimer = 0;
  game.swingCooldown = 0;
  game.nextWaveTimer = 0;
  game.teleport = 0;
  player.group.visible = true;
  restPose(player);
  updateCape(player, 0, 0);
  if (game.checkpoint === 'roof') {
    startRoof();
  } else {
    setLevel('kitchen');
    game.portalOpen = false;
    setPortalVisible(false);
    placePlayer(PLAYER_START);
    game.wave = 0;
    for (const s of AVOCADO_WAVES[0]) game.avocados.push(buildAvocado(s.x, s.z));
    for (const s of SOY_SPAWNS) game.soys.push(buildSoyPacket(s.x, s.z));
  }
  snapCamera();
  updateHud();
}

function placePlayer(start) {
  player.group.position.set(start.x, 0, start.z);
  game.heading = start.heading;
  game.targetHeading = start.heading;
  game.camYaw = start.heading;
  game.freeCam = false;
}

// ------------------------------------------------------------
// Tastatur
// ------------------------------------------------------------
const keys = {};

// Gemeinsame Aktionen für Tastatur und Controller
function pressStart() {
  if (game.state === 'playing' || overlayEl.classList.contains('hidden')) return false;
  if (game.state !== 'gameover') game.checkpoint = 'kitchen'; // neues Spiel beginnt in der Küche
  resetGame();
  game.state = 'playing';
  overlayEl.classList.add('hidden');
  return true;
}
function canAct() {
  return game.state === 'playing' && game.teleport <= 0; // während des Teleports keine Eingaben
}
// Links oder rechts antippen (ohne hoch): eine Vierteldrehung zu dieser Seite
function pressTurn(side) {
  if (!canAct() || held('ArrowUp')) return;
  game.targetHeading += side * Math.PI / 2;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;

  const startKey = e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space';
  if (startKey && !e.repeat && pressStart()) return;
  if (!canAct() || e.repeat) return;
  if (e.code === 'Space') {
    // In der Nähe eines Sojasoßenpäckchens: aufsammeln statt schlagen
    if (!tryCollectSoy()) startSwing();
  }
  if (e.code === 'ArrowLeft') pressTurn(1);
  if (e.code === 'ArrowRight') pressTurn(-1);
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});

// ------------------------------------------------------------
// Xbox-Controller (Gamepad), zusätzlich zur Tastatur
//   Steuerkreuz = wie die Pfeiltasten
//   linker Stick = laufen in die Richtung, in die man drückt (von der Kamera aus gesehen)
//   rechter Stick = Kamera drehen (links/rechts) und nach oben/unten schauen (hoch/runter)
//   X = mit dem Essstäbchen schlagen
//   B = Sojasoßenpäckchen aufsammeln
//   A oder Start = Spiel starten / nochmal spielen
// Der Browser meldet den Controller erst, nachdem einmal eine Taste darauf gedrückt wurde.
// ------------------------------------------------------------
const PAD = { A: 0, B: 1, X: 2, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const STICK_DEADZONE = 0.25;
const leftStick = { x: 0, y: 0 }; // linker Stick (nach Abzug der Totzone)
const padKeys = {};   // Pfeiltasten, die gerade vom Controller gedrückt werden
let padPrev = {};     // welche Tasten im letzten Bild gedrückt waren
let padConnected = false;

function held(code) {
  return !!(keys[code] || padKeys[code]);
}

function deadzone(v) {
  if (Math.abs(v) < STICK_DEADZONE) return 0;
  return Math.sign(v) * (Math.abs(v) - STICK_DEADZONE) / (1 - STICK_DEADZONE);
}

function pollGamepad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const p of pads) if (p && p.connected) { gp = p; break; }
  padConnected = !!gp;
  if (!gp) {
    for (const k in padKeys) padKeys[k] = false;
    leftStick.x = leftStick.y = 0;
    padPrev = {};
    return;
  }
  const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  leftStick.x = deadzone(gp.axes[0] || 0);
  leftStick.y = deadzone(gp.axes[1] || 0);
  const rx = deadzone(gp.axes[2] || 0);
  const ry = deadzone(gp.axes[3] || 0);
  if (leftStick.x || leftStick.y || rx || ry) game.freeCam = true; // Sticks: Kamera bleibt, wo man sie hindreht
  if (canAct()) {
    game.camYaw -= rx * SETTINGS.camStickTurn * dt;
    game.camHeight = THREE.MathUtils.clamp(game.camHeight + ry * SETTINGS.camStickTilt * dt,
      SETTINGS.camHeightMin, SETTINGS.camHeightMax);
  }
  const now = {
    ArrowUp: btn(PAD.UP),
    ArrowDown: btn(PAD.DOWN),
    ArrowLeft: btn(PAD.LEFT),
    ArrowRight: btn(PAD.RIGHT),
    A: btn(PAD.A), B: btn(PAD.B), X: btn(PAD.X), Start: btn(PAD.START),
  };
  const pressed = (k) => now[k] && !padPrev[k]; // gerade eben neu gedrückt

  padKeys.ArrowUp = now.ArrowUp;
  padKeys.ArrowDown = now.ArrowDown;
  padKeys.ArrowLeft = now.ArrowLeft;
  padKeys.ArrowRight = now.ArrowRight;

  if (pressed('A') || pressed('Start')) pressStart();
  else if (canAct()) {
    if (pressed('X')) startSwing();
    if (pressed('B')) tryCollectSoy();
    if (pressed('ArrowLeft')) pressTurn(1);
    if (pressed('ArrowRight')) pressTurn(-1);
  }
  padPrev = now;
}

// ------------------------------------------------------------
// Spieler: Laufen, Drehen, Kämpfen
// ------------------------------------------------------------
function startSwing() {
  if (game.swingCooldown > 0) return;
  game.swingTimer = SETTINGS.swingTime;
  game.swingCooldown = SETTINGS.swingCooldown;
  game.swingHits = new Set();
  sounds.swing();
}

// Halbkreis auf dem Boden, der beim Schlag kurz aufleuchtet
const swingArc = new THREE.Mesh(
  new THREE.RingGeometry(0.7, SETTINGS.chopstickReach, 32, 1, Math.PI, Math.PI),
  new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0, depthWrite: false })
);
swingArc.rotation.x = -Math.PI / 2;
swingArc.position.y = 0.03;
player.group.add(swingArc);

function updatePlayer(dt) {
  // Steuerung (die Kamera schwenkt immer hinter ihn):
  //   hoch           = vorwärts laufen
  //   runter         = rückwärts laufen (er schaut weiter nach vorne)
  //   links/rechts   = er dreht sich um 90 Grad zu der Seite und läuft dorthin
  //   hoch + links/rechts = vorwärts laufen und dabei eine Kurve gehen
  const side = (held('ArrowLeft') ? 1 : 0) - (held('ArrowRight') ? 1 : 0); // +1 links, -1 rechts
  if (held('ArrowUp') && side !== 0) game.targetHeading += side * SETTINGS.curveSpeed * dt;

  let move = 0;
  if (held('ArrowUp') || side !== 0) move = 1;
  if (held('ArrowDown') && !held('ArrowUp')) move = -SETTINGS.backwardFactor;
  // Pfeiltasten oder Steuerkreuz: Kamera schwenkt wieder automatisch hinter ihn
  if (move !== 0) game.freeCam = false;

  // Linker Stick: in die gedrückte Richtung laufen (von der Kamera aus gesehen), er dreht sich dorthin
  let moveDir = null;
  const push = Math.min(1, Math.hypot(leftStick.x, leftStick.y));
  if (move === 0 && push > 0) {
    const want = game.camYaw + Math.atan2(-leftStick.x, -leftStick.y);
    game.targetHeading = game.heading + angleDiff(want, game.heading);
    moveDir = want;
    move = push;
  }

  // Sanft zur Zielrichtung drehen
  const diff = angleDiff(game.targetHeading, game.heading);
  const step = SETTINGS.playerTurnSpeed * dt;
  game.heading += THREE.MathUtils.clamp(diff, -step, step);

  const pos = player.group.position;
  if (move !== 0) {
    const dir = moveDir ?? game.heading;
    pos.x += Math.sin(dir) * move * SETTINGS.playerSpeed * dt;
    pos.z += Math.cos(dir) * move * SETTINGS.playerSpeed * dt;
  }
  resolveCollisions(pos, SETTINGS.playerRadius);

  // Nicht durch Avocados hindurchlaufen
  for (const a of game.avocados) {
    if (!a.alive || a.falling) continue;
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
  player.body.position.y = move !== 0 ? Math.abs(Math.sin(t * 12)) * 0.08 : 0;
  player.body.rotation.z = move !== 0 ? Math.sin(t * 12) * 0.05 : 0;
  player.legs[0].rotation.x = move !== 0 ? Math.sin(t * 12) * 0.6 : 0;
  player.legs[1].rotation.x = move !== 0 ? -Math.sin(t * 12) * 0.6 : 0;
  game.flutter = THREE.MathUtils.lerp(game.flutter || 0, move !== 0 ? 1 : 0, 1 - Math.exp(-4 * dt));
  updateCape(player, t, game.flutter);

  // Blinken, wenn man gerade getroffen wurde
  if (game.invulnerable > 0) {
    game.invulnerable -= dt;
    player.group.visible = Math.floor(game.invulnerable * 12) % 2 === 0;
  } else {
    player.group.visible = true;
  }

  // Essstäbchen-Schlag: ein halber Kreis (180 Grad) von rechts nach links vor dem Körper
  game.swingCooldown = Math.max(0, game.swingCooldown - dt);

  if (game.swingTimer > 0) {
    game.swingTimer -= dt;
    const p = 1 - Math.max(0, game.swingTimer) / SETTINGS.swingTime; // 0 bis 1
    const angle = THREE.MathUtils.lerp(-Math.PI / 2, Math.PI / 2, p);
    player.armPivot.rotation.set(0.15, angle, 0, 'YXZ');
    player.chopstickHolder.rotation.set(-0.15, 0, 0);
    swingArc.material.opacity = 0.45 * Math.sin(p * Math.PI);
    checkChopstickHit(angle);
  } else {
    swingArc.material.opacity = 0;
    restPose(player);
  }
}

// Trifft jede Avocado im Halbkreis vor dem Körper, sobald das Stäbchen bei ihr vorbeikommt
function checkChopstickHit(stickAngle) {
  const pos = player.group.position;
  const boss = game.boss;
  if (boss && boss.alive && !game.swingHits.has(boss)) {
    const dx = boss.group.position.x - pos.x;
    const dz = boss.group.position.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const angle = angleDiff(Math.atan2(dx, dz), game.heading);
    if (dist < SETTINGS.chopstickReach + 1.1 && Math.abs(angle) < Math.PI / 2 + 0.5 && angle <= stickAngle + 0.5) {
      game.swingHits.add(boss);
      damageBoss(SETTINGS.chopstickDamage);
    }
  }
  for (const a of game.avocados) {
    if (!a.alive || a.falling || game.swingHits.has(a)) continue;
    const dx = a.group.position.x - pos.x;
    const dz = a.group.position.z - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > SETTINGS.chopstickReach) continue;
    // Winkel der Avocado: 0 = genau vorne, -90 Grad = rechts, +90 Grad = links
    const angle = angleDiff(Math.atan2(dx, dz), game.heading);
    const tolerance = dist < 1.6 ? 0.5 : 0.25; // ganz nah: etwas großzügiger
    if (angle < -Math.PI / 2 - tolerance || angle > Math.PI / 2 + tolerance) continue; // hinter ihm
    if (angle > stickAngle + tolerance) continue; // Stäbchen ist noch nicht dort
    game.swingHits.add(a);
    damageAvocado(a, SETTINGS.chopstickDamage, new THREE.Vector3(dx, 0, dz).normalize());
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
    if (game.avocados.every((x) => !x.alive) && game.wave < AVOCADO_WAVES.length - 1) {
      // Nächste Welle ankündigen, sie fällt gleich von der Decke
      game.nextWaveTimer = SETTINGS.waveDelay;
      const next = AVOCADO_WAVES[game.wave + 1];
      const walkers = next.some((s) => s.moves);
      showBanner(walkers
        ? `Achtung! ${next.length} Avocados fallen von der Decke, und die laufen herum!`
        : `Achtung! ${next.length} Avocados fallen von der Decke!`);
      sounds.alarm();
    } else if (game.level === 'kitchen' && game.avocados.every((x) => !x.alive)) {
      // Alle Wellen besiegt: der Kühlschrank wird zum Teleporter aufs Dach
      game.portalOpen = true;
      setPortalVisible(true);
      showBanner('Der Kühlschrank leuchtet! Lauf hinein!');
      sounds.portal();
      updateHud();
    }
  }
}

// Die nächste Welle: Avocados fallen von der Decke, ein Schatten am Boden zeigt, wo sie landen
function spawnWave(index) {
  game.wave = index;
  for (const s of AVOCADO_WAVES[index]) {
    const a = buildAvocado(s.x, s.z);
    a.moves = !!s.moves;
    a.falling = true;
    a.vy = -2 - Math.random() * 3; // nicht alle gleichzeitig
    a.group.position.y = SETTINGS.dropHeight + Math.random() * 4;
    a.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.15, depthWrite: false })
    );
    a.shadow.rotation.x = -Math.PI / 2;
    a.shadow.position.set(s.x, 0.04, s.z);
    scene.add(a.shadow);
    game.avocados.push(a);
  }
  updateHud();
}

// Ein zufälliger freier Punkt in der Küche (nicht in Theken, Herd usw.)
function randomWalkTarget() {
  for (let i = 0; i < 30; i++) {
    const ar = area();
    const x = ar.cx + (Math.random() * 2 - 1) * (ar.half - 3);
    const z = ar.cz + (Math.random() * 2 - 1) * (ar.half - 3);
    const free = ar.obstacles.every((p) => Math.abs(x - p.x) > p.w / 2 + 1.2 || Math.abs(z - p.z) > p.d / 2 + 1.2);
    if (free) return { x, z };
  }
  return { x: 0, z: 0 };
}

// Avocados sollen nicht ineinander laufen
function separateFromOthers(a) {
  for (const o of game.avocados) {
    if (o === a || !o.alive || o.falling) continue;
    const dx = a.group.position.x - o.group.position.x;
    const dz = a.group.position.z - o.group.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.5 && d > 0.001) {
      a.group.position.x = o.group.position.x + (dx / d) * 1.5;
      a.group.position.z = o.group.position.z + (dz / d) * 1.5;
    }
  }
}

function landAvocado(a, hurts = false) {
  a.falling = false;
  a.group.position.y = 0;
  a.landTimer = 0.35;
  a.sightTimer = 0;
  scene.remove(a.shadow);
  a.shadow = null;
  sounds.thud();
  spawnParticles(a.group.position.clone().setY(0.2), 0xd7b98e, 12);
  // Wer darunter steht, wird zur Seite geschubst
  const pos = player.group.position;
  const dx = pos.x - a.group.position.x;
  const dz = pos.z - a.group.position.z;
  const d = Math.hypot(dx, dz);
  if (d < 1.5) {
    if (hurts) hurtPlayer(); // die geworfene halbe Avocado trifft Dich
    const nx = d > 0.01 ? dx / d : 1;
    const nz = d > 0.01 ? dz / d : 0;
    pos.x = a.group.position.x + nx * 1.6;
    pos.z = a.group.position.z + nz * 1.6;
    resolveCollisions(pos, SETTINGS.playerRadius);
  }
}

const bannerEl = document.getElementById('banner');
let bannerTimeout = null;
function showBanner(text) {
  bannerEl.textContent = text;
  bannerEl.classList.add('show');
  clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => bannerEl.classList.remove('show'), 2800);
}

function updateWaves(dt) {
  if (game.state !== 'playing' || game.nextWaveTimer <= 0) return;
  game.nextWaveTimer -= dt;
  if (game.nextWaveTimer <= 0) spawnWave(game.wave + 1);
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

    // Von der Decke fallen
    if (a.falling && a.thrown) {
      updateThrown(a, dt);
      continue;
    }
    if (a.falling) {
      a.vy -= 25 * dt;
      apos.y = Math.max(0, apos.y + a.vy * dt);
      a.group.rotation.y += dt * 6;
      const k = 1 - apos.y / SETTINGS.dropHeight; // 0 oben, 1 am Boden
      a.shadow.scale.setScalar(0.4 + k * 0.8);
      a.shadow.material.opacity = 0.15 + k * 0.4;
      a.hpBar.position.set(apos.x, 2.6 + apos.y, apos.z);
      a.hpBar.quaternion.copy(camera.quaternion);
      if (apos.y <= 0) landAvocado(a);
      continue;
    }
    if (a.landTimer > 0) {
      a.landTimer -= dt;
      const q = Math.max(0, a.landTimer) / 0.35;
      a.group.scale.set(1 + q * 0.35, 1 - q * 0.45, 1 + q * 0.35);
      if (a.landTimer <= 0) a.group.scale.setScalar(1);
    }

    // Lauf-Avocados: hüpfen zu zufälligen Zielen durch die Küche.
    // Kurz bevor sie schießen, bleiben sie stehen (so sieht man den Schuss kommen).
    if (a.moves && a.landTimer <= 0) {
      const aboutToShoot = a.sightTimer > SETTINGS.avocadoChargeTime - 0.7;
      if (!a.walkTarget || a.walkTimer <= 0) {
        a.walkTarget = randomWalkTarget();
        a.walkTimer = 4 + Math.random() * 3;
      }
      a.walkTimer -= dt;
      const wx = a.walkTarget.x - apos.x;
      const wz = a.walkTarget.z - apos.z;
      const wd = Math.hypot(wx, wz);
      if (wd < 0.5) {
        a.walkTarget = null;
      } else if (!aboutToShoot) {
        const before = apos.clone();
        apos.x += (wx / wd) * SETTINGS.avocadoWalkSpeed * dt;
        apos.z += (wz / wd) * SETTINGS.avocadoWalkSpeed * dt;
        resolveCollisions(apos, 0.75);
        separateFromOthers(a);
        // Steckt fest (z.B. an einer Theke)? Dann neues Ziel suchen
        if (before.distanceTo(apos) < SETTINGS.avocadoWalkSpeed * dt * 0.3) a.walkTimer = 0;
        a.hop = (a.hop || 0) + dt * 9;
      }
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
    a.body.position.y = 1.05 + Math.sin(t * 2 + a.bobOffset) * 0.05 + (a.moves ? Math.abs(Math.sin(a.hop || 0)) * 0.25 : 0);

    // Weiß aufblitzen bei Treffer
    if (a.flashTimer > 0) {
      a.flashTimer -= dt;
      a.body.scale.setScalar(1 + a.flashTimer * 0.8);
      for (const m of a.flashMats) m.emissive.setScalar(Math.max(0, a.flashTimer) * 4);
    } else {
      a.body.scale.setScalar(1);
      for (const m of a.flashMats) m.emissive.setScalar(0);
    }

    // Lebensbalken
    a.hpBar.position.set(apos.x, 2.6 + apos.y, apos.z);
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
  const target = player.group.position.clone().setY(0.95);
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
    const ar = area();
    const out = Math.abs(m.x - ar.cx) > ar.half - 0.3 || Math.abs(m.z - ar.cz) > ar.half - 0.3 || m.y < 0.1;
    if (out || pointInPillar(m.x, m.z)) {
      p.life = 0;
      spawnParticles(m.clone(), 0x7a4a21, 6);
      continue;
    }

    const playerCenter = new THREE.Vector3(ppos.x, 0.95, ppos.z);
    if (game.state === 'playing' && m.distanceTo(playerCenter) < 0.9) {
      p.life = 0;
      hurtPlayer();
    }
  }
  game.pits = game.pits.filter((p) => {
    if (p.life <= 0) scene.remove(p.mesh);
    return p.life > 0;
  });
}

// ------------------------------------------------------------
// Sojasoßenpäckchen: aufsammeln mit der Leertaste, füllt alle Herzen wieder auf
// ------------------------------------------------------------
function makeSoyLabel() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#3e1f0d';
  g.fillRect(0, 0, 128, 160);
  // Gezackter Rand oben und unten wie bei einem echten Päckchen
  g.fillStyle = '#c62828';
  g.fillRect(0, 0, 128, 18);
  g.fillRect(0, 142, 128, 18);
  g.fillStyle = '#fff8e1';
  g.beginPath();
  g.ellipse(64, 80, 50, 34, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c62828';
  g.font = 'bold 30px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SOJA', 64, 72);
  g.font = 'bold 15px Arial, sans-serif';
  g.fillStyle = '#3e1f0d';
  g.fillText('SOSSE', 64, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const SOY_LABEL = makeSoyLabel();

function buildSoyPacket(x, z) {
  const group = new THREE.Group();
  const side = mat(0x3e1f0d, { roughness: 0.3 });
  const face = new THREE.MeshStandardMaterial({ map: SOY_LABEL, roughness: 0.35, emissive: 0x331100, emissiveIntensity: 0.3 });
  // Materialien: rechts, links, oben, unten, vorne, hinten
  const packet = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.88, 0.12), [side, side, side, side, face, face]);
  packet.castShadow = true;
  group.add(packet);
  group.position.set(x, 0.9, z);
  scene.add(group);

  // Leuchtender Ring am Boden, damit man die Päckchen gut findet
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.75, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.6, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.03, z);
  scene.add(ring);

  return { group, ring, x, z, collected: false, phase: Math.random() * 10 };
}

function nearestSoy() {
  const pos = player.group.position;
  let best = null;
  let bestD = SETTINGS.soyPickupRadius;
  for (const p of game.soys) {
    if (p.collected) continue;
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

function tryCollectSoy() {
  const p = nearestSoy();
  if (!p) return false;
  const full = game.health >= SETTINGS.maxHealth;
  if (full && game.bonus >= 2) return false; // Extra-Herz ist schon voll
  p.collected = true;
  scene.remove(p.group);
  scene.remove(p.ring);
  if (full) {
    // Herzen schon voll: es gibt ein goldenes Extra-Herz (hält 2 Avocado-Treffer aus)
    game.bonus = 2;
    sounds.bonus();
    spawnParticles(new THREE.Vector3(p.x, 0.9, p.z), 0xffc629, 20);
  } else {
    game.health = SETTINGS.maxHealth;
    sounds.heal();
    spawnParticles(new THREE.Vector3(p.x, 0.9, p.z), 0xe53935, 16);
  }
  updateHud();
  return true;
}

const promptEl = document.getElementById('prompt');
function updateSoys(dt) {
  const t = performance.now() / 1000;
  for (const p of game.soys) {
    if (p.collected) continue;
    p.group.rotation.y += dt * 1.8;
    p.group.position.y = 0.9 + Math.sin(t * 2.5 + p.phase) * 0.12;
    p.ring.material.opacity = 0.35 + Math.sin(t * 4 + p.phase) * 0.25;
  }
  // Hinweis unten am Bildschirm, wenn man nah genug ist
  const near = game.state === 'playing' ? nearestSoy() : null;
  if (near) {
    if (game.health < SETTINGS.maxHealth) promptEl.textContent = `${padConnected ? 'B' : 'Leertaste'}: Sojasoße nehmen (volle Herzen!)`;
    else if (game.bonus < 2) promptEl.textContent = `${padConnected ? 'B' : 'Leertaste'}: Sojasoße nehmen (goldenes Extra-Herz!)`;
    else promptEl.textContent = 'Du hast schon ein Extra-Herz. Heb sie Dir für später auf!';
    promptEl.classList.add('show');
  } else {
    promptEl.classList.remove('show');
  }
}

function hurtPlayer() {
  if (game.invulnerable > 0) return;
  // Zuerst geht das goldene Extra-Herz kaputt, dann die normalen Herzen
  if (game.bonus > 0) game.bonus = Math.max(0, game.bonus - SETTINGS.pitDamage);
  else game.health = Math.max(0, game.health - SETTINGS.pitDamage);
  game.invulnerable = SETTINGS.invulnerableTime;
  sounds.hurt();
  flashEl.style.opacity = '1';
  setTimeout(() => (flashEl.style.opacity = '0'), 120);
  spawnParticles(player.group.position.clone().setY(0.95), 0xffffff, 10);
  updateHud();
  if (game.health <= 0) {
    game.state = 'gameover';
    player.group.visible = false;
    spawnParticles(player.group.position.clone().setY(0.95), 0x7cc242, 25);
    if (game.checkpoint === 'roof') {
      setTimeout(() => showOverlay('Game Over', 'Der Avocado-Boss hat Gurken-Sushi Man erwischt.',
        'Drücke <kbd>Enter</kbd> (Controller: <kbd>A</kbd>), um es nochmal gegen den Boss zu versuchen'), 800);
    } else {
      setTimeout(() => showOverlay('Game Over', 'Die Avocados haben Gurken-Sushi Man erwischt.',
        'Drücke <kbd>Enter</kbd> (Controller: <kbd>A</kbd>) zum Neustart'), 800);
    }
  }
}

game.hurtPlayer = hurtPlayer; // zum Ausprobieren in der Browser-Konsole
game.damageAvocado = damageAvocado;

// ------------------------------------------------------------
// Kühlschrank-Teleporter: nach der letzten Welle geht es durch den Kühlschrank aufs Dach
// ------------------------------------------------------------
const roofRoot = buildRoof(scene);
scene.add(sun.target);
let kitchenBackground = null;

const fridgeObs = OBSTACLES.find((o) => o.type === 'fridge');
const PORTAL = { x: fridgeObs.x, z: fridgeObs.z + fridgeObs.d / 2 + 0.7 };
const portalGroup = new THREE.Group();
const portalDoor = new THREE.Mesh(
  new THREE.PlaneGeometry(fridgeObs.w - 0.1, 2.9),
  new THREE.MeshBasicMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
);
portalDoor.position.set(fridgeObs.x, 1.5, fridgeObs.z + fridgeObs.d / 2 + 0.03);
const portalRing = new THREE.Mesh(
  new THREE.RingGeometry(0.7, 1.0, 32),
  new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.8, depthWrite: false })
);
portalRing.rotation.x = -Math.PI / 2;
portalRing.position.set(PORTAL.x, 0.04, PORTAL.z);
const portalLight = new THREE.PointLight(0x80deea, 30, 8, 2);
portalLight.position.set(PORTAL.x, 1.5, PORTAL.z + 0.5);
portalGroup.add(portalDoor, portalRing, portalLight);
scene.add(portalGroup);
portalGroup.visible = false;

const whiteoutEl = document.getElementById('whiteout');

function setPortalVisible(v) {
  portalGroup.visible = v;
}

function setLevel(level) {
  if (!kitchenBackground) kitchenBackground = scene.background;
  game.level = level;
  if (level === 'roof') {
    scene.background = new THREE.Color(SKY_COLOR);
    sun.position.set(ROOF.x + 8, 18, ROOF.z + 10);
    sun.target.position.set(ROOF.x, 0, ROOF.z);
  } else {
    scene.background = kitchenBackground;
    sun.position.set(8, 18, 10);
    sun.target.position.set(0, 0, 0);
  }
}

function updatePortal(dt) {
  const t = performance.now() / 1000;
  if (portalGroup.visible) {
    portalDoor.material.opacity = 0.55 + Math.sin(t * 5) * 0.25;
    portalRing.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
  }
  if (game.teleport > 0) {
    game.teleport -= dt;
    player.group.rotation.y += dt * 20; // wirbelt herum
    if (!game.teleportDone && game.teleport < 0.6) {
      game.teleportDone = true;
      game.checkpoint = 'roof';
      startRoof();
      snapCamera();
    }
    if (game.teleport <= 0) whiteoutEl.classList.remove('show');
    return;
  }
  if (!game.portalOpen || game.state !== 'playing' || game.level !== 'kitchen') return;
  const pos = player.group.position;
  if (Math.hypot(pos.x - PORTAL.x, pos.z - PORTAL.z) < 1.3) {
    game.teleport = 1.2;
    game.teleportDone = false;
    whiteoutEl.classList.add('show');
    sounds.portal();
  }
}

// Das Dach mit dem Avocado-Boss aufbauen (Herzen bleiben, wie sie sind)
function startRoof() {
  clearLevel();
  setLevel('roof');
  game.portalOpen = false;
  setPortalVisible(false);
  placePlayer(ROOF_PLAYER_START);
  game.boss = buildBoss(ROOF_BOSS_START.x, ROOF_BOSS_START.z);
  for (const s of ROOF_SOY_SPAWNS) game.soys.push(buildSoyPacket(s.x, s.z));
  showBanner('Der Avocado-Boss! Besiege ihn mit Deinem goldenen Essstäbchen!');
  sounds.roar();
  updateHud();
}

// ------------------------------------------------------------
// Der Avocado-Boss: eine ganze Avocado mit Krone
// ------------------------------------------------------------
function buildBoss(x, z) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(2.1);
  body.position.y = 2.2;
  group.add(body);

  const skinMat = mat(0x2f4f1a, { roughness: 0.9 });
  const skinGeo = new THREE.SphereGeometry(1, 40, 30);
  skinGeo.scale(0.8, 1.05, 0.8);
  const skin = new THREE.Mesh(pearify(skinGeo), skinMat);
  skin.castShadow = true;
  body.add(skin);

  // Gesicht vorne (+Z): böse Augen, Augenbrauen, Mund
  const white = mat(0xffffff, { roughness: 0.3 });
  const black = mat(0x111111, { roughness: 0.3 });
  const eyeMats = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), white);
    eye.position.set(side * 0.24, 0.25, 0.66);
    const pupilMat = mat(0x111111, { roughness: 0.3, emissive: 0xff0000, emissiveIntensity: 0 });
    eyeMats.push(pupilMat);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12), pupilMat);
    pupil.position.set(side * 0.24, 0.24, 0.8);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), black);
    brow.position.set(side * 0.24, 0.45, 0.68);
    brow.rotation.z = side * -0.5;
    body.add(eye, pupil, brow);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20, Math.PI), black);
  mouth.position.set(0, -0.12, 0.78);
  body.add(mouth);

  // Goldene Krone
  const gold = mat(0xffc629, { metalness: 0.6, roughness: 0.3, emissive: 0x5a3c00, emissiveIntensity: 0.3 });
  const crown = new THREE.Group();
  crown.position.y = 0.98;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 20, 1, true), gold);
  band.material.side = THREE.DoubleSide;
  crown.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), gold);
    spike.position.set(Math.sin(a) * 0.22, 0.14, Math.cos(a) * 0.22);
    crown.add(spike);
    const gem = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), mat(0xe53935, { emissive: 0xe53935, emissiveIntensity: 0.5 }));
    gem.position.set(Math.sin(a) * 0.245, 0.02, Math.cos(a) * 0.245);
    crown.add(gem);
  }
  body.add(crown);

  // Kurze Arme (der rechte wirft)
  const limbMat = mat(0x1e3510);
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.72, -0.05, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.55, 10), limbMat);
    arm.position.y = -0.27;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), limbMat);
    hand.position.y = -0.55;
    pivot.add(arm, hand);
    pivot.rotation.z = side * 0.6;
    body.add(pivot);
    arms.push(pivot);
  }
  // Kurze Beine
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 10), limbMat);
    leg.position.set(side * 0.3, -1.08, 0.05);
    body.add(leg);
  }

  group.position.set(x, 0, z);
  scene.add(group);
  return {
    group, body, skinMat, eyeMats, armThrow: arms[0], armOther: arms[1],
    hp: SETTINGS.bossHealth, alive: true, angry: false, dying: 0,
    heading: 0, flash: 0, windup: 0, jump: 0,
    throwTimer: SETTINGS.bossFirstThrow, slamTimer: 0,
    extra: [],
  };
}

function damageBoss(amount) {
  const b = game.boss;
  b.hp = Math.max(0, b.hp - amount);
  b.flash = 0.2;
  sounds.hit();
  spawnParticles(b.group.position.clone().setY(2.2), 0xb5d65a, 14);
  if (!b.angry && b.hp <= SETTINGS.bossHealth / 2 && b.hp > 0) {
    b.angry = true;
    b.slamTimer = 1.5;
    showBanner('Der Avocado-Boss wird wütend! Pass auf die großen Kerne auf!');
    sounds.roar();
  }
  if (b.hp <= 0) {
    b.alive = false;
    b.dying = 1.5;
    sounds.pop();
    sounds.win();
    spawnParticles(b.group.position.clone().setY(2), 0x2f4f1a, 40);
    spawnParticles(b.group.position.clone().setY(2.5), 0xffc629, 25);
    game.state = 'won';
    game.checkpoint = 'kitchen';
    setTimeout(() => showOverlay('Gewonnen!', 'Gurken-Sushi Man hat den Avocado-Boss besiegt! Die Sushi-Küche ist gerettet!',
      'Drücke <kbd>Enter</kbd> (Controller: <kbd>A</kbd>) für eine neue Runde'), 1800);
  }
  updateHud();
}

function updateBoss(dt) {
  const b = game.boss;
  if (!b) return;
  const t = performance.now() / 1000;

  if (!b.alive) {
    if (b.dying > 0) {
      b.dying -= dt;
      const s = Math.max(0.01, b.dying / 1.5);
      b.group.scale.setScalar(s);
      b.group.rotation.y += dt * 12;
      if (b.dying <= 0) scene.remove(b.group);
    }
    return;
  }

  // Aufblitzen bei Treffer, rot glühen wenn er wütend ist
  if (b.flash > 0) {
    b.flash -= dt;
    b.skinMat.emissive.setScalar(Math.max(0, b.flash) * 3);
  } else if (b.angry) {
    b.skinMat.emissive.setRGB(0.35 + Math.sin(t * 6) * 0.12, 0, 0);
  } else {
    b.skinMat.emissive.setScalar(0);
  }
  for (const m of b.eyeMats) m.emissiveIntensity = b.angry ? 1.5 : 0;

  if (game.state !== 'playing' || game.teleport > 0) {
    b.body.position.y = 2.2 + Math.sin(t * 2) * 0.05;
    return;
  }

  const pos = b.group.position;
  const ppos = player.group.position;
  const dx = ppos.x - pos.x;
  const dz = ppos.z - pos.z;
  const dist = Math.hypot(dx, dz);

  // Zum Spieler drehen
  const target = Math.atan2(dx, dz);
  b.heading += THREE.MathUtils.clamp(angleDiff(target, b.heading), -2 * dt, 2 * dt);
  b.group.rotation.y = b.heading;

  // Langsam auf den Spieler zugehen (nicht beim Werfen oder Springen)
  const busy = b.windup > 0 || b.jump > 0;
  if (!busy && dist > 3.0) {
    const step = SETTINGS.bossSpeed * (b.angry ? 1.4 : 1) * dt;
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    resolveCollisions(pos, 1.6);
    b.body.position.y = 2.2 + Math.abs(Math.sin(t * 4)) * 0.15;
  } else if (b.jump > 0) {
    b.jump -= dt;
    const k = Math.max(0, b.jump) / 0.7;
    b.body.position.y = 2.2 + Math.sin(k * Math.PI) * 2.2;
    if (b.jump <= 0) {
      game.shake = Math.max(game.shake, 0.2);
      sounds.thud();
    }
  } else {
    b.body.position.y = 2.2 + Math.sin(t * 2) * 0.05;
  }

  // Wer ihn berührt, verliert ein halbes Herz und wird weggeschubst
  if (dist < 2.3 && dist > 0.001) {
    if (game.invulnerable <= 0) {
      game.invulnerable = 0; // damit hurtPlayer sicher trifft
      hurtPlayerBy(SETTINGS.bossDamage);
    }
    ppos.x = pos.x + (dx / dist) * 2.6;
    ppos.z = pos.z + (dz / dist) * 2.6;
    resolveCollisions(ppos, SETTINGS.playerRadius);
  }

  // Alle 30 Sekunden eine halbe Avocado werfen (vorher holt er Schwung)
  b.throwTimer -= dt;
  if (b.throwTimer <= 0 && b.windup <= 0 && b.jump <= 0) {
    b.windup = 1.0;
    b.throwTimer = SETTINGS.bossThrowEvery;
  }
  if (b.windup > 0) {
    b.windup -= dt;
    const k = 1 - Math.max(0, b.windup) / 1.0;
    b.armThrow.rotation.z = THREE.MathUtils.lerp(-0.6, -2.8, k);
    b.body.rotation.x = -0.25 * k;
    if (b.windup <= 0) {
      throwHalfAvocado(b);
      b.armThrow.rotation.z = -0.6;
      b.body.rotation.x = 0;
    }
  }

  // Wütend: immer wieder einen großen Kern in den Boden rammen
  if (b.angry) {
    b.slamTimer -= dt;
    if (b.slamTimer <= 0 && b.windup <= 0) {
      b.slamTimer = SETTINGS.bossSlamEvery;
      startSlam(b);
    }
  }
}

// Wie hurtPlayer, aber mit eigener Schadenshöhe
function hurtPlayerBy(amount) {
  const old = SETTINGS.pitDamage;
  SETTINGS.pitDamage = amount;
  hurtPlayer();
  SETTINGS.pitDamage = old;
}

// Halbe Avocado werfen: sie fliegt im Bogen dorthin, wo Du gerade stehst, und kämpft danach mit
function throwHalfAvocado(b) {
  const from = new THREE.Vector3(b.group.position.x, 4.6, b.group.position.z);
  const to = player.group.position.clone();
  const a = buildAvocado(from.x, from.z);
  a.group.position.copy(from);
  a.falling = true;
  a.thrown = { from, to, t: 0, dur: 1.4 };
  a.shadow = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.4, 28),
    new THREE.MeshBasicMaterial({ color: 0xe53935, transparent: true, opacity: 0.3, depthWrite: false })
  );
  a.shadow.rotation.x = -Math.PI / 2;
  a.shadow.position.set(to.x, 0.04, to.z);
  scene.add(a.shadow);
  game.avocados.push(a);
  sounds.throwIt();
  updateHud();
}

function updateThrown(a, dt) {
  const th = a.thrown;
  th.t += dt;
  const k = Math.min(1, th.t / th.dur);
  const p = a.group.position;
  p.x = th.from.x + (th.to.x - th.from.x) * k;
  p.z = th.from.z + (th.to.z - th.from.z) * k;
  p.y = th.from.y * (1 - k) + 28 * k * (1 - k);
  a.group.rotation.x += dt * 9; // dreht sich im Flug
  a.shadow.scale.setScalar(0.6 + k * 0.6);
  a.shadow.material.opacity = 0.3 + k * 0.5;
  a.hpBar.visible = false;
  if (k >= 1) {
    a.thrown = null;
    a.group.rotation.x = 0;
    a.hpBar.visible = true;
    landAvocado(a, true);
  }
}

// Großer Kern: rote Warnung am Boden, dann kracht der Kern genau dort hinein
const bigPitGeo = new THREE.SphereGeometry(1.1, 24, 18);
const bigPitMat = mat(0x6d3f1b, { roughness: 0.35 });
function startSlam(b) {
  b.jump = 0.7;
  const x = player.group.position.x;
  const z = player.group.position.z;
  const marker = new THREE.Mesh(
    new THREE.CircleGeometry(2.0, 32),
    new THREE.MeshBasicMaterial({ color: 0xe53935, transparent: true, opacity: 0.3, depthWrite: false })
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.set(x, 0.05, z);
  scene.add(marker);
  const mesh = new THREE.Mesh(bigPitGeo, bigPitMat);
  mesh.scale.set(1, 1.2, 1);
  mesh.position.set(x, 16, z);
  mesh.castShadow = true;
  mesh.visible = false;
  scene.add(mesh);
  game.bigPits.push({ x, z, state: 'warn', t: 1.3, marker, mesh, shock: null });
  sounds.alarm();
}

function removeBigPit(bp) {
  scene.remove(bp.mesh);
  if (bp.marker) scene.remove(bp.marker);
  if (bp.shock) scene.remove(bp.shock);
  bp.state = 'gone';
}

function updateBigPits(dt) {
  const t = performance.now() / 1000;
  for (const bp of game.bigPits) {
    if (bp.state === 'warn') {
      bp.t -= dt;
      bp.marker.material.opacity = 0.25 + Math.abs(Math.sin(t * 10)) * 0.35;
      if (bp.t <= 0) {
        bp.state = 'drop';
        bp.mesh.visible = true;
      }
    } else if (bp.state === 'drop') {
      bp.mesh.position.y -= 45 * dt;
      if (bp.mesh.position.y <= 0.5) {
        bp.mesh.position.y = 0.5;
        bp.state = 'stuck';
        bp.t = 5;
        scene.remove(bp.marker);
        bp.marker = null;
        sounds.slam();
        game.shake = 0.5;
        spawnParticles(new THREE.Vector3(bp.x, 0.3, bp.z), 0x9e9e9e, 20);
        bp.shock = new THREE.Mesh(
          new THREE.RingGeometry(0.9, 1.2, 40),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })
        );
        bp.shock.rotation.x = -Math.PI / 2;
        bp.shock.position.set(bp.x, 0.06, bp.z);
        scene.add(bp.shock);
        const pos = player.group.position;
        if (game.state === 'playing' && Math.hypot(pos.x - bp.x, pos.z - bp.z) < 2.0) {
          hurtPlayerBy(SETTINGS.bossDamage);
          resolveCollisions(pos, SETTINGS.playerRadius);
        }
      }
    } else if (bp.state === 'stuck') {
      bp.t -= dt;
      if (bp.shock) {
        const k = 1 - bp.t / 5;
        bp.shock.scale.setScalar(1 + k * 30);
        bp.shock.material.opacity = Math.max(0, 0.8 - k * 6);
        if (bp.shock.material.opacity <= 0) {
          scene.remove(bp.shock);
          bp.shock = null;
        }
      }
      if (bp.t <= 0) {
        bp.state = 'sink';
        bp.t = 1;
      }
    } else if (bp.state === 'sink') {
      bp.t -= dt;
      bp.mesh.position.y -= dt * 2;
      if (bp.t <= 0) removeBigPit(bp);
    }
  }
  game.bigPits = game.bigPits.filter((bp) => bp.state !== 'gone');
}

game.damageBoss = (n) => game.boss && damageBoss(n); // zum Ausprobieren
game.startRoof = () => { game.checkpoint = 'roof'; startRoof(); snapCamera(); };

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

// Die Kamera schwenkt weich hinter Gurken-Sushi Man, so sieht man ihn immer von hinten
function cameraTarget() {
  const pos = player.group.position;
  const fx = Math.sin(game.camYaw), fz = Math.cos(game.camYaw);
  const camPos = new THREE.Vector3(pos.x - fx * 6.8, game.camHeight, pos.z - fz * 6.8);
  if (game.level !== 'roof') {
    // In der Küche bleibt die Kamera innerhalb der Wände (auf dem Dach ist rundherum Luft)
    const limit = HALF - 0.5;
    camPos.x = THREE.MathUtils.clamp(camPos.x, -limit, limit);
    camPos.z = THREE.MathUtils.clamp(camPos.z, -limit, limit);
  }
  const look = new THREE.Vector3(pos.x + fx * 3, 1.0, pos.z + fz * 3);
  return { camPos, look };
}

function snapCamera() {
  const { camPos, look } = cameraTarget();
  camera.position.copy(camPos);
  camLook.copy(look);
  camera.lookAt(camLook);
}

function updateCamera(dt) {
  if (!game.freeCam) {
    game.camYaw += angleDiff(game.heading, game.camYaw) * (1 - Math.exp(-SETTINGS.cameraFollow * dt));
  }
  const { camPos, look } = cameraTarget();
  const k = 1 - Math.exp(-6 * dt);
  camera.position.lerp(camPos, k);
  camLook.lerp(look, k);
  camera.lookAt(camLook);
  if (game.shake > 0) {
    game.shake = Math.max(0, game.shake - dt);
    camera.position.x += (Math.random() - 0.5) * game.shake * 1.2;
    camera.position.y += (Math.random() - 0.5) * game.shake * 1.2;
  }
}

// ------------------------------------------------------------
// Hauptschleife
// ------------------------------------------------------------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);

  pollGamepad(dt);

  if (game.state === 'playing' && game.teleport <= 0) updatePlayer(dt);
  updateWaves(dt);
  updatePortal(dt);
  updateBoss(dt);
  updateBigPits(dt);
  updateAvocados(dt);
  updatePits(dt);
  updateParticles(dt);
  updateSoys(dt);
  updateCamera(dt);

  updateKitchen(performance.now() / 1000);
  updateRoof(roofRoot, performance.now() / 1000);
  renderer.render(scene, camera);
  renderHero(performance.now() / 1000);
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------
// Startbildschirm: Gurken-Sushi Man von vorne
// ------------------------------------------------------------
const heroCanvas = document.getElementById('hero');
const heroRenderer = new THREE.WebGLRenderer({ canvas: heroCanvas, antialias: true, alpha: true });
heroRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
heroRenderer.setSize(heroCanvas.clientWidth, heroCanvas.clientHeight, false);
const heroScene = new THREE.Scene();
heroScene.add(new THREE.HemisphereLight(0xffffff, 0xcfd8dc, 1.8));
const heroSun = new THREE.DirectionalLight(0xffffff, 1.5);
heroSun.position.set(3, 5, 6);
heroScene.add(heroSun);
const heroCam = new THREE.PerspectiveCamera(32, heroCanvas.clientWidth / heroCanvas.clientHeight, 0.1, 50);
heroCam.position.set(0, 2.3, 5.6);
heroCam.lookAt(0, 0.95, 0);
const hero = buildPlayer(heroScene);
restPose(hero);

function renderHero(time) {
  if (overlayEl.classList.contains('hidden')) return;
  // Leicht hin und her drehen, damit man auch den Umhang sieht
  hero.group.rotation.y = 0.35 + Math.sin(time * 0.8) * 0.55;
  hero.body.position.y = Math.abs(Math.sin(time * 2)) * 0.05;
  updateCape(hero, time, 0.35);
  heroRenderer.render(heroScene, heroCam);
}

resetGame();
loop();
