// Die Sushi-Küche: Boden, Wände, Theken, Herd, Kühlschrank und ein Sushi-Laufband.
// Alles ist aus einfachen Formen gebaut.

import * as THREE from 'three';

export const ROOM_SIZE = 40;
export const WALL_HEIGHT = 4;
const HALF = ROOM_SIZE / 2;

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

// Hindernisse: hier kann man nicht durchlaufen, und Avocados sehen nicht hindurch.
// x, z = Mitte; w = Breite (x), d = Tiefe (z); type = was dort steht
export const OBSTACLES = [
  // Kochinsel in der Mitte hinten
  { type: 'island', x: 1, z: -11, w: 6, d: 2 },
  // Kühlschrank links
  { type: 'fridge', x: -6, z: -3, w: 2, d: 1.6 },
  // Herd rechts
  { type: 'stove', x: 7, z: 1, w: 2, d: 2 },
  // Theke an der hinteren Wand
  { type: 'backCounter', x: 0, z: -HALF + 0.85, w: ROOM_SIZE - 4, d: 1.3 },
  // Sushi-Laufband an der rechten Wand
  { type: 'conveyor', x: HALF - 0.85, z: 0, w: 1.3, d: 28 },
  // Regal-Theke an der linken Wand
  { type: 'sideCounter', x: -HALF + 0.85, z: 4, w: 1.3, d: 16 },
  // Aquarium an der linken Wand
  { type: 'aquarium', x: -HALF + 0.8, z: -13, w: 1.2, d: 4 },
  // Reissäcke
  { type: 'riceSacks', x: -13, z: 12, w: 2.4, d: 1.4 },
  // Sake-Fässer
  { type: 'barrels', x: 13, z: -15.5, w: 2.4, d: 1.4 },

  // Niedrige Sachen: man kann nicht durchlaufen, aber Avocados sehen und schießen darüber hinweg
  { type: 'table', x: -11, z: 3, w: 2.6, d: 1.6, blocksSight: false },
  { type: 'trash', x: 4.6, z: -11, w: 0.7, d: 0.7, blocksSight: false },
  { type: 'plant', x: -HALF + 0.9, z: 13.8, w: 1, d: 1, blocksSight: false },
  { type: 'plant', x: -HALF + 0.9, z: -9.3, w: 1, d: 1, blocksSight: false },
  { type: 'plant', x: HALF - 0.9, z: 16, w: 1, d: 1, blocksSight: false },
  ...[-11, -7, -3, 1, 5, 9].map((z) => ({ type: 'stool', x: HALF - 2.2, z, w: 0.7, d: 0.7, blocksSight: false })),
];

// ------------------------------------------------------------
// Texturen (direkt gemalt, ohne Bilddateien)
// ------------------------------------------------------------
function canvasTexture(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

const woodFloor = () => canvasTexture(256, 256, (g, w, h) => {
  const colors = ['#c99a62', '#bf8f57', '#d1a46c', '#c4945c'];
  for (let i = 0; i < 4; i++) {
    g.fillStyle = colors[i];
    g.fillRect(0, i * 64, w, 64);
    g.strokeStyle = 'rgba(90,50,20,0.25)';
    g.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      const y = i * 64 + 8 + k * 9;
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(60,30,10,0.6)';
    g.fillRect(0, i * 64, w, 3);
    g.fillRect(((i * 97) % 200) + 20, i * 64, 3, 64);
  }
}, 10, 10);

const wallTiles = (repeatX) => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#c8cdd0';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  g.fillRect(3, 3, w / 2 - 6, h / 2 - 6);
  g.fillRect(w / 2 + 3, 3, w / 2 - 6, h / 2 - 6);
  g.fillRect(3, h / 2 + 3, w / 2 - 6, h / 2 - 6);
  g.fillRect(w / 2 + 3, h / 2 + 3, w / 2 - 6, h / 2 - 6);
}, repeatX, WALL_HEIGHT / 1.2);

const signTexture = () => canvasTexture(1024, 256, (g, w, h) => {
  g.fillStyle = '#b71c1c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffd54f';
  g.lineWidth = 16;
  g.strokeRect(12, 12, w - 24, h - 24);
  g.font = 'bold 130px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText('SUSHI-KÜCHE', w / 2, h / 2 + 6);
});

