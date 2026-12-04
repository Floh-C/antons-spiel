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
  for (const [lx, lz] of [[-12, -HALF + 0.7], [12, -HALF + 0.7], [-HALF + 0.7, -10], [-HALF + 0.7, 14]]) {
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), mat(0xe53935, { emissive: 0xff5722, emissiveIntensity: 0.5 }));
    lantern.scale.y = 1.25;
    lantern.position.set(lx, 3.0, lz);
    scene.add(lantern);
    cyl(0.25, 0.25, 0.08, blackMat, lx, 3.52, lz, scene, 12);
    cyl(0.25, 0.25, 0.08, blackMat, lx, 2.48, lz, scene, 12);
  }

  for (const o of OBSTACLES) {
    if (o.type === 'island') {
      counter(o, scene);
      cuttingBoard(o.x - 1.6, o.z, scene);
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

// Bewegt die Teller auf dem Laufband
export function updateKitchen(time) {
  if (!conveyorInfo) return;
  for (const p of movingPlates) {
    const s = (p.offset + time * 1.2) % conveyorInfo.len;
    p.piece.position.z = conveyorInfo.z0 + s;
  }
}
