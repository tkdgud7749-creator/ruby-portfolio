/* ============================================================
   PINK vs RIN — seven maps, four of them in one run.
   A fallen boss sends you on to the next map; the last boss waits
   on the volcano. World (terrain, collision) reads World.S.
   ============================================================ */
'use strict';

const COURSES = [['school', 'park', 'subway', 'fire'], ['forest', 'fair', 'snow', 'fire']];

const STAGES = {
  forest: { name: '숲', amp: 1, hill: true, lake: true, forest: true },
  school: {
    name: '학교', amp: 0, rim: 0x2a2440, sky: ['#3f8fe0', '#6fb6f0', '#a4d6f8', '#d4ecfa', '#f2f4ea', '#e8dcc0'], fog: [0xbfd9ea, 0.0048], hemi: [0xdcebff, 0xb8a888, 0.72], sun: [0xfff0d8, 2.0], far: [0x9db6c8, 'block'], border: [0xb48a72, 'wall'], motes: [0xffe9b0, 0xffffff],
    ground: { base: 0xc9b083, alt: 0xb59a6c, low: 0xd6c094, noise: 0.5 }
  },
  park: {
    name: '한강 공원', amp: 0.3, lake: true, rim: 0x2a2440, sky: ['#3a86cc', '#62aee0', '#96d0ec', '#c8e8ee', '#f4ecd2', '#dcd8b0'], fog: [0xbadbe4, 0.005], hemi: [0xd4ecff, 0x7f9a60, 0.7], sun: [0xfff0d4, 2.0], far: [0xa2b6c8, 'block'], border: [0x5f8a55, 'cone', 0.5], motes: [0xffffff, 0xffe9b0],
    ground: { base: 0x7da552, alt: 0x92b45e, low: 0x628a48, noise: 0.55 }
  },
  subway: {
    name: '지하철역', amp: 0, inside: true, sky: ['#141a30', '#1a2240', '#222c50', '#2c385e', '#36446c', '#3c4a72'], fog: [0x2c3658, 0.0085], hemi: [0xc8d6ff, 0x5a6484, 1.0], sun: [0xe4ecff, 1.45], border: [0x3f4e7c, 'wall'], motes: null,
    ground: { base: 0x8f98ae, alt: 0x868fa6, low: 0x979fb4, noise: 0.24, rep: 34, tile: (g, n) => { g.fillStyle = 'rgba(40,50,80,.34)'; for (let i = 0; i < 4; i++) { g.fillRect(i * n / 4, 0, n * 0.008, n); g.fillRect(0, i * n / 4, n, n * 0.008); } g.fillStyle = 'rgba(255,255,255,.10)'; for (const [x, y] of [[0, 0], [2, 1], [1, 3], [3, 2]]) g.fillRect(x * n / 4, y * n / 4, n / 4, n / 4); g.fillStyle = 'rgba(40,50,80,.09)'; for (const [x, y] of [[1, 1], [3, 0], [0, 2]]) g.fillRect(x * n / 4, y * n / 4, n / 4, n / 4); } }
  },
  fair: {
    name: '놀이공원', amp: 0, rim: 0x2a2440, sky: ['#7a6ad8', '#b48ae4', '#eaa8d8', '#ffc4d0', '#ffdcc0', '#f0cca4'], fog: [0xe8c4d8, 0.0052], hemi: [0xffe6f4, 0xc09a94, 0.72], sun: [0xffe0c4, 1.95], far: [0xb48fc4, 'cone'], border: [0xd888a8, 'cone', 0.5], motes: [0xffd23d, 0xff9ad0],
    ground: { base: 0xcfae9c, alt: 0xc6a294, low: 0xd8bca8, noise: 0.26, rep: 26, tile: (g, n) => { g.fillStyle = 'rgba(255,250,240,.30)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(i * n / 4, j * n / 4, n / 4, n / 4); g.fillStyle = 'rgba(110,60,90,.16)'; for (let i = 0; i < 4; i++) { g.fillRect(i * n / 4, 0, n * 0.007, n); g.fillRect(0, i * n / 4, n, n * 0.007); } } }
  },
  snow: {
    name: '설산', amp: 0.85, hill: true, rim: 0x24304e, sky: ['#3f74b4', '#6c9cd0', '#9cc2e4', '#cfe2f2', '#eef0f2', '#dfe6ee'], fog: [0xc6d9ea, 0.0075], hemi: [0xd8e8ff, 0x8fa4c4, 0.62], sun: [0xfff2e0, 1.6], far: [0xb8cce0, 'cone'], border: [0xb4cbe2, 'cone'], motes: [0xffffff, 0xd8ecff], fall: -1.7,
    ground: { base: 0xaebfd2, alt: 0xbccbdb, low: 0x97adc6, rock: 0x7f8ca2, noise: 0.42 }
  },
  fire: {
    name: '화산', amp: 0.6, hill: true, sky: ['#1c0f1c', '#35161f', '#5a2022', '#8a3420', '#c8571f', '#5a2a24'], fog: [0x4a2628, 0.0088], hemi: [0xffc4a4, 0x6a3a34, 0.95], sun: [0xffbf90, 2.1], far: [0x43282e, 'cone'], border: [0x50343a, 'cone'], motes: [0xff8a2a, 0xffc04a], fall: 1.5,
    ground: { base: 0x71565a, alt: 0x5d464c, low: 0x83645f, rock: 0x4c3840, noise: 0.6 }
  }
};

/* ---------- things that stand on a map: hit = [x, z, radius, height] of what is solid ---------- */
const THINGS = {
  // school
  tree: { r: 1.6, hit: [[0, 0, 0.7, 6]], make: (q, i) => { q.cyl(0.32, 0.48, 2.6, 0x7a5236, 0, 1.3, 0, { n: 8 }); q.ico(1.9, [0x4f9a50, 0x68b05a, 0x3f8a50][i % 3], 0, 3.9, 0); q.ico(1.2, [0x62ac58, 0x7cc068, 0x509a5a][i % 3], 0.9, 4.7, 0.5); } },
  vault: { r: 2, hit: [[-0.9, 0, 0.95, 2.2], [0.9, 0, 0.95, 2.2]], make: q => { [0xe0b46a, 0xcf9a4c, 0xe0b46a].forEach((c, i) => q.box(3.4 - i * 0.35, 0.62, 1.6 - i * 0.15, c, 0, 0.31 + i * 0.62, 0)); q.box(2.5, 0.36, 1.3, 0xf4efe4, 0, 2.02, 0); } },
  gym: { r: 3.1, hit: [[0, 0, 2.5, 3.2]], make: q => { for (const a of [-2, 0, 2]) for (const b of [-2, 0, 2]) q.cyl(0.11, 0.11, 3.2, 0x3a80cc, a, 1.6, b, { n: 6 }); for (const y of [1.1, 2.1, 3.1]) for (const a of [-2, 0, 2]) { q.cyl(0.1, 0.1, 4, 0xd8504a, a, y, 0, { n: 6, rx: Math.PI / 2 }); q.cyl(0.1, 0.1, 4, 0xe0b030, 0, y, a, { n: 6, rz: Math.PI / 2 }); } } },
  tyre: { r: 1.2, hit: [[0, 0, 0.95, 1.8]], make: (q, i) => q.tor(0.95, 0.38, [0xd8586e, 0xd8a83a, 0x4aa874, 0x7f68cc][i % 4], 0, 0.6, 0) },
  cone: { r: 0.7, hit: [[0, 0, 0.45, 1.2]], make: q => { q.con(0.5, 1.4, 0xf07a34, 0, 0.74, 0); q.cyl(0.26, 0.36, 0.28, 0xffffff, 0, 0.72, 0); q.box(1.05, 0.12, 1.05, 0xe06a2a, 0, 0.06, 0); } },
  goal: { r: 3.4, hit: [[-3, 0, 0.4, 3], [3, 0, 0.4, 3]], make: q => { for (const a of [-3, 3]) { q.cyl(0.14, 0.14, 3, 0xffffff, a, 1.5, 0, { n: 8 }); q.cyl(0.09, 0.09, 3.3, 0xe4e8ec, a, 1.45, -0.85, { n: 6, rx: 0.52 }); } q.box(6.2, 0.26, 0.26, 0xffffff, 0, 3, 0); for (let i = 0; i < 9; i++) q.box(0.05, 3.2, 0.05, 0xd4dce4, -2.4 + i * 0.6, 1.5, -0.9, { rx: 0.52 }); for (let i = 0; i < 4; i++) q.box(6, 0.05, 0.05, 0xd4dce4, 0, 0.4 + i * 0.75, -1.5 + i * 0.42); } },
  hoop: { r: 1.2, hit: [[0, 0, 0.5, 6]], make: q => { q.cyl(0.17, 0.22, 4.4, 0x4a5468, 0, 2.2, 0, { n: 8 }); q.box(2.6, 1.7, 0.16, 0xffffff, 0, 4.7, 0.5); q.box(1, 0.8, 0.05, 0xe0503a, 0, 4.5, 0.6); q.tor(0.55, 0.07, 0xf07a34, 0, 4, 1.2, { rx: Math.PI / 2 }); } },
  desks: { r: 1.5, hit: [[0, 0, 1.15, 1.7]], make: q => { for (const [x, y, z, a] of [[-0.3, 0, 0, 0.1], [0.3, 1.2, 0.05, 0.5]]) { q.box(1.7, 0.14, 1.2, 0xc89a5e, x, y + 1.1, z, { ry: a }); for (const i of [-0.7, 0.7]) for (const j of [-0.45, 0.45]) q.box(0.09, 1.1, 0.09, 0x6a7484, x + i * Math.cos(a) + j * Math.sin(a), y + 0.55, z - i * Math.sin(a) + j * Math.cos(a)); } } },
  schoolhouse: { r: 40, hit: Array.from({ length: 12 }, (_, i) => [-33 + i * 6, 0, 5.4, 20]), make: q => {
    q.box(72, 15, 10, 0xdccdae, 0, 7.5, 0); q.box(73.5, 1.2, 11.5, 0xb45a44, 0, 15.6, 0); q.box(13, 19, 11.4, 0xe6d9bc, 0, 9.5, 0); q.con(9.6, 5, 0xb45a44, 0, 21.4, 0, { n: 4, ry: Math.PI / 4 }); q.cyl(2.1, 2.1, 0.4, 0xffffff, 0, 15.6, 5.8, { rx: Math.PI / 2, n: 24 }); q.box(0.26, 1.4, 0.2, 0x222222, 0, 16.1, 6.1); q.box(1.1, 0.26, 0.2, 0x222222, 0.45, 15.6, 6.1);
    for (const sd of [-1, 1]) for (let f = 0; f < 3; f++) for (let i = 0; i < 7; i++) q.box(2.6, 2.3, 0.3, 0x7fb4d4, sd * (9.4 + i * 3.9), 3.4 + f * 4.4, 5.05); q.box(6, 4.6, 0.4, 0x5a6a80, 0, 2.3, 5.8); q.box(8.4, 0.6, 2.6, 0xb45a44, 0, 5, 6.6); for (let i = 0; i < 3; i++) q.box(9 + i * 1.4, 0.3, 2 + i * 0.9, 0xb8b0a0, 0, 0.75 - i * 0.3, 6.8 + i * 0.4);
  } },
  // river park
  bench: { r: 1.7, hit: [[-0.9, 0, 0.7, 1.2], [0.9, 0, 0.7, 1.2]], make: q => { q.box(3.4, 0.16, 1, 0xb07a48, 0, 0.9, 0); q.box(3.4, 0.7, 0.14, 0xb07a48, 0, 1.45, -0.5, { rx: -0.14 }); for (const x of [-1.3, 1.3]) q.box(0.2, 0.9, 0.9, 0x5a6474, x, 0.45, 0); } },
  bush: { r: 1.3, hit: [[0, 0, 1.15, 1.7]], make: (q, i) => { for (const [a, b, r] of [[-0.7, 0, 0.95], [0.6, 0.2, 1.05], [0, -0.5, 0.85]]) q.ico(r, [0x5a9a52, 0x4c8a4c][i % 2], a, r * 0.72, b); if (i % 2) for (const [x, y, z] of [[-0.6, 1.5, 0.5], [0.4, 1.7, 0.6], [0.9, 1.1, 0.9]]) q.sph(0.16, 0xffa8c4, x, y, z, { n: 6 }); } },
  lamp: { r: 0.6, hit: [[0, 0, 0.35, 6]], make: q => { q.cyl(0.14, 0.2, 5.6, 0x4a5468, 0, 2.8, 0, { n: 8 }); q.sph(0.5, 0xfff0c0, 0, 5.9, 0, { glow: 1.4 }); } },
  tent: { r: 2.4, hit: [[0, 0, 2, 2.6]], make: (q, i) => { q.con(2.7, 3, [0xe88a60, 0x5f9fd8, 0xd8b440][i % 3], 0, 1.5, 0, { n: 4, ry: Math.PI / 4, flat: true }); q.con(0.85, 1.8, 0x3a3344, 0, 0.88, 1.38, { n: 3, ry: Math.PI }); } },
  picnic: { r: 2, hit: [[0.9, -0.7, 0.6, 1]], make: (q, i) => { q.box(3.8, 0.07, 3.2, [0xd8707f, 0x6a9fd0][i % 2], 0, 0.06, 0); for (const z of [-1, 0, 1]) q.box(3.82, 0.08, 0.24, 0xf4efe4, 0, 0.065, z); q.box(1.1, 0.75, 0.85, 0xc88f48, 0.9, 0.45, -0.7); q.tor(0.36, 0.06, 0x9a6a30, 0.9, 0.85, -0.7); q.cyl(0.16, 0.16, 0.5, 0x5fb068, -0.8, 0.32, 0.4, { n: 8 }); q.cyl(0.45, 0.45, 0.07, 0xffffff, -0.2, 0.13, 0.5, { n: 12 }); } },
  bikes: { r: 2, hit: [[-0.9, 0, 0.7, 1.6], [0.9, 0, 0.7, 1.6]], make: q => { for (const x of [-1.2, 0, 1.2]) { for (const z of [-0.75, 0.75]) q.tor(0.52, 0.07, 0x2f3440, x, 0.56, z, { ry: Math.PI / 2 }); q.box(0.09, 0.09, 1.3, 0x4aa874, x, 0.95, 0); q.box(0.09, 0.7, 0.09, 0x4aa874, x, 1.05, 0.55); q.box(0.7, 0.07, 0.07, 0x2f3440, x, 1.42, 0.6); q.box(0.24, 0.1, 0.42, 0x2f3440, x, 1.2, -0.4); } q.box(3.6, 0.12, 0.12, 0x9aa4b4, 0, 0.6, 1.4); } },
  duckboat: { r: 3, float: true, hit: [], make: (q, i) => { q.sph(1.9, 0xf4f0e4, 0, 0.6, 0, { s: [0.85, 0.55, 1.2] }); q.cyl(0.42, 0.55, 1.7, 0xf4f0e4, 0, 1.9, 1.5, { rx: 0.15 }); q.sph(0.7, 0xf4f0e4, 0, 3, 1.75); q.box(0.5, 0.2, 0.6, 0xf0a030, 0, 2.9, 2.5); for (const k of [-1, 1]) q.box(0.1, 0.2, 0.2, 0x222222, k * 0.5, 3.15, 2.2); q.box(2.2, 0.16, 2, [0xd8586e, 0x5f9fd8][i % 2], 0, 2.6, -0.5); for (const x of [-0.9, 0.9]) q.cyl(0.07, 0.07, 1.6, 0xffffff, x, 1.8, -0.5, { n: 6 }); } },
  store: { r: 10, hit: [[-6, 0, 3.4, 9], [-2, 0, 3.4, 9], [2, 0, 3.4, 9], [6, 0, 3.4, 9]], make: q => { q.box(17, 5.4, 6.6, 0xe6ebe6, 0, 2.7, 0); q.box(17.4, 1.5, 7.2, 0x3f9a78, 0, 5.4, 0); q.box(17.5, 0.35, 7.3, 0xf0a040, 0, 4.75, 0); q.box(11, 3.1, 0.2, 0xa8dcf0, -1.8, 2, 3.35, { glow: 1.1 }); for (let i = 0; i < 5; i++) q.box(0.14, 3.2, 0.26, 0x5a6a74, -7 + i * 2.6, 2, 3.4); q.box(2.6, 3.4, 0.24, 0x88c0d8, 5.6, 1.9, 3.36); for (let i = 0; i < 4; i++) q.box(1.4, 0.6, 0.1, [0xff8a8a, 0xffd86a, 0x8ad0ff, 0xb0e08a][i], -5.6 + i * 2.6, 1, 3.5); for (const x of [-5, 0, 5]) { q.cyl(0.08, 0.08, 2.6, 0xffffff, x, 1.3, 6, { n: 6 }); q.con(1.8, 0.8, 0xe88a60, x, 2.9, 6, { n: 8, flat: true }); q.cyl(0.9, 0.9, 0.1, 0xf4efe4, x, 1, 6); } } },
  // subway
  pillar: { r: 1.6, hit: [[0, 0, 1.3, 9]], make: q => { q.box(1.8, 8, 1.8, 0xb0b8cc, 0, 4, 0); q.box(1.9, 1, 1.9, 0x4a6fb4, 0, 2.6, 0); q.box(2.3, 0.5, 2.3, 0x747e98, 0, 0.25, 0); q.box(1.2, 0.5, 0.1, 0xffffff, 0, 2.6, 0.98); } },
  seats: { r: 2.4, hit: [[-1.2, 0, 0.75, 1.3], [0, 0, 0.75, 1.3], [1.2, 0, 0.75, 1.3]], make: q => { for (let i = 0; i < 4; i++) { q.box(0.95, 0.14, 0.95, 0x4a90b8, -1.56 + i * 1.04, 0.9, 0); q.box(0.95, 0.8, 0.12, 0x4a90b8, -1.56 + i * 1.04, 1.36, -0.45); } q.box(4.2, 0.14, 0.2, 0x5a6478, 0, 0.75, 0); for (const x of [-1.6, 1.6]) q.box(0.16, 0.75, 0.7, 0x5a6478, x, 0.37, 0); } },
  gate: { r: 1.3, hit: [[0, 0.5, 0.65, 1.8], [0, -0.5, 0.65, 1.8]], make: q => { q.box(0.7, 1.6, 2.4, 0xb8c2d6, 0, 0.8, 0); q.box(0.76, 0.2, 2.5, 0x4a6fb4, 0, 1.62, 0); q.box(0.4, 0.06, 0.4, 0x5fe39c, 0, 1.76, 0.85, { glow: 2 }); q.box(0.8, 0.5, 0.08, 0xe05a5a, 0.55, 0.95, 0.1); } },
  vending: { r: 1.6, hit: [[-0.4, 0, 0.95, 3.8], [0.4, 0, 0.95, 3.8]], make: (q, i) => { const c = [0xc85060, 0x4a80c0, 0x3f9a68][i % 3]; q.box(2.2, 3.7, 1.6, c, 0, 1.85, 0); q.box(1.7, 1.9, 0.1, 0xc4ecff, -0.08, 2.4, 0.8, { glow: 1.25 }); for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) q.box(0.24, 0.36, 0.08, [0xff7a8a, 0xffd86a, 0x7fe0a8, 0x8ab8ff][(r + k) % 4], -0.7 + k * 0.4, 1.8 + r * 0.6, 0.88); q.box(1.3, 0.4, 0.08, 0x1c2434, 0, 0.7, 0.82); } },
  baggage: { r: 1.3, hit: [[0, 0, 0.95, 1.7]], make: (q, i) => { q.box(1.2, 1.5, 0.75, [0xc87f94, 0x68b0a0, 0xc8a048, 0x7f70c0][i % 4], 0, 0.9, 0, { ry: 0.3 }); q.box(0.9, 1, 0.65, [0x6a88c0, 0xc88060][i % 2], 0.85, 0.6, 0.55, { ry: -0.4 }); q.box(0.5, 0.4, 0.08, 0x3a4254, 0, 1.85, 0, { ry: 0.3 }); } },
  signpost: { r: 1, hit: [[0, 0, 0.4, 5]], make: q => { q.cyl(0.12, 0.14, 4.6, 0x5a6478, 0, 2.3, 0, { n: 8 }); q.box(3.4, 1, 0.18, 0x2a3c74, 0, 4.4, 0.1); q.box(1, 0.6, 0.06, 0xf0c040, -1, 4.4, 0.22); q.box(1.5, 0.16, 0.06, 0xffffff, 0.5, 4.55, 0.22); q.box(1.1, 0.12, 0.06, 0xc4d0ee, 0.3, 4.25, 0.22); } },
  train: { r: 14, hit: Array.from({ length: 7 }, (_, i) => [-10.5 + i * 3.5, 0, 2.5, 7]), make: (q, i) => { const c = [0x3f9a68, 0xd87838][i % 2]; q.box(23.4, 5, 4.6, 0xc4cbd8, 0, 3.6, 0); q.box(23.5, 0.9, 4.7, c, 0, 1.9, 0); q.box(23.5, 0.3, 4.7, c, 0, 5.3, 0); q.box(22, 0.7, 3.8, 0x3a4254, 0, 0.8, 0); q.box(21, 0.5, 3.4, 0x9aa4b8, 0, 6.3, 0); for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) { const x = -8.4 + k * 5.6; q.box(1.9, 3.1, 0.12, 0x9ca6b8, x, 3.3, sz * 2.32); for (const d of [-0.45, 0.45]) q.box(0.6, 1.3, 0.12, 0xbfeaff, x + d, 4, sz * 2.38, { glow: 1.5 }); q.box(2.5, 1.3, 0.12, 0xbfeaff, x + 2.8 > 11 ? 10.4 : x + 2.8, 4, sz * 2.34, { glow: 1.5, s: [x + 2.8 > 11 ? 0.4 : 1, 1, 1] }); } } },
  // amusement park
  cup: { r: 2.4, hit: [[0, 0, 1.9, 2]], make: (q, i) => { const c = [0xd8809f, 0x6fa8d0, 0xd8b84a, 0x86bc78][i % 4]; q.cyl(1.8, 1.2, 1.6, c, 0, 1.05, 0, { n: 18 }); q.cyl(1.55, 1.55, 0.1, 0xf8efe2, 0, 1.82, 0, { n: 18 }); q.tor(0.55, 0.16, c, 1.95, 1.1, 0); q.cyl(2.3, 2.3, 0.2, 0xf4efe6, 0, 0.1, 0, { n: 20 }); } },
  balloons: { r: 1.2, hit: [[0, 0, 0.85, 1.5]], make: q => { q.box(1.4, 1.2, 1.1, 0x80b8d8, 0, 0.6, 0); [[-0.7, 4.2, 0xe05a74], [0.1, 4.9, 0xe8bc3c], [0.8, 4.1, 0x5a9ad8], [0.2, 3.7, 0x8f78d8]].forEach(([a, y, c]) => { q.sph(0.62, c, a, y, 0); q.cyl(0.025, 0.025, y - 1.2, 0xffffff, a * 0.5, (y + 1.2) / 2, 0, { n: 4, rz: -a * 0.22 }); }); } },
  gift: { r: 1.2, hit: [[0, 0, 0.95, 1.6]], make: (q, i) => { q.box(1.6, 1.5, 1.6, [0x8f78d8, 0x5fb888, 0xd89048, 0x5a9ad8][i % 4], 0, 0.75, 0); q.box(1.65, 1.55, 0.36, 0xf8f0e4, 0, 0.76, 0); q.box(0.36, 1.55, 1.65, 0xf8f0e4, 0, 0.76, 0); for (const k of [-1, 1]) q.tor(0.26, 0.08, 0xf8f0e4, k * 0.24, 1.72, 0, { ry: k * 0.5 }); } },
  candy: { r: 0.8, hit: [[0, 0, 0.45, 5]], make: (q, i) => { const c = [0xd8586e, 0x5a9ad8][i % 2]; for (let k = 0; k < 7; k++) q.cyl(0.24, 0.24, 0.7, k % 2 ? 0xffffff : c, 0, 0.35 + k * 0.7, 0, { n: 10 }); q.sph(0.55, 0xffdc7a, 0, 5.2, 0, { glow: 1.4 }); } },
  stall: { r: 2.6, hit: [[-1.1, 0, 1.2, 3.8], [1.1, 0, 1.2, 3.8]], make: (q, i) => { const c = [0xd8586e, 0x4a9a88, 0xd8943c][i % 3]; q.box(4.2, 1.3, 2.2, 0xf0e2d0, 0, 0.65, 0); q.box(4.4, 0.16, 2.5, c, 0, 1.36, 0); for (const x of [-1.95, 1.95]) for (const z of [-0.95, 0.95]) q.box(0.13, 2, 0.13, 0xffffff, x, 2.3, z); for (let k = 0; k < 6; k++) q.box(0.78, 0.14, 3, k % 2 ? 0xffffff : c, -1.95 + k * 0.78, 3.5, 0.1, { rx: 0.2 }); for (let k = 0; k < 3; k++) q.sph(0.26, [0xffa8c8, 0xffe08a, 0xa8d8ff][k], -1.1 + k * 1.1, 1.7, 0.4, { n: 8 }); } },
  carousel: { r: 6.5, hit: [[0, 0, 5.2, 9]], make: q => { q.cyl(5.4, 5.6, 0.5, 0xe8c8d4, 0, 0.25, 0, { n: 24 }); q.cyl(1.1, 1.1, 5.4, 0xf4e4c8, 0, 3, 0, { n: 14 }); for (let i = 0; i < 12; i++) { const a = i * 0.5236; q.cyl(0.09, 0.09, 5, 0xe8bc4a, Math.sin(a) * 4.3, 2.9, Math.cos(a) * 4.3, { n: 6 }); if (i % 2) continue; const y = 1.7 + (i % 4) * 0.2, x = Math.sin(a) * 4.3, z = Math.cos(a) * 4.3; q.box(0.55, 0.75, 1.5, [0xffffff, 0xd8a0b8, 0xa0c0e0][i / 2 % 3], x, y, z, { ry: a + Math.PI / 2 }); q.box(0.42, 0.95, 0.5, [0xffffff, 0xd8a0b8, 0xa0c0e0][i / 2 % 3], x + Math.cos(a) * 0.8, y + 0.6, z - Math.sin(a) * 0.8, { ry: a + Math.PI / 2 }); } q.con(6.4, 2.8, 0xd8586e, 0, 6.8, 0, { n: 12, flat: true }); q.cyl(6.3, 6.3, 0.6, 0xf4e4c8, 0, 5.3, 0, { n: 12 }); q.sph(0.5, 0xffdc7a, 0, 8.4, 0, { glow: 1.6 }); } },
  castle: { r: 24, hit: [[-18, 0, 4, 20], [-11, 0, 4, 20], [-5, 0, 4, 20], [0, 0, 4, 20], [5, 0, 4, 20], [11, 0, 4, 20], [18, 0, 4, 20]], make: q => { q.box(34, 9, 6, 0xe8d8e0, 0, 4.5, 0); for (const [x, h, r] of [[7, 17, 2.8], [18, 14, 3.2]]) for (const sd of [-1, 1]) { q.cyl(r, r, h, 0xf0e4ea, sd * x, h / 2, 1.4, { n: 14 }); q.con(r * 1.35, 5.4, x === 18 ? 0xd880a4 : 0x8478c8, sd * x, h + 2.7, 1.4, { n: 14 }); q.box(1, 1.8, 0.2, 0x7a6a9a, sd * x, h * 0.62, 1.4 + r); } for (let i = 0; i < 9; i++) q.box(1.8, 1.4, 1.4, 0xf0e4ea, -14.4 + i * 3.6, 9.7, 2.3); q.box(6.4, 6, 0.4, 0x6a5a88, 0, 3, 3.1); q.cyl(3.2, 3.2, 0.4, 0x6a5a88, 0, 6, 3.1, { rx: Math.PI / 2, n: 18 }); q.cyl(3.4, 3.4, 9, 0xf0e4ea, 0, 13, 0, { n: 14 }); q.con(4.8, 6.4, 0x8478c8, 0, 20.6, 0, { n: 14 }); } },
  wheelbase: { r: 9, hit: [[-7, 0, 1.2, 20], [7, 0, 1.2, 20]], make: q => { for (const s of [-1, 1]) for (const z of [-1.2, 1.2]) q.cyl(0.4, 0.6, 21, 0xd880a4, s * 3.7, 9.6, z, { rz: s * 0.38, n: 8 }); q.box(18, 0.8, 5, 0xc8b0bc, 0, 0.4, 0); } },
  wheel: { r: 0, y: 19, spin: 'z', hit: [], make: q => { for (const z of [-1, 1]) q.tor(14, 0.32, 0xf0e4ea, 0, 0, z, { n: 40 }); for (let i = 0; i < 6; i++) q.cyl(0.17, 0.17, 28, 0xe8a8c0, 0, 0, 0, { rz: i * Math.PI / 6, n: 6 }); q.cyl(1, 1, 3, 0xe8bc4a, 0, 0, 0, { rx: Math.PI / 2 }); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; q.sph(1.5, [0xd8586e, 0xd8b03c, 0x5a9ad8, 0x5fb888][i % 4], Math.cos(a) * 14, Math.sin(a) * 14, 0, { n: 10 }); } } },
  // snowy mountain
  pine: { r: 1.6, hit: [[0, 0, 0.7, 6]], make: (q, i) => { q.cyl(0.3, 0.45, 2, 0x5f4636, 0, 0.9, 0, { n: 7 }); [[2.1, 2.6, 2.6], [1.7, 2.3, 4.1], [1.15, 2, 5.5]].forEach(([r, h, y], j) => { q.con(r, h, [0x3f6f6a, 0x4a7a72][i % 2], 0, y, 0, { n: 8, flat: true }); q.con(r * 0.74, h * 0.62, 0xe6eef6, 0, y + h * 0.22, 0, { n: 8, flat: true }); }); } },
  pile: { r: 1.8, hit: [[0, 0, 1.5, 1.6]], make: q => { q.ico(1.6, 0xe4ecf4, -0.5, 0.3, 0); q.ico(1.25, 0xd4e0ec, 0.95, 0.2, 0.2); } },
  icicle: { r: 1.6, hit: [[0, 0, 1.3, 4]], make: q => { q.con(0.95, 4.4, 0x8cc4e4, 0, 2.1, 0, { n: 5, flat: true }); q.con(0.62, 2.8, 0xa4d4ec, 0.95, 1.3, 0.3, { n: 5, flat: true }); q.con(0.52, 2.1, 0x78b4dc, -0.85, 1, 0.4, { n: 5, flat: true }); } },
  snowman: { r: 1.3, hit: [[0, 0, 1.15, 4]], make: q => { q.sph(1.15, 0xe8eef6, 0, 0.95, 0); q.sph(0.82, 0xe8eef6, 0, 2.45, 0); q.sph(0.56, 0xe8eef6, 0, 3.55, 0); q.con(0.12, 0.6, 0xe88a48, 0, 3.55, 0.75, { rx: Math.PI / 2 }); q.cyl(0.42, 0.42, 0.6, 0x3a4a6c, 0, 4.25, 0); q.cyl(0.7, 0.7, 0.08, 0x3a4a6c, 0, 3.98, 0); q.tor(0.64, 0.17, 0xc85a5a, 0, 3.05, 0, { rx: Math.PI / 2 }); for (const k of [-1, 1]) { q.sph(0.07, 0x222222, k * 0.2, 3.7, 0.5, { n: 6 }); q.cyl(0.05, 0.05, 1.4, 0x5f4636, k * 1.2, 2.7, 0, { rz: -k * 1, n: 5 }); } } },
  snowlog: { r: 2, hit: [[-1.2, 0, 0.7, 1.2], [0, 0, 0.7, 1.2], [1.2, 0, 0.7, 1.2]], make: q => { q.cyl(0.55, 0.6, 3.8, 0x7a5840, 0, 0.6, 0, { rz: Math.PI / 2, n: 9 }); q.box(3.5, 0.3, 0.75, 0xe8eef6, 0, 1.12, 0); q.cyl(0.42, 0.42, 0.05, 0xc89a68, 1.93, 0.6, 0, { rz: Math.PI / 2 }); } },
  igloo: { r: 4.4, hit: [[0, 0, 3.6, 4]], make: q => { q.dome(3.6, 0xd4e2ee, 0, 0, 0, { n: 16, flat: true }); for (let i = 0; i < 3; i++) q.tor(3.62 * Math.cos(0.32 + i * 0.34), 0.05, 0x98b4cc, 0, 3.62 * Math.sin(0.32 + i * 0.34), 0, { rx: Math.PI / 2, n: 24 }); q.cyl(1.35, 1.35, 1.8, 0xc4d6e6, 0, 0.7, 3.6, { rx: Math.PI / 2, n: 14 }); q.cyl(0.95, 0.95, 0.1, 0x2a3c5c, 0, 0.7, 4.52, { rx: Math.PI / 2, n: 14 }); } },
  lodge: { r: 9, hit: [[-4.4, 0, 3.6, 9], [0, 0, 3.6, 9], [4.4, 0, 3.6, 9]], make: q => { for (let i = 0; i < 7; i++) q.cyl(0.42, 0.42, 13, i % 2 ? 0x8a6448 : 0x7a5840, 0, 0.45 + i * 0.8, 3, { rz: Math.PI / 2, n: 8 }); q.box(12.6, 5.6, 6, 0x7a5840, 0, 2.8, 0); for (const k of [-1, 1]) q.box(14.4, 0.6, 5.6, 0xe0e8f0, 0, 7, k * 2.1, { rx: k * 0.72 }); q.box(2.2, 3.4, 0.3, 0x4e3828, 0, 1.7, 3.5); for (const x of [-4, 4]) q.box(2, 1.6, 0.3, 0xffd88a, x, 3, 3.5, { glow: 1.7 }); q.box(1.4, 4, 1.4, 0x7f8898, 4, 8, -1); } },
  // volcano
  boulder: { r: 1.8, hit: [[0, 0, 1.5, 2.4]], make: (q, i) => { q.ico(1.7, [0x64494f, 0x54404a][i % 2], 0, 0.8, 0, { n: 0 }); q.ico(0.95, 0x7a5a5c, 1.2, 0.45, 0.6, { n: 0 }); } },
  spire: { r: 1.7, hit: [[0, 0, 1.4, 5]], make: q => { q.con(1.15, 5, 0x4a363e, 0, 2.4, 0, { n: 5, flat: true }); q.con(0.8, 3, 0x584048, 1.1, 1.4, 0.3, { n: 5, flat: true }); q.con(0.34, 1.3, 0xff7a1e, 0, 4.35, 0, { n: 5, glow: 1.7 }); } },
  pool: { r: 3, hit: [[0, 0, 2.2, 0.9]], make: q => { for (let i = 0; i < 11; i++) { const a = i * 0.571; q.ico(0.62 + (i % 3) * 0.12, i % 2 ? 0x4a363e : 0x5e464c, Math.cos(a) * 2.5, 0.2, Math.sin(a) * 2.5, { n: 0 }); } q.cyl(2.4, 2.4, 0.4, 0xff5a14, 0, 0.12, 0, { n: 18, glow: 1.5 }); q.cyl(1.2, 1.3, 0.44, 0xffa030, 0.4, 0.13, 0.2, { n: 12, glow: 1.9 }); for (const [x, z, r] of [[-0.9, 0.9, 0.3], [1.3, -0.9, 0.22], [-0.4, -1.3, 0.25]]) q.sph(r, 0xffb040, x, 0.35, z, { n: 7, glow: 1.9 }); } },
  bones: { r: 2, hit: [[0, 0, 1, 1.6]], make: q => { q.sph(0.95, 0xd8c8b0, 0, 0.8, 0, { s: [0.9, 0.85, 1.1] }); q.box(0.9, 0.5, 0.8, 0xc8b8a0, 0, 0.45, 0.85); for (const k of [-1, 1]) { q.sph(0.24, 0x2a1c22, k * 0.36, 0.95, 0.86, { n: 7 }); q.con(0.2, 1.1, 0xb8a890, k * 0.75, 1.5, -0.3, { rz: -k * 0.7, n: 6 }); } for (let i = 0; i < 4; i++) q.tor(0.7 - i * 0.08, 0.1, 0xd8c8b0, 0, 0.1, -1.4 - i * 0.7, { n: 10 }); } },
  crater: { r: 15, hit: [[0, 0, 12, 14]], make: q => { q.cyl(5, 13, 14, 0x563e46, 0, 6.4, 0, { n: 11, flat: true }); q.cyl(4.3, 4.3, 0.6, 0xff8a24, 0, 13.4, 0, { n: 11, glow: 2.2 }); for (const [a, w] of [[0, 2], [0.9, 1.4], [-1.1, 1.6], [2.8, 1.6]]) q.box(w, 15.6, 0.5, 0xff5a14, Math.sin(a) * 8.95, 6.5, Math.cos(a) * 8.95, { rx: -0.52, ry: a, glow: 1.6 }); } }
};