// ------------------------------------------------------------
// Bauteile
// ------------------------------------------------------------
const COUNTER_H = 0.95;
const cabinetMat = mat(0xd9bc8c, { roughness: 0.8 });
const doorLineMat = mat(0xa88a5c);
const graniteMat = mat(0x3a3d40, { roughness: 0.35 });
const steelMat = mat(0xb9bec3, { metalness: 0.6, roughness: 0.35 });
const blackMat = mat(0x1d1d1d, { roughness: 0.5 });
const whiteMat = mat(0xffffff, { roughness: 0.5 });

function box(w, h, d, material, x, y, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function cyl(rTop, rBottom, h, material, x, y, z, parent, segments = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Holzschrank mit dunkler Arbeitsplatte
function counter(o, parent) {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  box(o.w, COUNTER_H - 0.08, o.d, cabinetMat, 0, (COUNTER_H - 0.08) / 2, 0, g);
  box(o.w + 0.08, 0.08, o.d + 0.08, graniteMat, 0, COUNTER_H - 0.04, 0, g);
  // Türen-Linien auf beiden langen Seiten
  const long = o.w >= o.d;
  const len = long ? o.w : o.d;
  const doors = Math.max(1, Math.round(len / 1.2));
  for (let i = 1; i < doors; i++) {
    const p = -len / 2 + (i * len) / doors;
    for (const s of [-1, 1]) {
      if (long) box(0.03, COUNTER_H - 0.25, 0.02, doorLineMat, p, (COUNTER_H - 0.08) / 2, s * (o.d / 2 + 0.005), g);
      else box(0.02, COUNTER_H - 0.25, 0.03, doorLineMat, s * (o.w / 2 + 0.005), (COUNTER_H - 0.08) / 2, p, g);
    }
  }
  parent.add(g);
  return g;
}

function cuttingBoard(x, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, COUNTER_H, z);
  box(1.3, 0.06, 0.75, mat(0xe8c99a), 0, 0.03, 0, g);
  // Eine Gurke und ein paar Scheiben
  const cucumber = cyl(0.09, 0.09, 0.8, mat(0x2f6b1f), 0, 0.15, 0, g);
  cucumber.rotation.z = Math.PI / 2;
  cucumber.position.x = -0.15;
  for (let i = 0; i < 3; i++) {
    const s = cyl(0.09, 0.09, 0.03, mat(0x9ed65a), 0.4 + i * 0.1, 0.075, 0.2, g);
    s.rotation.z = 0.3;
  }
  // Messer
  box(0.5, 0.02, 0.1, steelMat, 0.15, 0.08, -0.25, g);
  box(0.25, 0.05, 0.07, blackMat, -0.22, 0.09, -0.25, g);
  parent.add(g);
}

function knifeBlock(x, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, COUNTER_H, z);
  const b = box(0.35, 0.5, 0.3, mat(0x8d5a2b), 0, 0.25, 0, g);
  b.rotation.x = -0.25;
  for (let i = 0; i < 3; i++) {
    const h = box(0.06, 0.25, 0.06, blackMat, -0.1 + i * 0.1, 0.58, -0.08, g);
    h.rotation.x = -0.25;
  }
  parent.add(g);
}

function riceCooker(x, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, COUNTER_H, z);
  cyl(0.38, 0.4, 0.45, whiteMat, 0, 0.225, 0, g, 32);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.38, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xf2f2f2));
  lid.scale.y = 0.4;
  lid.position.y = 0.45;
  lid.castShadow = true;
  g.add(lid);
  box(0.18, 0.06, 0.04, mat(0xe53935), 0, 0.6, 0, g); // Griff
  box(0.22, 0.14, 0.03, mat(0x546e7a), 0, 0.22, 0.39, g); // Bedienfeld
  box(0.05, 0.05, 0.02, mat(0x76ff03, { emissive: 0x76ff03, emissiveIntensity: 0.8 }), 0.06, 0.24, 0.41, g);
  parent.add(g);
}

function soyBottle(x, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, COUNTER_H, z);
  cyl(0.07, 0.09, 0.3, mat(0x3e1f0d, { roughness: 0.2 }), 0, 0.15, 0, g, 12);
  cyl(0.04, 0.04, 0.08, mat(0xe53935), 0, 0.34, 0, g, 12);
  parent.add(g);
}

function plateStack(x, z, parent) {
  for (let i = 0; i < 5; i++) cyl(0.3, 0.26, 0.04, whiteMat, x, COUNTER_H + 0.02 + i * 0.045, z, parent, 24);
}

