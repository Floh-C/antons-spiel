// Das Dach: ein flaches, viereckiges Dach hoch über der Stadt.
// Hier wartet der Avocado-Boss. Die Oberfläche des Dachs liegt auf Höhe 0,
// damit alles wie in der Küche funktioniert. Das Dach steht weit weg von der Küche,
// deshalb sieht man die Küche von hier oben nicht.

import * as THREE from 'three';

export const ROOF = { x: 300, z: 0, half: 14 };

// Hindernisse auf dem Dach (gleiches Format wie in der Küche)
export const ROOF_OBSTACLES = [
  { type: 'hut', x: ROOF.x - 10.5, z: ROOF.z + 11.5, w: 3.4, d: 2 },
  { type: 'ac', x: ROOF.x - 8, z: ROOF.z - 6, w: 2.2, d: 1.6 },
  { type: 'ac', x: ROOF.x + 8, z: ROOF.z + 4, w: 2.2, d: 1.6 },
];

export const ROOF_PLAYER_START = { x: ROOF.x, z: ROOF.z + 8.8, heading: Math.PI };
export const ROOF_BOSS_START = { x: ROOF.x, z: ROOF.z - 6 };
export const ROOF_SOY_SPAWNS = [
  { x: ROOF.x - 10, z: ROOF.z + 6 },
  { x: ROOF.x + 10, z: ROOF.z - 8 },
];

export const SKY_COLOR = 0x8ecdf7;

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

function canvasTexture(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

function box(w, h, d, material, x, y, z, parent, shadows = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = shadows;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Kies-Dach
const gravel = () => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#7d8084';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) {
    const v = 90 + Math.floor(Math.random() * 70);
    g.fillStyle = `rgb(${v},${v},${v + 4})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}, 8, 8);

// Hauswand mit Fenstern
const windows = (lit) => canvasTexture(64, 64, (g, w, h) => {
  g.fillStyle = '#b0a79a';
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < 2; x++) {
    for (let y = 0; y < 2; y++) {
      g.fillStyle = Math.random() < lit ? '#ffe9a8' : '#4d6373';
      g.fillRect(6 + x * 32, 6 + y * 32, 20, 22);
    }
  }
});

export function buildRoof(scene) {
  const root = new THREE.Group();
  root.position.set(ROOF.x, 0, ROOF.z);
  scene.add(root);
  const size = ROOF.half * 2;

  // Dachfläche
  const top = new THREE.Mesh(new THREE.BoxGeometry(size, 1, size), [
    mat(0x8d8478), mat(0x8d8478), new THREE.MeshStandardMaterial({ map: gravel(), roughness: 1 }),
    mat(0x8d8478), mat(0x8d8478), mat(0x8d8478),
  ]);
  top.position.y = -0.5;
  top.receiveShadow = true;
  root.add(top);

  // Das Haus darunter
  const wallTex = windows(0.3);
  wallTex.repeat.set(10, 14);
  const house = new THREE.Mesh(new THREE.BoxGeometry(size - 0.4, 40, size - 0.4), new THREE.MeshStandardMaterial({ map: wallTex }));
  house.position.y = -21;
  root.add(house);

  // Niedrige Brüstung rund ums Dach
  const ledge = mat(0xa39b8f);
  const t = 0.4, hgt = 0.7;
  box(size, hgt, t, ledge, 0, hgt / 2, -ROOF.half + t / 2, root);
  box(size, hgt, t, ledge, 0, hgt / 2, ROOF.half - t / 2, root);
  box(t, hgt, size, ledge, -ROOF.half + t / 2, hgt / 2, 0, root);
  box(t, hgt, size, ledge, ROOF.half - t / 2, hgt / 2, 0, root);

  // Treppenhaus-Häuschen (hier kommt man aus dem Kühlschrank-Teleporter heraus)
  const hut = ROOF_OBSTACLES[0];
  const hx = hut.x - ROOF.x, hz = hut.z - ROOF.z;
  box(hut.w, 2.6, hut.d, mat(0xc9bfb0), hx, 1.3, hz, root);
  box(hut.w + 0.3, 0.2, hut.d + 0.3, mat(0x5d4037), hx, 2.7, hz, root);
  // Tür, die nach vorne zeigt, leuchtet wie ein Teleporter
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2), new THREE.MeshBasicMaterial({ color: 0x9be7ff }));
  door.position.set(hx, 1.0, hz - hut.d / 2 - 0.01);
  door.rotation.y = Math.PI;
  root.add(door);

  // Klimaanlagen mit Ventilator
  for (const o of ROOF_OBSTACLES.slice(1)) {
    const ox = o.x - ROOF.x, oz = o.z - ROOF.z;
    box(o.w, 1.2, o.d, mat(0xd5d8dc, { metalness: 0.3, roughness: 0.4 }), ox, 0.6, oz, root);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 20), mat(0x37474f));
    fan.position.set(ox, 1.23, oz);
    root.add(fan);
    const blades = box(1.0, 0.03, 0.15, mat(0x90a4ae), ox, 1.27, oz, root, false);
    blades.userData.spin = true;
  }

  // Satellitenschüssel und Lüftungsrohre (nur Deko)
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.5), mat(0xeeeeee, { side: THREE.DoubleSide }));
  dish.rotation.x = -1.1;
  dish.position.set(ROOF.half - 1.5, 1.4, -ROOF.half + 1.5);
  root.add(dish);
  box(0.1, 1.2, 0.1, mat(0x888888), ROOF.half - 1.5, 0.6, -ROOF.half + 1.5, root);
  for (const [px, pz] of [[-ROOF.half + 1.2, 3], [-ROOF.half + 1.2, 4], [ROOF.half - 1.2, 9]]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.1, 10), mat(0x9e9e9e, { metalness: 0.5 }));
    pipe.position.set(px, 0.55, pz);
    pipe.castShadow = true;
    root.add(pipe);
  }

  // Die Stadt drumherum
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 + rnd(-0.05, 0.05);
    const dist = rnd(30, 90);
    const w = rnd(6, 14), d = rnd(6, 14);
    const topY = rnd(-25, 8);
    const height = topY + 60;
    const tex = windows(0.25);
    tex.repeat.set(Math.round(w / 2), Math.round(height / 3));
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), new THREE.MeshStandardMaterial({ map: tex }));
    b.position.set(Math.cos(angle) * dist, topY - height / 2, Math.sin(angle) * dist);
    root.add(b);
  }

  // Wolken
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(rnd(2, 4), 10, 8), cloudMat);
      puff.position.set(k * 3 - 4, rnd(-0.5, 0.5), rnd(-1, 1));
      cloud.add(puff);
    }
    const angle = rnd(0, Math.PI * 2);
    cloud.position.set(Math.cos(angle) * rnd(60, 120), rnd(25, 45), Math.sin(angle) * rnd(60, 120));
    root.add(cloud);
  }

  return root;
}

export function updateRoof(root, time) {
  if (!root) return;
  root.traverse((o) => {
    if (o.userData.spin) o.rotation.y = time * 8;
  });
}
