/* ============================================================
   알 훔치기 — base and six zones on one straight road. Placeholder shapes only
   ============================================================ */
'use strict';

const C = hex => new THREE.Color(hex).convertSRGBToLinear();
const Mat = (hex, o) => { const p = Object.assign({ roughness: 0.85, metalness: 0 }, o); if (p.emissive !== undefined) p.emissive = C(p.emissive); return new THREE.MeshStandardMaterial(Object.assign({ color: C(hex) }, p)); };

const World = {
  solids: [], nests: [], zones: [], cur: 0,

  sign(lines, w, h, bg = '#1d2a44', fg = '#ffffff') {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
    lines.forEach(([t, size], i) => { let s = c.height * size; do { g.font = `900 ${s}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`; s *= 0.95; } while (g.measureText(t).width > c.width * 0.92); g.fillText(t, c.width / 2, c.height * (i + 0.5) / lines.length + (lines.length > 1 ? (i ? -1 : 1) * c.height * 0.05 : 0)); });
    const x = new THREE.CanvasTexture(c); x.encoding = THREE.sRGBEncoding; x.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: x, toneMapped: false, side: THREE.DoubleSide }));
  },

  // ---- looks of the zones: sky, ground, the strip of base/passage, low walls, light
  THEME: {
    school: { sky: 0x9fdcff, out: 0x8fce6a, road: 0xe9cf9a, rest: 0xb9e08f, wall: 0xd98a63, cap: 0xfff1dc, line: 0xffffff, hemi: 0.62, sun: 1.75, sunc: 0xffefd0 },
    park: { sky: 0xa8e4f2, out: 0x5fb6dc, road: 0xa9d983, rest: 0xd9c9a4, wall: 0xb9c2cc, cap: 0xffffff, line: 0xf6f0d8, hemi: 0.66, sun: 1.7, sunc: 0xfff3dc },
    subway: { sky: 0x39456b, out: 0x2b3350, road: 0xb9c0cf, rest: 0xa7aec2, wall: 0x4a6fc4, cap: 0xdfe6f5, line: 0xffd23d, hemi: 0.86, sun: 1.15, sunc: 0xe6ecff },
    fair: { sky: 0xffc7dc, out: 0x9cd67a, road: 0xf6d9b8, rest: 0xffe6ee, wall: 0xff7fa8, cap: 0xffffff, line: 0xffffff, hemi: 0.64, sun: 1.65, sunc: 0xffe6d0 },
    snow: { sky: 0xc9e4f7, out: 0xe4eff8, road: 0xdbe8f3, rest: 0xc4d6e6, wall: 0x86a9c9, cap: 0xffffff, line: 0x9cc4e4, hemi: 0.6, sun: 1.35, sunc: 0xf2f6ff },
    fire: { sky: 0x5a2a35, out: 0x3b2630, road: 0x8a6a62, rest: 0x75564f, wall: 0x4a343c, cap: 0xff8a3d, line: 0xffb45e, hemi: 0.95, sun: 1.45, sunc: 0xffc79a }
  },

  build(scene) {
    this.scene = scene; for (const z of ZONES) this.zones.push(this.make(z)); this.base = this.zones[0].group; this.place(0);
  },

  make(z) {
    const T = this.THEME[z.id], L = LANE.len, H = LANE.half, k = z.i, G = new THREE.Group(), solids = [], cache = {}; this.scene.add(G);
    // one material per colour, so that the whole zone can be melted into a few meshes afterwards
    const M = (hex, o) => { const key = hex + JSON.stringify(o || 0); return cache[key] || (cache[key] = Mat(hex, o)); };
    const put = (geo, mat, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (o.ry) m.rotation.y = o.ry; if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz; if (o.s) m.scale.set(...o.s); m.castShadow = o.cast !== false; m.receiveShadow = !!o.get; (o.to || G).add(m); if (o.live || o.to) m.userData.live = true; return m; };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), con = (r, h, n = 10) => new THREE.ConeGeometry(r, h, n), sph = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
    const over = y => ({ polygonOffset: true, polygonOffsetFactor: -y * 50, polygonOffsetUnits: -y * 50 }), flat = (w, d, hex, x, z, y, o) => put(new THREE.PlaneGeometry(w, d), M(hex, Object.assign(over(y), o)), x, y, z, { rx: -Math.PI / 2, cast: false, get: true });
    const solid = (x, z, r, top = 99, box) => solids.push({ x, z, r, top, box });      // lower than a jump: `top` is its height, `box` a top you can stand on
    const block = (x, z, w, d, h, ry, col, lid) => { put(box(w, h, d), M(col), x, h / 2, z, { ry }); if (lid) put(box(w + 0.15, 0.22, d + 0.15), M(lid), x, h, z, { ry }); solid(x, z, Math.max(w, d) * 0.47, h + 0.05, { c: Math.cos(ry), s: Math.sin(ry), w: w / 2 + 0.1, d: d / 2 + 0.2 }); };
    const K = { G, M, put, box, cyl, con, sph, ico, flat, solid, block, H, L, T };

    // ground: the country all round, the road, and the resting strip in front of the safe line
    const front = k ? 11 : 30; flat(400, k ? LANE.pitch : 260, T.out, 0, k ? front + 12 - LANE.pitch / 2 : -10, 0); flat(H * 2 + 4, L + 2, T.road, 0, -L / 2, 0.03); flat(46, k ? 22 : 30, T.rest, 0, k ? 11 : 15, 0.03); if (k) flat(13, 14, T.rest, 0, 28, 0.03);
    flat(13, 14, T.road, 0, -L - 6, 0.03); if (k === 5) flat(400, 120, T.out, 0, -L - 70, 0);
    for (const x of [-12, -4, 4, 12]) flat(0.22, L - 28, T.line, x, -L / 2 + 4, 0.05);
    // the safe line
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; { const g = c.getContext('2d'); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#23b86a'; g.fillRect(i * 32, 0, 32, 64); } }
    const st = new THREE.CanvasTexture(c); st.wrapS = THREE.RepeatWrapping; st.repeat.set(3, 1); st.encoding = THREE.sRGBEncoding;
    put(new THREE.PlaneGeometry(H * 2 + 4, 2), new THREE.MeshStandardMaterial(Object.assign({ map: st, roughness: 1 }, over(0.12))), 0, 0.06, 0, { rx: -Math.PI / 2, cast: false, get: true, live: true });
    for (const x of [-H - 1.4, H + 1.4]) put(cyl(0.28, 0.28, 7), M(0x23b86a), x, 3.5, 0);
    const t1 = this.sign([['안전선', 0.72]], 7, 1.9, '#23b86a'); t1.position.set(-H - 1.4 + 3.7, 5.9, 0); t1.userData.live = true; G.add(t1);
    const t2 = this.sign([[`${k + 1}구역 ${z.name}`, 0.4], [`${z.guard} · 속도 ${z.need.toLocaleString()}`, 0.3]], 9, 3.2); t2.position.set(H + 1.4 - 4.7, 5.4, 0); t2.userData.live = true; G.add(t2);
    // gate that shuts for the break
    const gate = new THREE.Group(); gate.userData.live = true; G.add(gate); for (let x = -H; x <= H; x += 2) put(box(0.35, 2.6, 0.35), M(0xffffff), x, 1.3, -0.8, { to: gate }); for (const y of [0.9, 2.0]) put(box(H * 2, 0.28, 0.2), M(0xff6b81), 0, y, -0.8, { to: gate }); gate.visible = false;
    // low walls on both sides
    for (const sd of [-1, 1]) { put(box(1, 2.2, L), M(T.wall), sd * (H + 2.2), 1.1, -L / 2, { get: true }); put(box(1.4, 0.35, L), M(T.cap), sd * (H + 2.2), 2.35, -L / 2); if (k) { put(box(1, 2.2, 21), M(T.wall), sd * (H + 2.2), 1.1, 11, { get: true }); put(box(1.4, 0.35, 21), M(T.cap), sd * (H + 2.2), 2.35, 11); } }
    if (!k) for (const [w, d, x, z] of [[46, 0.4, 0, 30], [0.4, 30, -23, 15], [0.4, 30, 23, 15]]) put(box(w, 0.9, d), M(0xa9713f), x, 0.5, z);
    // the guardian's nest
    const n = put(new THREE.TorusGeometry(5, 1.1, 7, 18), M([0xc99a4c, 0xb8a060, 0x7c869c, 0xff9ac0, 0xf4fbff, 0x5a3a3a][k], { flatShading: true }), 0, 0.7, LANE.nestZ, { rx: Math.PI / 2 }); n.scale.z = 1.1; put(new THREE.CircleGeometry(5, 20), M([0xe3bd74, 0xd9c98a, 0x99a3b8, 0xffd0e2, 0xd4e8f6, 0xff7a2e][k]), 0, 0.12, LANE.nestZ, { rx: -Math.PI / 2, cast: false, get: true });

    this[z.id](K);

    // the board across the passage to the next zone; it goes away once you are fast enough
    let door = null; if (k < 5) { door = new THREE.Group(); door.userData.live = true; G.add(door); put(box(11.8, 9, 0.5), M(0x2d3a5c), 0, 4.5, -L - 1.4, { to: door }); const t = this.sign([[`${k + 2}구역 ${ZONES[k + 1].name}`, 0.34], [`속도 ${z.need.toLocaleString()}부터`, 0.3]], 10.4, 4.6, '#2d3a5c', '#ffe08a'); t.position.set(0, 5, -L - 1.1); door.add(t); const a = this.sign([[`${k + 2}구역 ${ZONES[k + 1].name}`, 0.6]], 9, 1.9, '#2d3a5c', '#ffe08a'); a.position.set(0, 10.4, -L - 0.7); a.userData.live = true; G.add(a); }

    // eight places for pets at the very start; locked ones are grey
    if (!k) for (let i = 0; i < SLOT.max; i++) { const x = [-13.5, -4.5, 4.5, 13.5][i % 4], z = i < 4 ? 11 : 20, m = Mat(0xffd98a); put(new THREE.TorusGeometry(1.7, 0.42, 7, 16), m, x, 0.35, z, { rx: Math.PI / 2, live: true }); put(new THREE.CircleGeometry(1.7, 16), M(0xfff0c8), x, 0.1, z, { rx: -Math.PI / 2, cast: false, get: true }); this.nests.push({ x, z, mat: m }); }
    this.melt(G); return { group: G, solids, gate, door, theme: T };
  },

  // merge everything that never moves: a few meshes for a zone instead of hundreds
  melt(G) {
    const sets = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3(); G.updateMatrixWorld(true); const back = G.matrixWorld.clone().invert(), mm = new THREE.Matrix4();
    for (const m of G.children.slice()) if (m.isMesh && !m.userData.live) { const key = m.material.uuid + m.castShadow + m.receiveShadow; if (!sets.has(key)) sets.set(key, []); sets.get(key).push(m); }
    for (const list of sets.values()) {
      const P = [], N = [], I = []; let base = 0;
      for (const m of list) { const g = m.geometry, p = g.attributes.position, n = g.attributes.normal; mm.multiplyMatrices(back, m.matrixWorld); nm.getNormalMatrix(mm); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mm); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); } if (g.index) for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(base + i); base += p.count; G.remove(m); g.dispose(); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); const o = new THREE.Mesh(g, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; G.add(o);
    }
  },

  /* ---------- 1 school ---------- */
  school({ G, M, put, box, cyl, con, ico, solid, H, L }) {
    put(new THREE.RingGeometry(7.6, 7.9, 48), M(0xffffff, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, 0.055, -48, { rx: -Math.PI / 2, cast: false });
    const wall = M(0xf3e3c3), glass = M(0x7fc4ea, { roughness: 0.3, emissive: 0x1c3c50 }), roof = M(0xc4573f), bz = -L - 7;
    for (const sd of [-1, 1]) { put(box(26, 17, 12), wall, sd * 19, 8.5, bz, { get: true }); put(box(27, 1.4, 13), roof, sd * 19, 17.6, bz); for (let f = 0; f < 3; f++) for (let i = 0; i < 6; i++) put(box(2.6, 2.2, 0.3), glass, sd * (8.8 + i * 4), 4 + f * 4.8, bz + 6.05, { cast: false }); }
    put(box(12, 8, 12), wall, 0, 13, bz, { get: true }); put(con(8.6, 5, 4), roof, 0, 19.4, bz, { ry: Math.PI / 4 });
    put(cyl(2, 2, 0.4, 24), M(0xffffff), 0, 14.4, bz + 6.2, { rx: Math.PI / 2, cast: false }); put(box(0.24, 1.4, 0.2), M(0x222222), 0, 14.9, bz + 6.5, { cast: false }); put(box(1.0, 0.24, 0.2), M(0x222222), 0.4, 14.4, bz + 6.5, { cast: false });
    // things to run around: big enough to read, never tall enough to hide an egg behind
    const vault = (x, z, ry) => { [0xe8c27a, 0xd9a95a, 0xe8c27a].forEach((c, i) => put(box(3.2 - i * 0.35, 0.6, 1.5 - i * 0.15), M(c), x, 0.3 + i * 0.6, z, { ry })); put(box(2.3, 0.35, 1.2), M(0xffffff), x, 1.95, z, { ry }); solid(x, z, 1.5, 2.1, { c: Math.cos(ry), s: Math.sin(ry), w: 1.7, d: 0.95 }); };
    const gym = (x, z) => { const m = M(0x3f8fe0); for (const a of [-2, 0, 2]) for (const b of [-2, 0, 2]) put(cyl(0.1, 0.1, 3, 6), m, x + a, 1.5, z + b); for (const y of [1.4, 2.9]) for (const a of [-2, 0, 2]) { put(cyl(0.1, 0.1, 4, 6), m, x + a, y, z, { rx: Math.PI / 2 }); put(cyl(0.1, 0.1, 4, 6), m, x, y, z + a, { rz: Math.PI / 2 }); } solid(x, z, 2.6); };
    const tyre = (x, z, c) => { put(new THREE.TorusGeometry(0.9, 0.36, 8, 16), M(c), x, 0.55, z, { ry: x }); solid(x, z, 0.8, 1.7); };
    const cone = (x, z) => { put(con(0.5, 1.3), M(0xff7a2e), x, 0.65, z); put(cyl(0.31, 0.37, 0.25), M(0xffffff), x, 0.7, z, { cast: false }); solid(x, z, 0.5, 1.2); };
    const goal = (x, z, ry) => { const m = M(0xffffff), c = Math.cos(ry), s = Math.sin(ry); for (const a of [-2.8, 2.8]) { put(cyl(0.13, 0.13, 2.8, 8), m, x + c * a, 1.4, z - s * a); solid(x + c * a, z - s * a, 0.35); } put(box(5.7, 0.26, 0.26), m, x, 2.8, z, { ry }); };
    vault(-8, -22, 0.2); vault(9, -39, -0.3); vault(-3, -72, 0.1); gym(14.5, -20); gym(-15, -56); goal(-17, -36, 1.2); goal(17, -60, -1.2);
    tyre(3, -30, 0xff5c7a); tyre(8.8, -31.5, 0xffc42e); tyre(-10, -44, 0x3dbb7a); tyre(12, -78, 0x9a6bff); tyre(-12, -80, 0xff8a3d); cone(-2, -14); cone(5, -13); cone(0, -58); cone(4, -60); cone(-6, -90); cone(7, -88);
    const leaf = [0x4fae5a, 0x68c26a, 0x3f9a58];           // trees stay outside the walls
    for (let i = 0; i < 26; i++) { const sd = i % 2 ? 1 : -1, z = 22 - i * 5.6, x = sd * (H + 8 + (i * 37 % 7)), k = 0.9 + (i * 13 % 5) * 0.12; put(cyl(0.4 * k, 0.55 * k, 3 * k, 8), M(0x8a5a36), x, 1.5 * k, z); put(ico(2.7 * k), M(leaf[i % 3], { flatShading: true }), x, 4.6 * k, z); }
    this.clouds(G);
  },
  clouds(G) { for (let i = 0; i < 9; i++) { const g = new THREE.Group(); g.userData.live = true; for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(4 - k * 0.8, 1), this.white || (this.white = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }))); m.position.set(k * 4 - 4, k % 2, 0); g.add(m); } g.position.set(-90 + i * 23, 34 + i * 7 % 13, -170 - i * 9 % 30); G.add(g); } },

  /* ---------- 2 river park ---------- */
  park({ G, M, put, box, cyl, con, sph, ico, flat, solid, block, H, L }) {
    flat(5, L, 0xc77a5a, -17.5, -L / 2, 0.05); flat(0.25, L - 10, 0xffffff, -17.5, -L / 2, 0.08);                          // bicycle road
    for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) flat(9, 0.5, 0x9ad9ee, sd * (34 + i * 13 % 30), -8 - i * 12, 0.04);  // light on the water
    const bench = (x, z, ry) => block(x, z, 3.4, 1.1, 1.05, ry, 0xa8703f, 0xd9a066), bush = (x, z) => { for (const [a, b, r] of [[-0.7, 0, 0.95], [0.6, 0.2, 1.05], [0, -0.5, 0.85]]) put(ico(r), M(0x4fa85c, { flatShading: true }), x + a, r * 0.7, z + b); solid(x, z, 1.3, 1.6); };
    const lamp = (x, z) => { put(cyl(0.14, 0.2, 5.4, 8), M(0x4a5468), x, 2.7, z); put(sph(0.55), M(0xfff2b8, { emissive: 0x8a6a20 }), x, 5.6, z, { cast: false }); solid(x, z, 0.35); };
    const tent = (x, z, c) => { put(con(2.6, 2.9, 4), M(c, { flatShading: true }), x, 1.45, z, { ry: Math.PI / 4 }); put(con(0.8, 1.7, 3), M(0x3a3344), x, 0.86, z + 1.35, { ry: Math.PI }); solid(x, z, 2.1); };
    const mat = (x, z, c) => { flat(3.6, 3, c, x, z, 0.07); flat(3.6, 0.5, 0xffffff, x, z, 0.09); put(box(1, 0.7, 0.8), M(0xd99a4a), x + 0.9, 0.35, z - 0.7); };
    bench(-6, -16, 0.1); bench(8, -28, -0.4); bench(-4, -52, 0.3); bench(11, -70, 0); bench(-9, -84, -0.2); bush(2, -24); bush(14, -44); bush(-11, -36); bush(4, -62); bush(-13, -66); bush(15, -86); lamp(-13.5, -22); lamp(17, -34); lamp(-13.5, -54); lamp(17, -78); tent(13, -17, 0xff8a5c); tent(-6, -70, 0x5fb0ff); tent(9, -52, 0xffd23d); mat(6, -40, 0xff7f9a); mat(-2, -86, 0x7fc4ff);
    // the way on: a big arch bridge over the river
    const red = M(0xe85a4a), deck = M(0xe9edf2), bz = -L - 7; for (const sd of [-1, 1]) { put(box(4, 19, 5), deck, sd * 9, 9.5, bz, { get: true }); put(box(30, 2, 9), deck, sd * 24, 9, bz); for (let i = 1; i < 6; i++) put(cyl(0.16, 0.16, 17 - i * 1.6, 6), red, sd * (9 + i * 3), 10 + (17 - i * 1.6) / 2 - 1, bz); put(box(31, 0.7, 0.7), red, sd * 23, 13.6, bz, { rz: -sd * 0.5 }); put(box(3, 14, 3), deck, sd * 34, 2, bz); put(box(18, 8, 2), M(0x9fb4c4), sd * 16, 4, bz + 4, { get: true }); } put(box(22, 2.4, 5), red, 0, 17.6, bz);
    for (let i = 0; i < 16; i++) { const sd = i % 2 ? 1 : -1, h = 9 + i * 29 % 17; put(box(7, h, 7), M([0xcdd8e4, 0xb9c8d8, 0xdfe6ee][i % 3]), sd * (66 + i * 17 % 26), h / 2, 12 - i * 9, { cast: false }); }   // the city over the water
    this.clouds(G);
  },

  /* ---------- 3 subway ---------- */
  subway({ G, M, put, box, cyl, con, sph, flat, solid, block, H, L }) {
    for (const sd of [-1, 1]) { flat(1, L, 0xffd23d, sd * (H + 0.6), -L / 2, 0.07); for (let c = 0; c < 4; c++) { const z = -14 - c * 27, col = sd < 0 ? 0x3cb371 : 0xf2762e; put(box(7, 6.6, 25.5), M(0xe8ecf4), sd * (H + 8), 3.6, z, { get: true }); put(box(7.1, 1.1, 25.5), M(col), sd * (H + 8), 1.9, z); for (let w = 0; w < 6; w++) put(box(0.2, 2, 2.6), M(0x9fe0ff, { emissive: 0x3a6a80 }), sd * (H + 4.45), 4.4, z - 10 + w * 4, { cast: false }); } }
    const pillar = (x, z) => { put(cyl(0.95, 0.95, 6, 14), M(0xd6dcea), x, 3, z); put(cyl(1, 1, 0.8, 14), M(0x4a6fc4), x, 1.5, z); put(cyl(1.35, 1.35, 0.5, 14), M(0x8a94ad), x, 0.25, z); solid(x, z, 1.25); };
    const seat = (x, z, ry) => block(x, z, 3.8, 1.1, 1.0, ry, 0x6a7690, 0x9aa6c0), gate = (x, z) => { block(x, z, 0.9, 2.6, 1.7, 0, 0xc9d1e2, 0x4a6fc4); put(box(0.5, 0.2, 0.5), M(0x5fe39c, { emissive: 0x2a8a50 }), x, 1.85, z + 0.8, { cast: false }); };
    const vend = (x, z, c) => { put(box(2, 3.4, 1.5), M(c), x, 1.7, z); put(box(1.5, 1.6, 0.1), M(0xcfefff, { emissive: 0x4a6a80 }), x, 2.2, z + 0.78, { cast: false }); solid(x, z, 1.25); }, bag = (x, z, c) => { put(box(1.1, 1.3, 0.7), M(c), x, 0.65, z); put(box(0.5, 0.5, 0.1), M(0x3a3f50), x, 1.5, z); solid(x, z, 0.7, 1.5); };
    for (const z of [-24, -48, -72]) { pillar(-9.5, z); pillar(9.5, z); } for (const x of [-7.5, -2.5, 2.5, 7.5]) gate(x, -13); seat(1, -32, 0.05); seat(-3, -58, 0); seat(4, -82, 0); vend(17, -20, 0xe85a6a); vend(-17, -40, 0x4a8fe0); vend(17, -62, 0x3cb371); vend(-17, -84, 0xffa53d); bag(4, -42, 0xff8fb8); bag(-13, -30, 0x7fe0c0); bag(13, -54, 0xffc42e); bag(-6, -76, 0x9a7bff); bag(12, -88, 0xff7a5c);
    // stairs up and the way out
    const bz = -L - 7, wall = M(0x5a688e), tile = M(0x3cb371); for (const sd of [-1, 1]) { put(box(26, 13, 12), wall, sd * 19, 6.5, bz, { get: true }); put(box(26.2, 1.2, 12.2), tile, sd * 19, 9.6, bz); for (let i = 0; i < 3; i++) put(box(5, 3.4, 0.2), M([0xffd1e0, 0xcdefff, 0xfff0b8][i], { emissive: 0x3a3a44 }), sd * (10.5 + i * 6.6), 5, bz + 6.1, { cast: false }); } put(box(12.4, 4.6, 12), wall, 0, 10.7, bz, { get: true });
    for (let i = 0; i < 14; i++) { const sd = i % 2 ? 1 : -1; put(box(1.6, 15, 1.6), M(0x4a5678), sd * 40, 7.5, 8 - i * 9, { cast: false }); }
  },

  /* ---------- 4 amusement park ---------- */
  fair({ G, M, put, box, cyl, con, sph, ico, flat, solid, block, H, L }) {
    for (let i = 0; i < 12; i++) flat(5.5, 5.5, i % 2 ? 0xffe9d2 : 0xffc9b0, (i * 11 % 34) - 17, -8 - i * 7.6, 0.045);
    const cup = (x, z, c) => { put(cyl(1.6, 1.1, 1.5, 18), M(c), x, 0.95, z); put(cyl(1.35, 1.35, 0.1, 18), M(0xfff6ea), x, 1.68, z, { cast: false }); put(new THREE.TorusGeometry(0.5, 0.15, 7, 14), M(c), x + 1.75, 1, z); put(cyl(2, 2, 0.2, 20), M(0xffffff), x, 0.1, z); solid(x, z, 1.7, 1.9); };
    const pole = (x, z, c) => { for (let i = 0; i < 6; i++) put(cyl(0.22, 0.22, 0.8, 10), M(i % 2 ? 0xffffff : c), x, 0.4 + i * 0.8, z); put(sph(0.5), M(0xffd23d), x, 5.1, z); solid(x, z, 0.45); }, balloons = (x, z) => { put(box(1.4, 1.2, 1.1), M(0x8fd4ff), x, 0.6, z); [[-0.6, 4, 0xff5c7a], [0.1, 4.6, 0xffd23d], [0.7, 3.9, 0x5fb0ff], [0.2, 3.6, 0x9a7bff]].forEach(([a, y, c]) => { put(sph(0.6), M(c, { roughness: 0.3 }), x + a, y, z); put(cyl(0.025, 0.025, y - 1.2, 4), M(0xffffff), x + a * 0.5, (y + 1.2) / 2, z, { cast: false }); }); solid(x, z, 0.95); };
    const cart = (x, z, ry) => { block(x, z, 3, 1.5, 1.5, ry, 0xff5c7a, 0xffffff); }, gift = (x, z, c) => { put(box(1.5, 1.4, 1.5), M(c), x, 0.7, z); put(box(1.55, 1.45, 0.35), M(0xffffff), x, 0.71, z); put(box(0.35, 1.45, 1.55), M(0xffffff), x, 0.71, z); solid(x, z, 0.95, 1.5); };
    cup(-8, -18, 0xff8fb8); cup(9, -34, 0x7fd0ff); cup(-10, -58, 0xffd23d); cup(7, -74, 0x9adf8a); pole(0, -26, 0xff5c7a); pole(-15, -34, 0x5fb0ff); pole(16, -52, 0xff5c7a); pole(-4, -80, 0x5fb0ff); balloons(15, -18); balloons(-15, -74); balloons(2, -50); cart(3, -14, 0.2); cart(-3, -42, -0.2); cart(12, -64, 0.1); cart(-9, -88, 0); gift(-14, -48, 0x9a7bff); gift(5, -60, 0x5fe39c); gift(14, -86, 0xffa53d); gift(-2, -68, 0x5fb0ff);
    // big wheel and coaster outside the walls
    const w = new THREE.Group(); w.userData.live = true; w.position.set(-50, 24, -62); G.add(w); this.wheel = w; put(new THREE.TorusGeometry(19, 0.6, 8, 48), M(0xffffff), 0, 0, 0, { to: w }); for (let i = 0; i < 6; i++) put(cyl(0.25, 0.25, 38, 6), M(0xffd1e0), 0, 0, 0, { to: w, rz: i * Math.PI / 6 }); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; put(sph(1.9), M([0xff5c7a, 0xffd23d, 0x5fb0ff, 0x5fe39c][i % 4]), Math.cos(a) * 19, Math.sin(a) * 19, 0, { to: w }); } for (const s of [-1, 1]) put(cyl(0.7, 0.9, 27, 8), M(0xff8fb8), -50 + s * 7, 12, -62, { rz: s * 0.55 });
    for (let i = 0; i < 40; i++) { const a = i / 39, z = 6 - a * 112, y = 9 + Math.sin(a * 15) * 6, y2 = 9 + Math.sin((a + 1 / 39) * 15) * 6; put(box(2.4, 0.5, 3.6), M(0xff5c7a), 42, y, z, { rx: Math.atan2(y2 - y, 2.87) }); if (i % 3 === 0) put(cyl(0.3, 0.3, y, 6), M(0xffffff), 42, y / 2, z); }
    // castle
    const bz = -L - 7, st = M(0xfff0f6), rf = M(0x8a7bff); for (const sd of [-1, 1]) { put(box(26, 11, 11), st, sd * 19, 5.5, bz, { get: true }); for (const [x, h, r] of [[8, 19, 2.6], [18, 15, 2.8], [30, 17, 3]]) { put(cyl(r, r, h, 14), st, sd * x, h / 2, bz + 3.6, { get: true }); put(con(r * 1.35, 5.5, 14), M(x === 18 ? 0xff8fb8 : 0x8a7bff), sd * x, h + 2.7, bz + 3.6); } for (let i = 0; i < 6; i++) put(box(2, 1.4, 2), st, sd * (11 + i * 4), 11.6, bz + 4.4); } put(box(12.4, 6, 10), st, 0, 12, bz, { get: true }); put(con(7.4, 8, 14), rf, 0, 19, bz);
    this.clouds(G);
  },

  /* ---------- 5 snowy mountain ---------- */
  snow({ G, M, put, box, cyl, con, sph, ico, flat, solid, block, H, L }) {
    const ice = M(0x9fdcff, { roughness: 0.2, emissive: 0x1c4a66, flatShading: true }), sn = M(0xffffff, { roughness: 1 });
    for (const [x, z, r] of [[6, -22, 4], [-9, -46, 5], [10, -66, 4.4], [-5, -84, 3.6]]) put(new THREE.CircleGeometry(r, 20), M(0xa9dcf6, { roughness: 0.15, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), x, 0.06, z, { rx: -Math.PI / 2, cast: false, get: true });
    const pile = (x, z) => { put(ico(1.5), sn, x - 0.5, 0.4, z); put(ico(1.2), sn, x + 0.9, 0.3, z + 0.2); solid(x, z, 1.6, 1.6); }, spike = (x, z) => { put(con(0.9, 4.2, 5), ice, x, 2.1, z); put(con(0.6, 2.6, 5), ice, x + 0.9, 1.3, z + 0.3); put(con(0.5, 2, 5), ice, x - 0.8, 1, z + 0.4); solid(x, z, 1.4); };
    const man = (x, z) => { put(sph(1.1), sn, x, 0.9, z); put(sph(0.8), sn, x, 2.3, z); put(sph(0.55), sn, x, 3.4, z); put(con(0.12, 0.6, 6), M(0xff8a3d), x, 3.4, z + 0.75, { rx: Math.PI / 2 }); put(cyl(0.4, 0.4, 0.6, 12), M(0x3a4a6c), x, 4.05, z); put(new THREE.TorusGeometry(0.62, 0.16, 7, 14), M(0xe85a5a), x, 2.95, z, { rx: Math.PI / 2 }); solid(x, z, 1.1); }, log = (x, z, ry) => { block(x, z, 3.6, 1.1, 1.1, ry, 0x8a5a3c, 0xffffff); };
    pile(-7, -15); pile(12, -30); pile(-13, -32); pile(2, -54); pile(-15, -62); pile(14, -80); pile(-2, -74); spike(14, -16); spike(-4, -36); spike(8, -48); spike(-13, -78); spike(4, -88); spike(17, -58); man(-14, -20); man(16, -44); man(-10, -66); log(3, -28, 0.2); log(-6, -58, -0.3); log(8, -76, 0.1);
    for (let i = 0; i < 30; i++) { const sd = i % 2 ? 1 : -1, z = 16 - i * 4.4, x = sd * (H + 8 + i * 37 % 14), k = 0.9 + (i * 13 % 5) * 0.16; put(cyl(0.35 * k, 0.5 * k, 2 * k, 7), M(0x6a4a36), x, k, z); [[2.6, 3, 3], [2.1, 2.7, 4.7], [1.4, 2.4, 6.3]].forEach(([r, h, y], j) => put(con(r * k, h * k, 8), M(j === 2 ? 0xffffff : 0x3f7f74, { flatShading: true }), x, y * k, z)); }
    for (let i = 0; i < 8; i++) { const sd = i % 2 ? 1 : -1, h = 40 + i * 17 % 26, x = sd * (80 + i * 9), z = 10 - i * 20; put(con(30, h, 6), M(0x8fabc6, { flatShading: true }), x, h / 2 - 2, z, { cast: false }); put(con(13, h * 0.43, 6), M(0xffffff, { flatShading: true }), x, h * 0.79 - 2, z, { cast: false }); }
    // ice cave
    const bz = -L - 7; for (const sd of [-1, 1]) { put(ico(12, 1), M(0xcfe6f6, { flatShading: true }), sd * 18.6, 5, bz, { s: [1, 1.1, 0.62], get: true }); put(ico(10, 1), M(0xffffff, { flatShading: true }), sd * 30, 4, bz, { s: [1, 1, 0.6], get: true }); for (let i = 0; i < 4; i++) put(con(0.9, 6 - i, 5), ice, sd * (7.4 + i * 2.2), (6 - i) / 2, bz + 7.4 - i * 0.2); } put(ico(9, 1), M(0xffffff, { flatShading: true }), 0, 15.6, bz, { s: [1.5, 0.75, 0.75], get: true }); for (let i = 0; i < 7; i++) put(con(0.5, 2.2 + i % 3, 5), ice, -5.4 + i * 1.8, 8.4, bz + 5.6, { rx: Math.PI });
  },

  /* ---------- 6 volcano ---------- */
  fire({ G, M, put, box, cyl, con, sph, ico, flat, solid, block, H, L }) {
    const lava = M(0xff6a1f, { emissive: 0xff4a10, roughness: 0.5 }), hot = M(0xffc04a, { emissive: 0xffa020 }), rock = M(0x6a5158, { flatShading: true }), dark = M(0x3f2f38, { flatShading: true });
    const pool = (x, z, r) => { put(new THREE.CircleGeometry(r + 0.45, 18), dark, x, 0.06, z, { rx: -Math.PI / 2, cast: false }); put(cyl(r, r, 0.12, 20), lava, x, 0.07, z, { cast: false }); put(cyl(r * 0.5, r * 0.5, 0.14, 14), hot, x + r * 0.2, 0.09, z, { cast: false }); for (let i = 0; i < 7; i++) { const a = i * 0.9 + x; put(ico(0.42, 0), rock, x + Math.cos(a) * (r + 0.3), 0.2, z + Math.sin(a) * (r + 0.3)); } solid(x, z, r, 0.6); };
    const stone = (x, z, r) => { put(ico(r, 0), rock, x, r * 0.5, z, { ry: x }); solid(x, z, r * 0.9, r < 1.4 ? r * 1.35 : 99); }, spike = (x, z) => { put(con(1, 4.6, 5), dark, x, 2.3, z); put(con(0.7, 2.8, 5), dark, x + 1, 1.4, z + 0.3); put(con(0.3, 1, 5), lava, x, 4.3, z, { cast: false }); solid(x, z, 1.4); };
    pool(-7, -17, 1.8); pool(9, -26, 2); pool(-12, -40, 2); pool(3, -46, 1.8); pool(13, -58, 1.9); pool(-6, -64, 2); pool(6, -78, 1.9); pool(-13, -84, 1.8); stone(3, -20, 1.2); stone(-14, -24, 2); stone(15, -38, 2.1); stone(-3, -34, 1.25); stone(8, -66, 1.2); stone(-14, -58, 1.9); stone(-3, -88, 1.25); stone(15, -88, 2); spike(16, -16); spike(-5, -52); spike(9, -52); spike(1, -70); spike(-16, -72); spike(16, -74);
    for (let i = 0; i < 9; i++) flat(0.35, 7 + i % 3 * 2, 0xff7a2e, (i * 13 % 36) - 18, -14 - i * 10, 0.05, { emissive: 0xff5010 });
    for (const sd of [-1, 1]) flat(9, L + 20, 0xff6a1f, sd * 37, -L / 2, 0.05, { emissive: 0xe04010 });
    for (let i = 0; i < 18; i++) { const sd = i % 2 ? 1 : -1, h = 9 + i * 23 % 18; put(con(6 + i % 4 * 2, h, 6), dark, sd * (54 + i * 13 % 26), h / 2 - 1, 12 - i * 8, { cast: false }); if (i % 3 === 0) put(con(2, h * 0.24, 6), lava, sd * (54 + i * 13 % 26), h * 0.9 - 1, 12 - i * 8, { cast: false }); }
    // the volcano itself: the end of the road
    const bz = -L - 38; put(cyl(13, 52, 56, 9), M(0x4f3a42, { flatShading: true }), 0, 27, bz, { get: true }); put(cyl(11.5, 11.5, 1, 9), hot, 0, 55, bz, { cast: false }); for (const [x, w, a] of [[-9, 3.4, -0.36], [2, 4.2, 0.03], [13, 3, 0.44]]) put(box(w, 57, 1), lava, x * 1.75, 27, bz + 32.4, { rx: -0.61, rz: a, cast: false }); for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) put(ico(6 - i * 0.6, 0), rock, sd * (5 + i * 7), 2, -L - 5 - i % 2 * 2);
  },

  setSlots(n) { this.nests.forEach((s, i) => s.mat.color.copy(C(i < n ? 0xffb84a : 0x9aa59a))); },

  // the player's zone always sits at the origin; the others are moved around it
  place(i) { this.cur = i; ZONE = ZONES[i]; this.solids = this.zones[i].solids; this.zones.forEach((z, k) => { z.group.position.z = -(k - i) * LANE.pitch; z.group.visible = Math.abs(k - i) <= 1; }); },
  shut(on) { for (const z of this.zones) z.gate.visible = on; },
  doors(d) { this.zones.forEach((z, k) => { if (z.door) z.door.visible = !Rules.open(k + 1, d); }); },
  // sky and light drift over to the colours of the zone; k = 1 at once
  air(k) {
    const T = this.zones[this.cur].theme, S = this.scene, c = this._c || (this._c = {}), g = this.light; if (!c[this.cur]) c[this.cur] = [C(T.sky), C(T.sunc)]; const [sky, sun] = c[this.cur];
    S.background.lerp(sky, k); S.fog.color.lerp(sky, k); g.sun.color.lerp(sun, k); g.sun.intensity += (T.sun - g.sun.intensity) * k; g.hemi.intensity += (T.hemi - g.hemi.intensity) * k; if (this.wheel) this.wheel.rotation.z += 0.0025;
  },

  // `y` = how high the runner is, `most` = how far one frame may push, `on` = the passage to the next zone is free
  hold(p, r, shut, y = 0, most = 99, on = false) {
    for (const s of this.solids) { if (y > s.top - 0.2) continue; const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + r; if (d < m) { const q = Math.min(m - d, most); p.x += d > 1e-4 ? dx / d * q : q; p.z += d > 1e-4 ? dz / d * q : 0; } }
    const L = LANE.len, H = LANE.half, mid = Math.abs(p.x) < 5.6; p.x = U.clamp(p.x, -H + r - 0.5, H - r + 0.5);
    if (shut) p.z = Math.max(p.z, 0.6); else if (p.z < -L + 2) { if (on && mid) p.x = U.clamp(p.x, -5.3, 5.3); else p.z = -L + 2; }
    if (!this.cur) p.z = Math.min(p.z, 28); else if (p.z > 20.5) { if (!shut && mid) p.x = U.clamp(p.x, -5.3, 5.3); else p.z = 20.5; }
  },
  floor(p, y) { for (const s of this.solids) if (s.box && y > s.top - 0.35) { const dx = p.x - s.x, dz = p.z - s.z, b = s.box; if (Math.abs(dx * b.c - dz * b.s) < b.w && Math.abs(dx * b.s + dz * b.c) < b.d) return s.top; } return 0; },
  free(x, z, r) { return this.solids.every(s => Math.hypot(x - s.x, z - s.z) > s.r + r); }
};