function sink(x, z, parent) {
  box(1.2, 0.02, 0.7, mat(0x6d7378, { metalness: 0.5, roughness: 0.3 }), x, COUNTER_H + 0.005, z, parent);
  const tap = cyl(0.04, 0.04, 0.45, steelMat, x, COUNTER_H + 0.22, z - 0.4, parent, 10);
  const spout = cyl(0.03, 0.03, 0.3, steelMat, x, COUNTER_H + 0.44, z - 0.27, parent, 10);
  spout.rotation.x = Math.PI / 2;
  return tap;
}

function fridge(o, parent) {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  const h = 3.0;
  box(o.w, h, o.d, mat(0xe3e7ea, { metalness: 0.3, roughness: 0.3 }), 0, h / 2, 0, g);
  // Trennlinie und Griffe auf allen Seiten, damit man ihn von überall erkennt
  for (const s of [-1, 1]) {
    box(o.w + 0.01, 0.03, 0.02, mat(0x9aa1a6), 0, h * 0.62, s * (o.d / 2 + 0.005), g);
    box(0.06, 0.6, 0.08, steelMat, 0.6, h * 0.8, s * (o.d / 2 + 0.05), g);
    box(0.06, 0.9, 0.08, steelMat, 0.6, h * 0.35, s * (o.d / 2 + 0.05), g);
  }
  // Ein Magnet in Avocado-Form ;)
  const magnet = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), mat(0x5b8c2a));
  magnet.scale.set(0.8, 1.1, 0.3);
  magnet.position.set(-0.4, h * 0.85, o.d / 2 + 0.02);
  g.add(magnet);
  parent.add(g);
}

function stove(o, parent) {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  box(o.w, COUNTER_H, o.d, steelMat, 0, COUNTER_H / 2, 0, g);
  box(o.w, 0.04, o.d, blackMat, 0, COUNTER_H + 0.02, 0, g);
  const ringMat = mat(0x444444);
  const spots = [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]];
  for (const [bx, bz] of spots) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 24), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bx, COUNTER_H + 0.05, bz);
    g.add(ring);
  }
  // Kochtopf mit Reis
  cyl(0.35, 0.33, 0.45, steelMat, -0.45, COUNTER_H + 0.27, -0.45, g, 28);
  cyl(0.32, 0.32, 0.02, mat(0xfafafa), -0.45, COUNTER_H + 0.46, -0.45, g, 28);
  // Pfanne
  cyl(0.3, 0.26, 0.08, blackMat, 0.45, COUNTER_H + 0.09, 0.45, g, 24);
  const handle = box(0.5, 0.04, 0.06, blackMat, 0.95, COUNTER_H + 0.12, 0.45, g);
  handle.rotation.z = 0.1;
  // Knöpfe vorne und hinten
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) cyl(0.05, 0.05, 0.05, blackMat, -0.6 + i * 0.4, COUNTER_H - 0.15, s * (o.d / 2 + 0.02), g, 12).rotation.x = Math.PI / 2;
  }
  parent.add(g);
}

// Kleine Sushi-Stücke für das Laufband
function sushiPiece(kind) {
  const g = new THREE.Group();
  const plateColors = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047];
  cyl(0.28, 0.22, 0.04, mat(plateColors[kind % 4]), 0, 0.02, 0, g, 20);
  if (kind % 3 === 0) {
    // Lachs-Nigiri
    box(0.32, 0.1, 0.18, whiteMat, 0, 0.09, 0, g);
    box(0.36, 0.05, 0.2, mat(0xff8a65), 0, 0.165, 0, g);
  } else if (kind % 3 === 1) {
    // Gurken-Maki (ein Freund von Gurken-Sushi Man!)
    for (const s of [-0.1, 0.1]) {
      cyl(0.09, 0.09, 0.12, mat(0x1c3a1a), s, 0.1, 0, g, 16);
      cyl(0.075, 0.075, 0.125, whiteMat, s, 0.1, 0, g, 16);
      cyl(0.03, 0.03, 0.13, mat(0x7cc242), s, 0.1, 0, g, 8);
    }
  } else {
    // Thunfisch-Nigiri
    box(0.32, 0.1, 0.18, whiteMat, 0, 0.09, 0, g);
    box(0.36, 0.05, 0.2, mat(0xc62828), 0, 0.165, 0, g);
  }
  return g;
}

// ------------------------------------------------------------
// Noch mehr Küche: Deko und kleine Hindernisse
// ------------------------------------------------------------
const fishes = [];
const steamPuffs = [];
let clockHands = null;

// Ein flaches Bild (Plakat, Fenster, Speisekarte), gemalt auf einer Leinwand
function picture(width, height, pxW, pxH, draw, emissive = false) {
  const tex = canvasTexture(pxW, pxH, draw);
  const material = emissive
    ? new THREE.MeshBasicMaterial({ map: tex })
    : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
}