/* ---------- laying out a map ---------- */
const Lay = {
  begin() { this.sets = {}; this.taken = []; this.flat = new Shape(); this.turn = []; },
  near(x, z, r) { return this.taken.some(t => Math.hypot(t.x - x, t.z - z) < t.r + r); },
  put(id, x, z, ry = 0, s = 1) {
    const T = THINGS[id], y = (T.float ? World.WATER : World.heightAt(x, z)) + (T.y || 0), c = Math.cos(ry), n = Math.sin(ry); (this.sets[id] || (this.sets[id] = [])).push({ x, y, z, ry, s }); this.taken.push({ x, z, r: T.r * s });
    for (const [a, b, r, h] of T.hit) World.addCollider(x + (a * c + b * n) * s, z + (-a * n + b * c) * s, r * s, h * s);
  },
  // `n` of them anywhere there is room to walk around them; small screens get a little fewer
  many(id, n, ang = 'any', lo = 0.9, hi = 1.15) {
    n = Math.round(n * Math.max(0.6, Math.min(1, GFX.q.propDensity))); for (let i = 0, g = 0; i < n && g < n * 30; g++) {
      const a = Math.random() * U.TAU, d = Math.sqrt(Math.random()) * (World.RADIUS - 7), x = Math.cos(a) * d, z = Math.sin(a) * d, s = U.rand(lo, hi), T = THINGS[id], wet = World.lakeAt(x, z);
      if (d < 9 + T.r || this.near(x, z, T.r * s + 2.6) || (T.float ? wet > 0.6 : wet < 1.12)) continue; if (World.S.amp && World.slopeAt(x, z) > 0.22) continue;
      this.put(id, x, z, ang === 'any' ? Math.random() * U.TAU : ang === 'front' ? U.rand(-0.35, 0.35) : 0, s); i++;
    }
  },
  // paint on level ground
  rect(w, d, hex, x, z, ry = 0, up = 0) { this.flat.add(new THREE.PlaneGeometry(w, d), hex, x, 0.025 + up, z, { rx: -Math.PI / 2, rz: ry }); },
  shape(s, hex, x, z, up = 0) { this.flat.add(new THREE.ShapeGeometry(s, 24), hex, x, 0.025 + up, z, { rx: -Math.PI / 2 }); },
  disc(r, hex, x, z, up = 0, in_ = 0) { this.flat.add(in_ ? new THREE.RingGeometry(in_, r, 48) : new THREE.CircleGeometry(r, 40), hex, x, 0.025 + up, z, { rx: -Math.PI / 2 }); },
  oval(hx, r0, r1, hex, up) { const o = (p, r) => { p.moveTo(-hx, -r); p.lineTo(hx, -r); p.absarc(hx, 0, r, -Math.PI / 2, Math.PI / 2, false); p.lineTo(-hx, r); p.absarc(-hx, 0, r, Math.PI / 2, Math.PI * 1.5, false); return p; }, s = o(new THREE.Shape(), r1); s.holes.push(o(new THREE.Path(), r0)); this.shape(s, hex, 0, 0, up); },
  // a strip that follows the ground
  road(pts, w, hex, up = 0.07, glow = 0) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1]))), n = Math.round(cv.getLength() / 1.1), P = [], N = [], I = [], m = Math.max(1, Math.round(w / 1.4));
    for (let i = 0; i <= n; i++) { const p = cv.getPointAt(i / n), t = cv.getTangentAt(i / n); for (let j = 0; j <= m; j++) { const k = (j / m - 0.5) * w, x = p.x - t.z * k, z = p.z + t.x * k, v = World.normalAt(x, z); P.push(x, World.heightAt(x, z) + up, z); N.push(v.x, v.y, v.z); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); this.flat.add(g, hex, 0, 0, 0, glow ? { glow } : {});
  },
  // small stuff you walk through
  tufts(geo, hex, n, f, wind) {
    const L = []; n = Math.round(n * GFX.q.propDensity); for (let i = 0; i < n; i++) { const a = Math.random() * U.TAU, d = Math.sqrt(Math.random()) * (World.RADIUS + 4), x = Math.cos(a) * d, z = Math.sin(a) * d; if (World.lakeAt(x, z) < 1.05) continue; L.push(Object.assign({ x, z, ry: Math.random() * U.TAU }, f(World.heightAt(x, z)))); }
    const m = GFX.standard(hex, { roughness: 1, flatShading: true }); World._addInstanced(geo, wind ? GFX.wind(m, 0.16, 2) : m, L, { cast: false, tint: 0.16 });
  },
  end() {
    const mat = GFX.standard(0xffffff, { vertexColors: true, roughness: 0.88 });
    for (const id in this.sets) {      // up to four colour versions of one thing
      const T = THINGS[id], kinds = Math.min(T.make.length > 1 ? 4 : 1, this.sets[id].length); for (let k = 0; k < kinds; k++) {
        const L = this.sets[id].filter((_, i) => i % kinds === k), q = new Shape(0.2); T.make(q, k); const spin = T.spin, at = L[0], m = World._addInstanced(q.geometry(), mat, spin ? [{ x: 0, y: 0, z: 0, s: at.s }] : L, { tint: L.length > 3 ? 0.07 : 0 });
        if (spin) { m.position.set(at.x, at.y, at.z); World.spins.push({ m, axis: spin }); }
      }
    }
    if (this.flat.list.length) { const m = new THREE.Mesh(this.flat.geometry(), GFX.standard(0xffffff, { vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = GFX.q.shadows; World.group.add(m); }
  },

  school() {
    this.oval(24, 27, 40, 0xb8664e, 0); for (let i = 0; i < 7; i++) this.oval(24, 27 + i * 2.16, 27.16 + i * 2.16, 0xf0e8dc, 0.012);                       // running track
    this.rect(0.2, 54, 0xf4efe4, 0, 0, 0, 0.004); this.disc(7, 0xf4efe4, 0, 0, 0.004, 6.8); for (const s of [-1, 1]) { this.rect(8, 0.2, 0xf4efe4, s * 34, 8, 0, 0.004); this.rect(8, 0.2, 0xf4efe4, s * 34, -8, 0, 0.004); this.rect(0.2, 16.2, 0xf4efe4, s * 30, 0, 0, 0.004); }
    this.rect(26, 17, 0x4f8a72, 62, 52); for (const [w, d, x, z] of [[24, 0.2, 62, 44.5], [24, 0.2, 62, 59.5], [0.2, 15, 50, 52], [0.2, 15, 74, 52], [0.2, 15, 62, 52]]) this.rect(w, d, 0xf4efe4, x, z, 0, 0.01); this.put('hoop', 49, 52, Math.PI / 2); this.put('hoop', 75, 52, -Math.PI / 2);      // basketball
    this.put('schoolhouse', 0, -66); this.put('goal', -42, 0, Math.PI / 2); this.put('goal', 42, 0, -Math.PI / 2); for (const x of [-60, -50, 50, 60]) this.put('tree', x, -52);
    this.many('gym', 5); this.many('vault', 13); this.many('desks', 10); this.many('tyre', 22); this.many('cone', 20); this.many('tree', 40); this.many('bench', 12);
    this.tufts(new THREE.ConeGeometry(1, 1, 4), 0x93a45c, 340, y => ({ y: y + 0.2, s: U.rand(0.14, 0.3), sy: U.rand(0.4, 0.7) }), true); this.tufts(new THREE.DodecahedronGeometry(1, 0), 0xa89468, 200, y => ({ y: y + 0.06, s: U.rand(0.08, 0.2) }));
  },
  park() {
    const way = [[-100, -30], [-60, -16], [-24, -14], [10, -26], [44, -10], [70, 22], [64, 62], [30, 92]]; this.road(way, 5, 0xb8705a); this.road(way, 0.24, 0xf4efe4, 0.1); this.road([[-8, -98], [2, -60], [-2, -20], [8, 14], [28, 40], [22, 70], [-4, 98]], 3.4, 0xd0c4a4, 0.055); this.road([[100, -40], [60, -44], [24, -56], [-30, -70], [-70, -66]], 3.4, 0xd0c4a4, 0.055);
    this.put('store', 30, -72, 0.1); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; this.put('duckboat', World.LAKE.x + Math.cos(a) * 14, World.LAKE.z + Math.sin(a) * 14, a); }
    this.many('tent', 11, 'front'); this.many('picnic', 15); this.many('bench', 14); this.many('bikes', 8); this.many('bush', 34); this.many('lamp', 20); this.many('tree', 46);
    this.tufts(new THREE.ConeGeometry(1, 1, 4), 0x8aac50, 1300, y => ({ y: y + 0.28, s: U.rand(0.2, 0.46), sy: U.rand(0.5, 0.95) }), true); this.tufts(new THREE.IcosahedronGeometry(1, 0), 0xf4e9d0, 220, y => ({ y: y + 0.4, s: U.rand(0.12, 0.2) }), true); this.tufts(new THREE.IcosahedronGeometry(1, 0), 0xd890a8, 180, y => ({ y: y + 0.4, s: U.rand(0.12, 0.2) }), true);
  },
  subway() {
    for (const z of [-34, 38]) { this.rect(230, 9, 0x353d54, 0, z); for (const k of [-1.4, 1.4]) this.rect(230, 0.3, 0x9aa4b8, 0, z + k, 0, 0.012); for (let i = 0; i < 76; i++) this.rect(0.7, 4.6, 0x4c566e, -112 + i * 3, z, 0, 0.006); for (const k of [-6, 6]) { this.rect(230, 1.1, 0xd8b03c, 0, z + k); } for (const x of [-78, -52.6, 14, 39.4]) this.put('train', x + (z > 0 ? 24 : 0), z); }
    for (const z of [-66, 2, 70]) { this.rect(200, 0.5, 0xd8b03c, 0, z, 0, 0.004); } this.rect(0.5, 190, 0xd8b03c, 0, 0, 0, 0.004); for (const [x, z] of [[-20, 2], [20, 2], [-20, -66], [20, -66], [-20, 70], [20, 70]]) this.disc(1.2, 0xd8b03c, x, z, 0.004);
    for (const z of [-82, -52, -17, 21, 56, 86]) for (let x = -84; x <= 84; x += 24) if (Math.hypot(x, z) < 97 && Math.hypot(x, z) > 12) this.put('pillar', x, z); for (let i = 0; i < 7; i++) { this.put('gate', -9 + i * 3, 13.5); this.put('gate', -9 + i * 3, -58); }
    this.many('seats', 16, 'front'); this.many('vending', 14, 'front'); this.many('baggage', 26); this.many('signpost', 12, 'front'); this.many('cone', 10);
  },
  fair() {
    this.disc(16, 0xc87f94, 0, 0, 0, 14.6); this.disc(6, 0xd8b060, 0, 0, 0, 5.2); for (let i = 0; i < 8; i++) { const a = i * 0.7854; this.rect(1.1, 30, [0xc87f94, 0x7f9ac4, 0xd0ac58, 0x7fb088][i % 4], Math.sin(a) * 32, Math.cos(a) * 32, a); }
    this.put('castle', 0, -64); this.put('wheelbase', -58, -30); this.put('wheel', -58, -30); this.put('carousel', 44, -22); this.put('carousel', -34, 44);
    this.many('cup', 16); this.many('stall', 14, 'front'); this.many('balloons', 14); this.many('candy', 26); this.many('gift', 22); this.many('tree', 18); this.many('bench', 8);
    this.tufts(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0xf4d8e0, 420, y => ({ y: y + 0.05, s: U.rand(0.14, 0.3) })); this.tufts(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 0x9ac0dc, 260, y => ({ y: y + 0.05, s: U.rand(0.14, 0.3) }));
  },
  snow() {
    this.road([[-96, 10], [-50, 2], [-14, 12], [16, 2], [30, -28], [10, -62], [-20, -96]], 4, 0x93a6be, 0.05); this.road([[16, 2], [50, 24], [92, 30]], 4, 0x93a6be, 0.05);
    this.put('lodge', -26, -46, 0.3); this.put('igloo', 34, 34, -0.4); this.put('igloo', -52, 48, 0.5);
    this.many('pine', 70); this.many('icicle', 28); this.many('pile', 26); this.many('snowman', 13, 'front'); this.many('snowlog', 14);
    this.tufts(new THREE.IcosahedronGeometry(1, 0), 0xc4d2e0, 420, y => ({ y: y + 0.02, s: U.rand(0.2, 0.55), sy: U.rand(0.12, 0.26) })); this.tufts(new THREE.ConeGeometry(1, 1, 4), 0x6f8f98, 260, y => ({ y: y + 0.26, s: U.rand(0.12, 0.26), sy: U.rand(0.5, 0.9) }), true);
  },
  fire() {
    for (let i = 0; i < 16; i++) { const a = i * 0.7 + 0.3, d = 14 + i * 5.2, x = Math.cos(a * 2.3) * d, z = Math.sin(a * 2.3) * d, p = [[x, z]]; let b = a * 3; for (let k = 0; k < 4; k++) { b += U.rand(-0.7, 0.7); const l = p[p.length - 1]; p.push([l[0] + Math.cos(b) * 5, l[1] + Math.sin(b) * 5]); } this.road(p, 0.55, 0xff5a14, 0.05, 1.5); }
    this.put('crater', 6, -58); this.put('crater', -66, 40, 1, 0.8);
    this.many('pool', 22, 'any', 0.75, 1.1); this.many('boulder', 40, 'any', 0.7, 1.3); this.many('spire', 40); this.many('bones', 9);
    this.tufts(new THREE.DodecahedronGeometry(1, 0), 0x4c3840, 600, y => ({ y: y + 0.08, s: U.rand(0.14, 0.42) })); this.tufts(new THREE.DodecahedronGeometry(1, 0), 0x8a6a62, 260, y => ({ y: y + 0.08, s: U.rand(0.1, 0.3) }));
  }
};

/* ---------- moving on ---------- */
const Stage = {
  idx: 0, course: COURSES[0], wait: 0, t: 0,

  // the menu already stands on the first map of the next run
  prepare() { this.course = COURSES[(U.store('course') || 0) % COURSES.length]; this.idx = 0; this.wait = 0; if (World.id !== this.course[0]) this.load(this.course[0]); else this.cast(World.id); },
  begin() { this.prepare(); U.store('course', ((U.store('course') || 0) + 1) % COURSES.length); },
  load(id) { World.load(id); Enemies.pools = {}; this.cast(id); if (Game.renderer) Game.renderer.compile(Game.scene, Game.camera); },
  cast(id) { Villains.load(id).then(() => { const n = this.course[this.course.indexOf(id) + 1]; if (n && World.id === id) Villains.load(n); }); },       // the sculpted monsters of this map, then those of the next
  last() { return this.idx === 3; },

  bossDown(n) { if (n < 3) { this.wait = 4.2; Loot.magnetize(); } },      // everything on the ground flies to you before you leave
  go(i) { this.wait = 0; this.t = 0; this.next = i; this.swapped = false; Game.state = 'travel'; TouchCtl.release(); const el = document.getElementById('travel'), n = STAGES[this.course[i]].name; el.innerHTML = `<small>${i + 1} / 4</small><b>${n}</b>${i === 3 ? '<i>마지막 보스가 기다린다</i>' : ''}`; el.classList.add('on'); SFX.wave(); },

  // called every frame with real time
  update(dt) {
    if (Game.state === 'playing' && this.wait > 0 && (this.wait -= dt) <= 0) { if (Enemies.boss || !Player.alive) this.wait = 1; else this.go(this.idx + 1); return; }
    if (Game.state !== 'travel') return; this.t += dt;
    if (!this.swapped && this.t > 0.45) {
      this.swapped = true; for (const it of Loot.list.slice()) { if (it.kind === 'chest') Loot.collect(it); else if (it.kind === 'xp') { const l = Player.addXp(it.value); if (l > 0) Game.queueLevelUps(l); } else if (it.kind === 'gold') Player.gold += Math.round(it.value * Player.stats.goldMul); else Player.heal(it.value); } Loot.clear();
      Enemies.clear(); this.idx = this.next; this.load(this.course[this.idx]);
      Player.pos.set(0, World.heightAt(0, 0), 0); Player.vel.set(0, 0, 0); Game._snapCamera(); Enemies.spawnTimer = 8;
    }
    if (this.swapped && this.t > 1.7) { document.getElementById('travel').classList.remove('on'); Game.state = 'playing'; Game.lockPointer(); }
  }
};
