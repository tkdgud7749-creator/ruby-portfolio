/* ============================================================
   sculpted scenery. Until the files of a course have arrived (or when they cannot be read) scene.js draws its plain shapes
   ============================================================ */
'use strict';

const Props = {
  cache: {}, wait: {},
  need: { park: ['roundtree', 'cherrytree', 'lamp', 'bench', 'stand', 'seoultower', 'fountain', 'pavilion', 'coffeetruck', 'snackstall', 'swanboat'], school: ['roundtree', 'cherrytree', 'lamp', 'bench', 'stand', 'school', 'goal', 'bus', 'snackstall', 'fountain'], fair: ['roundtree', 'lamp', 'stand', 'candystall', 'snackstall', 'carouselride', 'castle', 'ferriswheel'], snow: ['snowpine', 'lamp', 'stand', 'bigsnowman', 'igloo', 'lodge', 'coffeetruck'], city: ['lamp', 'stand', 'glasstower', 'shophouse', 'hanokgate', 'pavilion', 'seoultower', 'bus', 'coffeetruck', 'snackstall', 'cherrytree'] },
  one(id) { return this.wait[id] = this.wait[id] || new Promise(ok => new THREE.GLTFLoader().load('assets/props/' + id + '.glb', g => { let m; g.scene.traverse(o => { if (o.isMesh) m = o; }); m.material.map.anisotropy = 4; m.geometry.computeBoundingBox(); this.cache[id] = { g: m.geometry, map: m.material.map, box: m.geometry.boundingBox }; ok(); }, undefined, () => ok())); },
  load(map) { return Promise.all(this.need[map].map(id => this.one(id))); },
  all(map) { return this.need[map].every(id => this.cache[id]); },
  // at night the things keep some light of their own
  mat(id, lit = 0) { return new THREE.MeshStandardMaterial({ map: this.cache[id].map, roughness: 0.8, emissive: lit ? 0xffffff : 0, emissiveMap: lit ? this.cache[id].map : null, emissiveIntensity: lit }); }
};

Object.assign(World, {
  // copies of a model at the places of the list; false when there is no model
  prop(id, list, o = {}) { const c = Props.cache[id]; if (!c) return false; return this.put(c.g, list, Props.mat(id, o.lit !== undefined ? o.lit : this.T.night ? 0.42 : 0), o) || true; },
  // free places near the road, turned to it
  stops(n, a, b, gap) { const M = this.course.main; return this.spots(n, a, b, gap).map(p => { const N = M.find(p.x, p.z); return Object.assign(p, { s: 1, r: Math.atan2(M.x[N.i] - p.x, M.z[N.i] - p.z) }); }); }
});