function salmonBlock(x, z, parent) {
  const g = new THREE.Group();
  g.position.set(x, COUNTER_H, z);
  box(0.7, 0.05, 0.45, mat(0xe8c99a), 0, 0.025, 0, g);
  box(0.45, 0.14, 0.25, mat(0xff8a65, { roughness: 0.4 }), 0, 0.12, 0, g);
  for (let i = 0; i < 4; i++) box(0.02, 0.141, 0.251, mat(0xffe0d0), -0.18 + i * 0.12, 0.12, 0, g);
  parent.add(g);
}

function aquarium(o, parent) {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  box(o.w, 0.9, o.d, mat(0x5d4037), 0, 0.45, 0, g); // Schrank
  const water = new THREE.Mesh(
    new THREE.BoxGeometry(o.w - 0.1, 1.1, o.d - 0.1),
    new THREE.MeshStandardMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.45, roughness: 0.1 })
  );
  water.position.y = 1.5;
  g.add(water);
  box(o.w, 0.06, o.d, blackMat, 0, 2.08, 0, g); // Deckel
  box(o.w - 0.12, 0.1, o.d - 0.12, mat(0xe0c080), 0, 1.0, 0, g); // Sand
  for (let i = 0; i < 5; i++) {
    const weed = cyl(0.03, 0.05, 0.6 + (i % 3) * 0.2, mat(0x2e7d32), 0, 1.3, -1.5 + i * 0.75, g, 6);
    weed.rotation.x = (i % 2 ? 1 : -1) * 0.15;
  }
  const fishColors = [0xff9800, 0xffeb3b, 0xe91e63, 0x00bcd4];
  for (let i = 0; i < 5; i++) {
    const fish = new THREE.Group();
    const bodyM = mat(fishColors[i % 4]);
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bodyM);
    f.scale.set(0.5, 0.8, 1.4);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 4), bodyM);
    tail.rotation.x = Math.PI / 2;
    tail.position.z = -0.17;
    fish.add(f, tail);
    parent.add(fish);
    fishes.push({ mesh: fish, cx: o.x, cy: 1.35 + (i % 3) * 0.2, cz: o.z, range: 1.4, speed: 0.4 + i * 0.12, phase: i * 1.7 });
  }
  parent.add(g);
}

function riceSacks(o, parent) {
  const sackMat = mat(0xefe6d2, { roughness: 1 });
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  const spots = [[-0.6, 0.35, 0], [0.6, 0.35, 0], [0, 1.0, 0]];
  for (const [sx, sy, sz] of spots) {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), sackMat);
    sack.scale.set(1, 0.6, 1.1);
    sack.position.set(sx, sy, sz);
    sack.castShadow = true;
    g.add(sack);
    const label = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), mat(0xc62828));
    label.position.set(sx, sy, sz + 0.62);
    g.add(label);
  }
  parent.add(g);
}

function barrels(o, parent) {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  for (const bx of [-0.6, 0.6]) {
    cyl(0.55, 0.5, 1.2, mat(0x9c6b3c), bx, 0.6, 0, g, 20);
    for (const by of [0.2, 1.0]) cyl(0.56, 0.56, 0.07, blackMat, bx, by, 0, g, 20);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), mat(0xfafafa));
    label.position.set(bx, 0.6, 0.56);
    g.add(label);
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.4), mat(0xc62828));
    stripe.position.set(bx, 0.6, 0.57);
    g.add(stripe);
  }
  parent.add(g);
}

function diningTable(o, parent) {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  const wood = mat(0x6d4c41, { roughness: 0.6 });
  box(o.w, 0.08, o.d, wood, 0, 0.72, 0, g);
  for (const lx of [-1, 1]) for (const lz of [-1, 1]) box(0.08, 0.7, 0.08, wood, lx * (o.w / 2 - 0.15), 0.35, lz * (o.d / 2 - 0.15), g);
  // Gedeckt: Teller, Stäbchen und Teetassen
  for (const px of [-0.7, 0.7]) {
    cyl(0.22, 0.18, 0.03, whiteMat, px, 0.78, 0, g, 20);
    box(0.02, 0.02, 0.4, mat(0x8d6e63), px + 0.3, 0.78, 0, g);
    box(0.02, 0.02, 0.4, mat(0x8d6e63), px + 0.34, 0.78, 0, g);
    cyl(0.07, 0.06, 0.12, mat(0x558b2f), px, 0.82, -0.45, g, 12);
  }
  cyl(0.09, 0.12, 0.22, mat(0x37474f), 0, 0.87, 0.3, g, 16); // Teekanne
  // Kissen zum Sitzen
  for (const s of [-1, 1]) {
    const cushion = box(0.8, 0.12, 0.6, mat(0xc62828), 0, 0.06, s * (o.d / 2 + 0.45), g);
    cushion.castShadow = false;
  }
  parent.add(g);
}

