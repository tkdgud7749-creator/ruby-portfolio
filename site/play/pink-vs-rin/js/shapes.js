/* ============================================================
   PINK vs RIN — small shape builder. Parts are melted into one
   geometry with the colours baked in, so a prop or a monster
   costs one draw call however many pieces it has.
   ============================================================ */
'use strict';

class Shape {
  constructor(quiet = 0) { this.list = []; this.quiet = quiet; }

  add(geo, hex, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(...(o.s || [1, 1, 1])));
    if (o.flat) geo = geo.index ? geo.toNonIndexed() : geo;
    geo.applyMatrix4(m); if (o.flat) geo.computeVertexNormals();
    let c = new THREE.Color(hex); const g = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; if (!o.glow && this.quiet) c.lerp(new THREE.Color(g, g, g), this.quiet).multiplyScalar(0.94);
    c = c.convertSRGBToLinear().multiplyScalar(o.glow || 1); this.list.push({ geo, c }); return this;
  }
  box(w, h, d, c, x, y, z, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, o); }
  cyl(a, b, h, c, x, y, z, o = {}) { return this.add(new THREE.CylinderGeometry(a, b, h, o.n || 12), c, x, y, z, o); }
  con(r, h, c, x, y, z, o = {}) { return this.add(new THREE.ConeGeometry(r, h, o.n || 10), c, x, y, z, o); }
  sph(r, c, x, y, z, o = {}) { const n = o.n || 12; return this.add(new THREE.SphereGeometry(r, n, Math.round(n * 0.7)), c, x, y, z, o); }
  dome(r, c, x, y, z, o = {}) { return this.add(new THREE.SphereGeometry(r, o.n || 14, 6, 0, U.TAU, 0, Math.PI / 2), c, x, y, z, o); }
  ico(r, c, x, y, z, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.n === undefined ? 1 : o.n), c, x, y, z, Object.assign({ flat: true }, o)); }
  tor(r, t, c, x, y, z, o = {}) { return this.add(new THREE.TorusGeometry(r, t, 7, o.n || 16), c, x, y, z, o); }

  // ---- faces and other bits that many monsters share
  eyes(y = 0.92, z = 0.48, dx = 0.24, s = 1, o = {}) {
    for (const k of [-1, 1]) { this.box(0.2 * s, 0.24 * s, 0.1, o.c || 0xffffff, k * dx, y, z, { glow: o.glow || 1.25 }); this.box(0.1 * s, 0.12 * s, 0.06, 0x140f1f, k * dx * 0.92, y - 0.02, z + 0.06); if (!o.calm) this.box(0.27 * s, 0.07 * s, 0.1, o.brow || 0x1c1426, k * dx, y + 0.17 * s, z + 0.02, { rz: k * 0.38 }); }
    return this;
  }
  fuse(y, x = 0) { this.cyl(0.06, 0.06, 0.4, 0x3a2a1a, x, y + 0.14, 0, { n: 5 }); return this.sph(0.17, 0xffc23d, x, y + 0.4, 0, { n: 7, glow: 4 }); }
  arms(c, y, dx, w = 0.34, h = 0.8) { for (const k of [-1, 1]) this.box(w, h, w * 1.15, c, k * dx, y, 0.08, { rz: k * 0.18 }); return this; }

  geometry() {
    let nv = 0, ni = 0; for (const { geo } of this.list) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = new Uint32Array(ni); let v = 0, i = 0;
    for (const { geo, c } of this.list) {
      const n = geo.attributes.position.count; P.set(geo.attributes.position.array, v * 3); N.set(geo.attributes.normal.array, v * 3); for (let k = 0; k < n; k++) { C[(v + k) * 3] = c.r; C[(v + k) * 3 + 1] = c.g; C[(v + k) * 3 + 2] = c.b; }
      if (geo.index) for (let k = 0; k < geo.index.count; k++) I[i++] = v + geo.index.getX(k); else for (let k = 0; k < n; k++) I[i++] = v + k; v += n; geo.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
  }

  // the same body a little fatter, drawn inside out: an outline that sets monsters apart from the scenery
  static rim(geo, by = 0.07) {
    const p = geo.attributes.position, n = geo.attributes.normal, sum = new Map(), key = i => Math.round(p.getX(i) * 200) + ',' + Math.round(p.getY(i) * 200) + ',' + Math.round(p.getZ(i) * 200);
    for (let i = 0; i < p.count; i++) { const k = key(i), a = sum.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); sum.set(k, a); }
    const P = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const a = sum.get(key(i)), l = Math.hypot(...a) || 1; P[i * 3] = p.getX(i) + a[0] / l * by; P[i * 3 + 1] = p.getY(i) + a[1] / l * by; P[i * 3 + 2] = p.getZ(i) + a[2] / l * by; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(geo.index); return g;
  }
}
