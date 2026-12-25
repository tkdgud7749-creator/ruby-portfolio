/* Sculpted animals and guardians. Until a file has arrived (or when it cannot be read) the shapes built from balls in things.js and beasts.js stand in. */
const Models = {
  cache: {}, wait: {},
  load(id) {
    return this.wait[id] = this.wait[id] || new Promise(ok => new THREE.GLTFLoader().load('assets/beasts/' + id + '.glb', g => { let m = null; g.scene.traverse(o => { if (o.isMesh) m = o; }); m.material.metalness = 0; m.material.roughness = 0.8; this.cache[id] = { geo: m.geometry, mat: m.material }; this.arrived(id); ok(); }, undefined, () => ok()));
  },
  // swap whatever is standing around already
  arrived(id) {
    Pets.shown.forEach((o, i) => { const p = o && Save.d.pets[i]; if (p && p.kind === id) Pets.put(i, p); });
    const n = ZONES.findIndex(z => z.id === id); if (n < 0) return;
    if (Guard.all) { const was = Guard.all[n], o = Giant[id](), mine = Guard.g === was.g; o.top = o.tall; Guard.sit(o); World.zones[n].group.add(o.g); World.zones[n].group.remove(was.g); Guard.all[n] = o; if (mine) { const pos = Guard.pos.clone(), keep = ['state', 't', 'face', 'egg', 'goal'].map(k => [k, Guard[k]]); Guard.egg = null; Guard.wake(n); Guard.pos.copy(pos); for (const [k, v] of keep) Guard[k] = v; } }
    if (Buddy.o && Buddy.id === id) { Game.scene.remove(Buddy.o.g); Buddy.o = null; Buddy.show(); }
  },
  // everything that can be met in zone i, the guardian first, then what lives in the nests at home
  zone(i) {
    const own = Save.d.pets.filter(Boolean).map(p => p.kind).concat(Save.d.nest.map(n => n.kind)), next = ZONES[i + 1]; let list = [ZONES[i].id, Save.d.buddy, ...own, ...ZONES[i].pets.map(p => p.id), next && next.id].filter((id, k, a) => id && a.indexOf(id) === k && !this.wait[id]);
    const one = () => { const id = list.shift(); return id ? this.load(id).then(one) : null; }; one(); one(); one();
  },
  pet(id) { const c = this.cache[id], m = new THREE.Mesh(c.geo, c.mat); m.castShadow = true; m.userData.shared = true; return m; },

  // a guardian gets a few soft joints: body, head, two legs (crosswise pairs on four paws) and two arms or wings
  soft: { school: { hip: 0.12, arm: 0.72, mid: 0.2 }, park: { hip: 0.13, arm: 0.72, mid: 0.2 }, subway: { hip: 0.17, arm: 0.66, mid: 0.3 }, fair: { hip: 0.18, arm: 0.66 }, snow: { hip: 0.24, arm: 0, mid: 0.16, four: 0.001 }, fire: { hip: 0.17, arm: 0.6, mid: 0.3 } },
  rig(id) {
    const c = this.cache[id], S = this.soft[id]; c.geo.computeBoundingBox(); const B = c.geo.boundingBox, H = B.max.y, W = B.max.x, D = B.max.z;
    if (!c.geo.attributes.skinIndex) {
      const p = c.geo.attributes.position, n = p.count, I = new Uint16Array(n * 4), G = new Float32Array(n * 4), st = (a, b, v) => { const t = U.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      for (let i = 0; i < n; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), leg = (1 - st(S.hip * 0.45 * H, S.hip * 1.35 * H, y)) * (S.mid ? st(0.04 * W, S.mid * W, Math.abs(x)) : 1) * (S.four ? st(0.08 * D, 0.3 * D, Math.abs(z - (B.max.z + B.min.z) / 2 + S.four * D)) : 1), head = st(0.5 * H, 0.66 * H, y), arm = S.arm ? st(S.arm * W, W, Math.abs(x)) * st(S.hip * H, (S.hip + 0.12) * H, y) * (1 - st(0.55 * H, 0.65 * H, y)) : 0, side = (S.four && z < 0 ? -x : x) > 0 ? 1 : 0;
        const w = [Math.max(0, 1 - leg - head - arm), head, leg, arm], s = w[0] + w[1] + w[2] + w[3]; I.set([0, 1, 2 + side, 4 + (x > 0 ? 1 : 0)], i * 4); G.set(w.map(v => v / s), i * 4);
      }
      c.geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); c.geo.setAttribute('skinWeight', new THREE.BufferAttribute(G, 4));
      c.skin = c.mat.clone(); c.skin.skinning = true;
    }
    const o = { g: new THREE.Group(), brow: [], tall: H, soft: true }, bone = (x, y, z, p) => { const b = new THREE.Bone(); b.position.set(x, y, z); p.add(b); return b; }, m = new THREE.SkinnedMesh(c.geo, c.skin); m.castShadow = true; m.frustumCulled = false; o.g.add(m);
    o.body = bone(0, 0, 0, m); o.head = bone(0, 0.52 * H, 0.1 * D, o.body); o.feet = [-1, 1].map(s => bone(s * 0.4 * W, 0, 0.2, m)); o.wings = [-1, 1].map(s => bone(s * 0.62 * W, 0.5 * H, 0, o.body));
    o.g.updateMatrixWorld(true); m.bind(new THREE.Skeleton([o.body, o.head, ...o.feet, ...o.wings])); return o;
  }
};

for (const z of ZONES) {
  const giant = Giant[z.id]; Giant[z.id] = () => Models.cache[z.id] ? Models.rig(z.id) : giant.call(Giant);
  for (const { id } of z.pets) { const look = PetLook[id]; PetLook[id] = g => { if (Models.cache[id]) { g.add(Models.pet(id)); g.userData.model = true; } else look.call(PetLook, g); }; }
}
// the book uses ready-made pictures of the models
Pets.photo = id => 'assets/pics/' + id + '.webp';