function trashBin(o, parent) {
  cyl(0.3, 0.25, 0.75, mat(0x546e7a, { metalness: 0.4, roughness: 0.4 }), o.x, 0.375, o.z, parent, 16);
  cyl(0.32, 0.32, 0.05, mat(0x37474f), o.x, 0.77, o.z, parent, 16);
}

function bambooPlant(o, parent) {
  cyl(0.4, 0.3, 0.6, mat(0x1d1d1d), o.x, 0.3, o.z, parent, 16);
  cyl(0.36, 0.36, 0.02, mat(0x5d4037), o.x, 0.6, o.z, parent, 16);
  const stem = mat(0x9ccc65);
  const leaf = mat(0x558b2f);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const h = 1.6 + (i % 3) * 0.5;
    const bx = o.x + Math.cos(a) * 0.15, bz = o.z + Math.sin(a) * 0.15;
    cyl(0.04, 0.04, h, stem, bx, 0.6 + h / 2, bz, parent, 6).castShadow = false;
    for (let j = 1; j <= 3; j++) {
      const l = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 4), leaf);
      l.position.set(bx + Math.cos(a + j) * 0.2, 0.6 + h * (j / 3.5), bz + Math.sin(a + j) * 0.2);
      l.rotation.set(0.9 * Math.cos(a + j), 0, 0.9 * Math.sin(a + j));
      parent.add(l);
    }
  }
}

function stool(o, parent) {
  const g = new THREE.Group();
  g.position.set(o.x, 0, o.z);
  cyl(0.3, 0.3, 0.08, mat(0xc62828), 0, 0.72, 0, g, 16);
  cyl(0.05, 0.05, 0.7, steelMat, 0, 0.35, 0, g, 8);
  cyl(0.25, 0.25, 0.04, steelMat, 0, 0.02, 0, g, 16);
  parent.add(g);
}

function decorateWalls(scene) {
  const backZ = -HALF + 0.22;
  const leftX = -HALF + 0.22;
  const rightX = HALF - 0.22;

  // Teppich-Läufer in der Mitte
  const rug = picture(2.6, 22, 64, 512, (g, w, h) => {
    g.fillStyle = '#9e2a2b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e0b84a';
    g.lineWidth = 4;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#e0b84a';
    for (let y = 30; y < h; y += 40) {
      g.beginPath();
      g.moveTo(w / 2, y - 10);
      g.lineTo(w / 2 + 10, y);
      g.lineTo(w / 2, y + 10);
      g.lineTo(w / 2 - 10, y);
      g.fill();
    }
  });
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.012, 5);
  rug.receiveShadow = true;
  scene.add(rug);

  // Fenster mit Blick nach draußen (hintere Wand)
  const win = picture(3, 1.5, 256, 128, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#64b5f6');
    sky.addColorStop(1, '#e3f2fd');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#90a4ae';
    g.beginPath();
    g.moveTo(40, h);
    g.lineTo(130, 35);
    g.lineTo(220, h);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(108, 60);
    g.lineTo(130, 35);
    g.lineTo(152, 60);
    g.fill();
    g.fillStyle = '#fff59d';
    g.beginPath();
    g.arc(215, 30, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [cx, cy] of [[50, 30], [70, 25], [170, 60]]) {
      g.beginPath();
      g.arc(cx, cy, 12, 0, Math.PI * 2);
      g.fill();
    }
  }, true);
  win.position.set(-10, 2.6, backZ);
  scene.add(win);
  const frameMat = mat(0x6d4c41);
  box(3.2, 0.1, 0.1, frameMat, -10, 3.4, backZ, scene);
  box(3.2, 0.1, 0.1, frameMat, -10, 1.8, backZ, scene);
  box(0.1, 1.7, 0.1, frameMat, -11.55, 2.6, backZ, scene);
  box(0.1, 1.7, 0.1, frameMat, -8.45, 2.6, backZ, scene);
  box(0.06, 1.5, 0.08, frameMat, -10, 2.6, backZ, scene);

  // Stange mit hängenden Töpfen und Pfannen
  box(7, 0.05, 0.05, steelMat, 9.5, 2.25, backZ + 0.12, scene);
  for (let i = 0; i < 6; i++) {
    const px = 6.5 + i * 1.2;
    box(0.02, 0.2, 0.02, steelMat, px, 2.13, backZ + 0.12, scene);
    if (i % 2 === 0) {
      const pan = cyl(0.3, 0.3, 0.05, blackMat, px, 1.75, backZ + 0.15, scene, 20);
      pan.rotation.x = Math.PI / 2;
      box(0.05, 0.4, 0.04, blackMat, px, 2.0 - 0.05, backZ + 0.15, scene);
    } else {
      const ladle = cyl(0.12, 0.08, 0.1, steelMat, px, 1.65, backZ + 0.15, scene, 12);
      ladle.rotation.x = 0.2;
      box(0.03, 0.4, 0.03, steelMat, px, 1.9, backZ + 0.15, scene);
    }
  }

  // Wanduhr, die die echte Uhrzeit zeigt
  const clock = new THREE.Group();
  clock.position.set(9.5, 3.25, backZ + 0.05);
  const face = picture(0.9, 0.9, 128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = '#c62828';
    g.stroke();
    g.fillStyle = '#333';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.arc(w / 2 + Math.sin(a) * 48, h / 2 - Math.cos(a) * 48, i % 3 === 0 ? 5 : 3, 0, Math.PI * 2);
      g.fill();
    }
  });
  face.material.transparent = true;
  clock.add(face);
  const hand = (len, width, color, z) => {
    const pivot = new THREE.Group();
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, len, 0.01), new THREE.MeshBasicMaterial({ color }));
    m.position.y = len / 2;
    pivot.add(m);
    pivot.position.z = z;
    clock.add(pivot);
    return pivot;
  };
  clockHands = { hour: hand(0.22, 0.04, 0x222222, 0.01), minute: hand(0.33, 0.03, 0x222222, 0.02), second: hand(0.36, 0.01, 0xc62828, 0.03) };
  scene.add(clock);

  // Lampen über der Kochinsel
  const shadeMat = mat(0x263238, { side: THREE.DoubleSide });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  for (const lx of [-1, 1, 3]) {
    cyl(0.01, 0.01, 4, blackMat, lx, 5, -11, scene, 4).castShadow = false;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.35, 20, 1, true), shadeMat);
    shade.position.set(lx, 3.0, -11);
    scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), bulbMat);
    bulb.position.set(lx, 2.85, -11);
    scene.add(bulb);
  }
  const lampLight = new THREE.PointLight(0xffd59a, 25, 9, 2);
  lampLight.position.set(1, 2.6, -11);
  scene.add(lampLight);

  // Dampf über dem Reistopf auf dem Herd
  const steamMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), steamMat());
    scene.add(puff);
    steamPuffs.push({ mesh: puff, x: 6.55, y: 1.5, z: 0.55, phase: i / 6 });
  }

  // Plakat an der linken Wand: Avocados verboten!
  const noAvocado = picture(1.5, 2, 192, 256, (g, w, h) => {
    g.fillStyle = '#fffde7';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2c4a17';
    g.beginPath();
    g.ellipse(w / 2, 115, 40, 58, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#b5d65a';
    g.beginPath();
    g.ellipse(w / 2, 118, 32, 50, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7a4a21';
    g.beginPath();
    g.arc(w / 2, 130, 17, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#d32f2f';
    g.lineWidth = 12;
    g.beginPath();
    g.arc(w / 2, 115, 72, 0, Math.PI * 2);
    g.moveTo(w / 2 - 50, 65);
    g.lineTo(w / 2 + 50, 165);
    g.stroke();
    g.fillStyle = '#d32f2f';
    g.font = 'bold 26px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('AVOCADOS', w / 2, 220);
    g.fillText('VERBOTEN!', w / 2, 248);
  });
  noAvocado.rotation.y = Math.PI / 2;
  noAvocado.position.set(leftX, 2.4, -6);
  scene.add(noAvocado);

  // Speisekarte an der rechten Wand über dem Laufband
  const menu = picture(6, 2, 768, 256, (g, w, h) => {
    g.fillStyle = '#263238';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8d6e63';
    g.lineWidth = 14;
    g.strokeRect(0, 0, w, h);
    g.fillStyle = '#ffd54f';
    g.font = 'bold 46px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('SPEISEKARTE', w / 2, 58);
    g.font = '30px Arial, sans-serif';
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    const items = [['Gurken-Maki', '2 €'], ['Lachs-Nigiri', '3 €'], ['Thunfisch-Nigiri', '3 €'], ['Avocado-Maki', 'AUSVERKAUFT']];
    items.forEach(([name, price], i) => {
      const x = i < 2 ? 50 : 410;
      const y = 120 + (i % 2) * 60;
      g.fillText(name, x, y);
      g.fillStyle = price === 'AUSVERKAUFT' ? '#ef5350' : '#a5d6a7';
      g.fillText(price, x + (price === 'AUSVERKAUFT' ? 0 : 240), y + (price === 'AUSVERKAUFT' ? 34 : 0));
      g.fillStyle = '#ffffff';
    });
  });
  menu.rotation.y = -Math.PI / 2;
  menu.position.set(rightX, 2.6, 0);
  scene.add(menu);

  // Plakat: Mitarbeiter des Monats
  const employee = picture(1.6, 2, 192, 240, (g, w, h) => {
    g.fillStyle = '#fff8e1';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffb300';
    g.lineWidth = 10;
    g.strokeRect(0, 0, w, h);
    g.fillStyle = '#5d4037';
    g.font = 'bold 18px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('MITARBEITER', w / 2, 30);
    g.fillText('DES MONATS', w / 2, 52);
    g.fillStyle = '#c62828'; // Umhang
    g.fillRect(55, 85, 82, 90);
    g.fillStyle = '#1c3a1a'; // Körper
    g.fillRect(65, 75, 62, 85);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(96, 75, 31, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7cc242';
    g.beginPath();
    g.ellipse(96, 75, 8, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(85, 105, 6, 0, Math.PI * 2);
    g.arc(107, 105, 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#ff8a80';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(96, 122, 10, 0.2, Math.PI - 0.2);
    g.stroke();
    g.strokeStyle = '#ffc629';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(150, 70);
    g.lineTo(150, 160);
    g.stroke();
    g.fillStyle = '#1c3a1a';
    g.font = 'bold 20px Arial, sans-serif';
    g.fillText('Gurken-Sushi Man', w / 2, 205);
  });
  employee.rotation.y = -Math.PI / 2;
  employee.position.set(rightX, 2.5, 7);
  scene.add(employee);
}

// ------------------------------------------------------------
// Alles zusammenbauen
// ------------------------------------------------------------
const movingPlates = [];
let conveyorInfo = null;

export function buildKitchen(scene) {
  scene.background = new THREE.Color(0xfdf6ec);

  // Holzboden
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_SIZE, ROOM_SIZE),
    new THREE.MeshStandardMaterial({ map: woodFloor(), roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Gekachelte Wände mit Holzleiste oben
  const walls = [
    { x: 0, z: -HALF, w: ROOM_SIZE, d: 0.4 },
    { x: 0, z: HALF, w: ROOM_SIZE, d: 0.4 },
    { x: -HALF, z: 0, w: 0.4, d: ROOM_SIZE },
    { x: HALF, z: 0, w: 0.4, d: ROOM_SIZE },
  ];
  const tileMat = new THREE.MeshStandardMaterial({ map: wallTiles(ROOM_SIZE / 1.2), roughness: 0.4 });
  const trimMat = mat(0x8d5a2b);
  for (const wl of walls) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wl.w, WALL_HEIGHT, wl.d), tileMat);
    wall.position.set(wl.x, WALL_HEIGHT / 2, wl.z);
    wall.receiveShadow = true;
    scene.add(wall);
    box(wl.w + 0.05, 0.25, wl.d + 0.05, trimMat, wl.x, WALL_HEIGHT + 0.12, wl.z, scene);
  }

  // Schild an der hinteren Wand
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshStandardMaterial({ map: signTexture() }));
  sign.position.set(0, 2.9, -HALF + 0.22);
  scene.add(sign);

  // Rote Papierlaternen an den Wänden
  for (const [lx, lz] of [[-16.5, -HALF + 0.7], [16.5, -HALF + 0.7], [-HALF + 0.7, -9.3], [-HALF + 0.7, 13.8]]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), mat(0xe53935, { emissive: 0xff5722, emissiveIntensity: 0.5 }));
    lantern.scale.y = 1.25;
    lantern.position.set(lx, 3.0, lz);
    scene.add(lantern);
    cyl(0.25, 0.25, 0.08, blackMat, lx, 3.52, lz, scene, 12);
    cyl(0.25, 0.25, 0.08, blackMat, lx, 2.48, lz, scene, 12);
  }

  decorateWalls(scene);

  for (const o of OBSTACLES) {
    if (o.type === 'island') {
      counter(o, scene);
      cuttingBoard(o.x - 1.6, o.z, scene);
      salmonBlock(o.x - 0.6, o.z + 0.45, scene);
      knifeBlock(o.x + 0.2, o.z - 0.4, scene);
      riceCooker(o.x + 1.6, o.z, scene);
      soyBottle(o.x + 0.6, o.z + 0.5, scene);
    } else if (o.type === 'fridge') {
      fridge(o, scene);
    } else if (o.type === 'stove') {
      stove(o, scene);
    } else if (o.type === 'backCounter') {
      counter(o, scene);
      sink(-6, o.z, scene);
      plateStack(-2, o.z, scene);
      riceCooker(4, o.z, scene);
      soyBottle(8, o.z, scene);
      soyBottle(8.3, o.z + 0.1, scene);
      plateStack(13, o.z, scene);
    } else if (o.type === 'sideCounter') {
      counter(o, scene);
      riceCooker(o.x, o.z - 5, scene);
      plateStack(o.x, o.z, scene);
      soyBottle(o.x, o.z + 4, scene);
      // Wandregal darüber mit Gläsern
      box(0.5, 0.06, o.d - 2, mat(0x8d5a2b), -HALF + 0.45, 2.2, o.z, scene);
      const jarColors = [0xfff59d, 0xa5d6a7, 0xffccbc, 0xffffff];
      for (let i = 0; i < 6; i++) cyl(0.15, 0.15, 0.35, mat(jarColors[i % 4], { transparent: true, opacity: 0.85 }), -HALF + 0.45, 2.4, o.z - 5 + i * 2, scene, 12);
    } else if (o.type === 'aquarium') {
      aquarium(o, scene);
    } else if (o.type === 'riceSacks') {
      riceSacks(o, scene);
    } else if (o.type === 'barrels') {
      barrels(o, scene);
    } else if (o.type === 'table') {
      diningTable(o, scene);
    } else if (o.type === 'trash') {
      trashBin(o, scene);
    } else if (o.type === 'plant') {
      bambooPlant(o, scene);
    } else if (o.type === 'stool') {
      stool(o, scene);
    } else if (o.type === 'conveyor') {
      counter(o, scene);
      // Laufband
      box(0.7, 0.04, o.d - 0.4, mat(0x37474f, { roughness: 0.4 }), o.x, COUNTER_H + 0.02, o.z, scene);
      box(0.06, 0.08, o.d - 0.4, steelMat, o.x - 0.38, COUNTER_H + 0.04, o.z, scene);
      box(0.06, 0.08, o.d - 0.4, steelMat, o.x + 0.38, COUNTER_H + 0.04, o.z, scene);
      conveyorInfo = { x: o.x, z0: o.z - o.d / 2 + 0.5, len: o.d - 1 };
      const count = 14;
      for (let i = 0; i < count; i++) {
        const piece = sushiPiece(i);
        piece.position.set(o.x, COUNTER_H + 0.04, 0);
        scene.add(piece);
        movingPlates.push({ piece, offset: (i / count) * conveyorInfo.len });
      }
    }
  }
}

// Bewegt die Teller auf dem Laufband, die Fische, den Dampf und die Uhr
export function updateKitchen(time) {
  for (const f of fishes) {
    const a = time * f.speed + f.phase;
    f.mesh.position.set(f.cx + Math.sin(a * 2) * 0.15, f.cy + Math.sin(a * 3) * 0.12, f.cz + Math.sin(a) * f.range);
    f.mesh.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;
  }
  for (const p of steamPuffs) {
    const k = ((time * 0.5 + p.phase) % 1);
    p.mesh.position.set(p.x + Math.sin(time * 2 + p.phase * 6) * 0.1, p.y + k * 1.6, p.z);
    p.mesh.scale.setScalar(0.4 + k * 1.2);
    p.mesh.material.opacity = 0.45 * (1 - k);
  }
  if (clockHands) {
    const now = new Date();
    const m = now.getMinutes() + now.getSeconds() / 60;
    const h = (now.getHours() % 12) + m / 60;
    clockHands.minute.rotation.z = -(m / 60) * Math.PI * 2;
    clockHands.hour.rotation.z = -(h / 12) * Math.PI * 2;
    clockHands.second.rotation.z = -(now.getSeconds() / 60) * Math.PI * 2;
  }
  if (!conveyorInfo) return;
  for (const p of movingPlates) {
    const s = (p.offset + time * 1.2) % conveyorInfo.len;
    p.piece.position.z = conveyorInfo.z0 + s;
  }
}
