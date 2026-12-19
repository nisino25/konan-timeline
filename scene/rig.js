import * as THREE from 'three';

const V3 = THREE.Vector3, Qn = THREE.Quaternion;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ss = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---------------------------------------------------------------- toon meshes */
const OUT = new THREE.MeshBasicMaterial({ color: 0x07080d, side: THREE.BackSide });
export function toon(geo, color, o) {
  o = o || {};
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: color }));
  m.castShadow = o.cast !== false;
  m.receiveShadow = true;
  if (o.outline !== false) {
    const ol = new THREE.Mesh(geo, OUT);
    ol.scale.setScalar(1 + (o.t === undefined ? 0.045 : o.t));
    m.add(ol);
  }
  return m;
}
const basic = (c) => new THREE.MeshBasicMaterial({ color: c });

/* ---------------------------------------------------------------- physics helpers */
export class Spring {
  constructor(x, k, d) { this.x = x || 0; this.v = 0; this.t = this.x; this.k = k || 60; this.d = d || 9; }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((this.t - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; }
    return this.x;
  }
  kick(v) { this.v += v; }
  snap(x) { this.x = x; this.t = x; this.v = 0; }
}

// a hanging weight on a rope: gives limp arms real swing
export class Dangle {
  constructor() { this.p = new V3(); this.v = new V3(); this.ok = false; }
  reset() { this.ok = false; }
  step(anchor, len, dt) {
    if (!this.ok) { this.p.set(anchor.x, anchor.y - len, anchor.z); this.v.set(0, 0, 0); this.ok = true; }
    this.v.y -= 9.8 * dt;
    this.v.multiplyScalar(Math.pow(0.04, dt));
    this.p.addScaledVector(this.v, dt);
    const d = new V3().subVectors(this.p, anchor), L = d.length();
    if (L > len) {
      d.multiplyScalar(1 / L);
      this.p.copy(anchor).addScaledVector(d, len);
      const out = this.v.dot(d);
      if (out > 0) this.v.addScaledVector(d, -out);
    }
    if (this.p.y < 0.05) { this.p.y = 0.05; if (this.v.y < 0) this.v.y = 0; }
    return this.p;
  }
}

// tossed / dropped objects: gravity, bounce, tumble, settle
export class Prop {
  constructor(obj, o) {
    o = o || {};
    this.o = obj; this.v = new V3(); this.w = new V3(); this.on = false;
    this.r = o.r || 0.04; this.bounce = o.bounce === undefined ? 0.35 : o.bounce;
    this.rest = o.rest || null; this.floor = 0; this.grounded = false;
    this.onHit = null;
  }
  launch(pos, vel, ang) {
    this.o.position.copy(pos); this.v.copy(vel); this.w.copy(ang || new V3()); this.on = true; this.grounded = false;
  }
  step(dt) {
    if (!this.on) return;
    this.v.y -= 9.8 * dt;
    this.o.position.addScaledVector(this.v, dt);
    const a = this.w.length();
    if (a > 1e-3) {
      const q = new Qn().setFromAxisAngle(this.w.clone().multiplyScalar(1 / a), a * dt);
      this.o.quaternion.premultiply(q);
    }
    if (this.o.position.y < this.floor + this.r) {
      this.o.position.y = this.floor + this.r;
      if (this.v.y < -0.6 && this.onHit) this.onHit(-this.v.y);
      if (this.v.y < 0) this.v.y *= -this.bounce;
      if (Math.abs(this.v.y) < 0.5) { this.v.y = 0; this.grounded = true; }
      this.v.x *= 0.72; this.v.z *= 0.72; this.w.multiplyScalar(0.55);
    }
    if (this.grounded) {
      this.v.x *= 0.9; this.v.z *= 0.9; this.w.multiplyScalar(0.85);
      if (this.rest) this.o.quaternion.slerp(this.rest, 1 - Math.exp(-dt * 8));
    }
  }
}

export class Sparks {
  constructor(max) {
    this.max = max || 240; this.items = [];
    this.pos = new Float32Array(this.max * 3); this.col = new Float32Array(this.max * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.075, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.pts.frustumCulled = false;
    for (let i = 0; i < this.max; i++) this.pos[i * 3 + 1] = -999;
  }
  burst(p, n, speed, color, grav) {
    const c = new THREE.Color(color || 0xffd36a);
    for (let i = 0; i < n && this.items.length < this.max; i++) {
      const d = new V3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random()));
      this.items.push({ p: p.clone(), v: d, life: 0.35 + Math.random() * 0.5, max: 0.8, c: c, g: grav === undefined ? 6 : grav });
    }
  }
  update(dt) {
    const it = this.items;
    for (let i = it.length - 1; i >= 0; i--) {
      const s = it[i];
      s.life -= dt; s.v.y -= s.g * dt; s.p.addScaledVector(s.v, dt);
      if (s.life <= 0) it.splice(i, 1);
    }
    for (let i = 0; i < this.max; i++) {
      const s = it[i];
      if (s) {
        const f = clamp(s.life / 0.6);
        this.pos[i * 3] = s.p.x; this.pos[i * 3 + 1] = s.p.y; this.pos[i * 3 + 2] = s.p.z;
        this.col[i * 3] = s.c.r * f; this.col[i * 3 + 1] = s.c.g * f; this.col[i * 3 + 2] = s.c.b * f;
      } else this.pos[i * 3 + 1] = -999;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
  }
}

/* closest points between two segments (Ericson); returns s on the first, t on the second, squared distance */
export function segSeg(p1, q1, p2, q2) {
  const d1 = new V3().subVectors(q1, p1), d2 = new V3().subVectors(q2, p2), r = new V3().subVectors(p1, p2);
  const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r);
  let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = 0; t = 0; }
  else if (a <= 1e-9) { s = 0; t = clamp(f / e); }
  else {
    const c = d1.dot(r);
    if (e <= 1e-9) { t = 0; s = clamp(-c / a); }
    else {
      const b = d1.dot(d2), den = a * e - b * b;
      s = den > 1e-9 ? clamp((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  const c1 = p1.clone().addScaledVector(d1, s), c2 = p2.clone().addScaledVector(d2, t);
  return { s: s, t: t, d2: c1.distanceToSquared(c2), c1: c1, c2: c2 };
}

/* ---------------------------------------------------------------- two-bone IK */
const DOWN = new V3(0, -1, 0);
const _p0 = new V3(), _d = new V3(), _mid = new V3(), _pv = new V3(), _tg = new V3(), _a = new V3();
const _q1 = new Qn(), _q2 = new Qn();
export function ik2(root, mid, l1, l2, target, pole) {
  root.updateMatrixWorld(true);
  root.getWorldPosition(_p0);
  _d.subVectors(target, _p0);
  let dist = _d.length();
  if (dist < 1e-5) { _d.set(0, -1, 0); dist = 1e-5; } else _d.multiplyScalar(1 / dist);
  dist = clamp(dist, Math.abs(l1 - l2) * 1.02 + 1e-3, (l1 + l2) * 0.998);
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _pv.subVectors(pole, _p0);
  _pv.addScaledVector(_d, -_pv.dot(_d));
  if (_pv.lengthSq() < 1e-8) { _pv.set(0, 0, 1).addScaledVector(_d, -_d.z); if (_pv.lengthSq() < 1e-8) _pv.set(1, 0, 0); }
  _pv.normalize();
  _mid.copy(_p0).addScaledVector(_d, a).addScaledVector(_pv, h);
  _tg.copy(_p0).addScaledVector(_d, dist);
  _a.subVectors(_mid, _p0).normalize();
  _q1.setFromUnitVectors(DOWN, _a);
  root.parent.getWorldQuaternion(_q2);
  root.quaternion.copy(_q2.invert().multiply(_q1));
  root.updateMatrixWorld(true);
  _a.subVectors(_tg, _mid).normalize();
  _q1.setFromUnitVectors(DOWN, _a);
  root.getWorldQuaternion(_q2);
  mid.quaternion.copy(_q2.invert().multiply(_q1));
  mid.updateMatrixWorld(true);
}

/* ---------------------------------------------------------------- people */
function limb(parent, len, r0, r1, color, o) {
  o = o || {};
  const m = toon(new THREE.CylinderGeometry(r0, r1, len, 10), color, { t: o.t || 0.08, outline: o.outline });
  m.position.y = -len / 2;
  parent.add(m);
  return m;
}
function ball(parent, r, color, y, o) {
  const m = toon(new THREE.SphereGeometry(r, 12, 9), color, o || { t: 0.1 });
  m.position.y = y || 0;
  parent.add(m);
  return m;
}

export function person(o) {
  const s = o.h, hs = o.hs || 1;
  const L = { thigh: 0.245 * s, shin: 0.235 * s, upper: 0.155 * s, fore: 0.145 * s };
  const legLen = L.thigh + L.shin, ankleH = 0.042 * s;
  const hipW = 0.055 * s, shW = 0.12 * s, T = 0.31 * s;
  const restY = ankleH + legLen * 0.985;
  const skin = o.skin, top = o.top, bottom = o.bottom;

  const g = new THREE.Group();
  const pelvis = new THREE.Group(); pelvis.position.y = restY; g.add(pelvis);
  const hipMesh = toon(new THREE.SphereGeometry(0.085 * s, 12, 9), o.skirt ? o.skirt : bottom, { t: 0.05 });
  hipMesh.scale.set(1.05, 0.7, 0.8); pelvis.add(hipMesh);
  if (o.skirt) {
    const sk = toon(new THREE.CylinderGeometry(0.085 * s, 0.15 * s, 0.17 * s, 16, 1, true), o.skirt, { t: 0.04 });
    sk.material.side = THREE.DoubleSide; sk.position.y = -0.05 * s; pelvis.add(sk);
  }

  /* legs */
  const legs = [];
  [1, -1].forEach(function (sg) {
    const hip = new THREE.Group(); hip.position.set(sg * hipW, 0, 0); pelvis.add(hip);
    limb(hip, L.thigh, 0.044 * s, 0.036 * s, o.thigh !== undefined ? o.thigh : bottom, { t: 0.07 });
    const knee = new THREE.Group(); knee.position.y = -L.thigh; hip.add(knee);
    ball(knee, 0.036 * s, o.shin !== undefined ? o.shin : bottom, 0, { t: 0.08, outline: false });
    limb(knee, L.shin, 0.035 * s, 0.027 * s, o.shin !== undefined ? o.shin : bottom, { t: 0.08 });
    const foot = new THREE.Group(); foot.position.y = -L.shin; knee.add(foot);
    const shoe = toon(new THREE.CapsuleGeometry(0.03 * s, 0.09 * s, 4, 8), o.shoe || 0x1c1c22, { t: 0.08 });
    shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.15, 1, 0.75); shoe.position.set(0, -0.012 * s, 0.035 * s); foot.add(shoe);
    const sole = toon(new THREE.BoxGeometry(0.068 * s, 0.014 * s, 0.17 * s), 0xe8e8ec, { t: 0.05, outline: false });
    sole.position.set(0, -0.03 * s, 0.03 * s); foot.add(sole);
    legs.push({ hip: hip, knee: knee, foot: foot, sg: sg, target: new V3(sg * hipW, ankleH, 0), pole: new V3(0, 0, 1) });
  });

  /* torso */
  const torso = new THREE.Group(); pelvis.add(torso);
  const prof = [[0.07, 0], [0.074, 0.05], [0.082, 0.13], [0.092, 0.21], [0.095, 0.26], [0.082, 0.295], [0.05, 0.315]].map(function (p) { return new THREE.Vector2(p[0] * s, p[1] * s); });
  const body = toon(new THREE.LatheGeometry(prof, 16), o.jacket || top, { t: 0.04 });
  body.scale.z = 0.76; torso.add(body);
  if (o.jacket) {
    const shirt = toon(new THREE.PlaneGeometry(0.07 * s, 0.2 * s), o.shirt || 0xf2f2f4, { outline: false, cast: false });
    shirt.position.set(0, 0.2 * s, 0.075 * s); torso.add(shirt);
  }
  if (o.tie) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.02 * s, 0.14 * s, 0.01 * s), new THREE.MeshToonMaterial({ color: o.tie }));
    t.position.set(0, 0.2 * s, 0.079 * s); torso.add(t);
  }
  const neck = toon(new THREE.CylinderGeometry(0.03 * s, 0.034 * s, 0.05 * s, 10), skin, { t: 0.1 });
  neck.position.y = T + 0.004 * s; torso.add(neck);

  /* arms */
  const arms = [];
  [1, -1].forEach(function (sg) {
    const sh = new THREE.Group(); sh.position.set(sg * shW, 0.275 * s, 0); torso.add(sh);
    ball(sh, 0.036 * s, o.armUp !== undefined ? o.armUp : (o.sleeve !== undefined ? o.sleeve : (o.jacket || top)), 0, { t: 0.08, outline: false });
    limb(sh, L.upper, 0.032 * s, 0.026 * s, o.armUp !== undefined ? o.armUp : (o.sleeve !== undefined ? o.sleeve : (o.jacket || top)), { t: 0.08 });
    const el = new THREE.Group(); el.position.y = -L.upper; sh.add(el);
    ball(el, 0.026 * s, o.armLow !== undefined ? o.armLow : (o.jacket || top), 0, { t: 0.08, outline: false });
    limb(el, L.fore, 0.026 * s, 0.021 * s, o.armLow !== undefined ? o.armLow : (o.jacket || top), { t: 0.08 });
    const hand = new THREE.Group(); hand.position.y = -L.fore; el.add(hand);
    const palm = toon(new THREE.SphereGeometry(0.03 * s, 10, 8), skin, { t: 0.12 }); palm.scale.set(0.85, 1.1, 0.6); palm.position.y = -0.016 * s; hand.add(palm);
    const th = toon(new THREE.SphereGeometry(0.013 * s, 8, 6), skin, { t: 0.15, outline: false }); th.position.set(-sg * 0.02 * s, -0.012 * s, 0.014 * s); hand.add(th);
    arms.push({ sh: sh, el: el, hand: hand, sg: sg, mode: 'rest', tw: new V3(), tl: new V3(), dangle: new Dangle(), poleDir: new V3(sg * 0.5, -0.5, -0.7) });
  });

  /* head */
  const hr = 0.078 * s * hs;
  const head = new THREE.Group(); head.position.y = T + 0.03 * s + hr * 0.92; torso.add(head);
  const face = toon(new THREE.SphereGeometry(hr, 24, 18), skin, { t: 0.035 });
  face.scale.set(0.96, 1.04, 0.98); head.add(face);
  [-1, 1].forEach(function (sg) {
    const ear = toon(new THREE.SphereGeometry(hr * 0.17, 8, 6), skin, { t: 0.12, outline: false });
    ear.position.set(sg * hr * 0.95, -hr * 0.05, 0); ear.scale.z = 0.6; head.add(ear);
  });
  const eyes = [];
  [-1, 1].forEach(function (sg) {
    const eg = new THREE.Group(); eg.position.set(sg * hr * 0.37, -hr * 0.02, hr * 0.86); head.add(eg);
    const w = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.2, 12, 10), basic(0xffffff)); w.scale.set(1, 1.25, 0.45); eg.add(w);
    const ir = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.125, 10, 8), basic(o.eye || 0x3b2a22)); ir.scale.set(1, 1.35, 0.5); ir.position.z = hr * 0.05; eg.add(ir);
    const pu = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.06, 8, 6), basic(0x0a0a0e)); pu.scale.set(1, 1.3, 0.5); pu.position.z = hr * 0.09; eg.add(pu);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.035, 6, 5), basic(0xffffff)); hl.position.set(hr * 0.04, hr * 0.06, hr * 0.12); eg.add(hl);
    const br = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.34, hr * 0.045, hr * 0.05), basic(o.brow !== undefined ? o.brow : o.hair)); br.position.set(sg * hr * 0.37, hr * 0.27, hr * 0.9); br.rotation.z = -sg * 0.12; head.add(br);
    eyes.push(eg);
  });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.05, 6, 5), basic(0xc99a82)); nose.position.set(0, -hr * 0.2, hr * 0.97); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.2, hr * 0.03, hr * 0.03), basic(0x8a4040)); mouth.position.set(0, -hr * 0.42, hr * 0.92); head.add(mouth);

  const hairCap = toon(new THREE.SphereGeometry(hr * 1.06, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), o.hair, { t: 0.035 });
  hairCap.position.y = hr * 0.04; hairCap.rotation.x = -0.18; head.add(hairCap);
  const back = toon(new THREE.SphereGeometry(hr * 1.04, 20, 14), o.hair, { t: 0.035 });
  back.position.set(0, hr * 0.02, -hr * 0.16); head.add(back);
  // bangs
  for (let i = -2; i <= 2; i++) {
    const b = toon(new THREE.ConeGeometry(hr * 0.2, hr * 0.5, 6), o.hair, { t: 0.1 });
    b.position.set(i * hr * 0.3, hr * 0.68, hr * 0.78); b.rotation.x = Math.PI * 0.85; b.rotation.z = i * 0.22; head.add(b);
  }
  if (o.longHair) {
    const lh = toon(new THREE.CylinderGeometry(hr * 0.95, hr * 0.45, 0.3 * s, 14), o.hair, { t: 0.035 });
    lh.position.set(0, -0.12 * s, -hr * 0.55); head.add(lh);
    [-1, 1].forEach(function (sg) {
      const sd = toon(new THREE.CapsuleGeometry(hr * 0.16, 0.16 * s, 4, 8), o.hair, { t: 0.08 });
      sd.position.set(sg * hr * 0.9, -hr * 0.55, hr * 0.12); head.add(sd);
    });
  }
  if (o.spiky) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const c = toon(new THREE.ConeGeometry(hr * 0.2, hr * 0.55, 6), o.hair, { t: 0.1 });
      c.position.set(Math.cos(a) * hr * 0.62, hr * 0.78, Math.sin(a) * hr * 0.55);
      c.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); head.add(c);
    }
  }
  if (o.cowlick) {
    const c = toon(new THREE.ConeGeometry(hr * 0.13, hr * 0.55, 6), o.hair, { t: 0.12 });
    c.position.set(0, hr * 1.12, hr * 0.35); c.rotation.x = 0.7; head.add(c);
  }
  if (o.glasses) {
    [-1, 1].forEach(function (sg) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(hr * 0.26, hr * 0.035, 6, 20), basic(0x15151a));
      r.position.set(sg * hr * 0.37, -hr * 0.02, hr * 0.97); head.add(r);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(hr * 0.25, 16), new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.22 }));
      lens.position.set(sg * hr * 0.37, -hr * 0.02, hr * 0.965); head.add(lens);
    });
    const br2 = new THREE.Mesh(new THREE.BoxGeometry(hr * 0.2, hr * 0.04, hr * 0.04), basic(0x15151a)); br2.position.set(0, 0, hr * 0.98); head.add(br2);
  }
  if (o.mustache) {
    const m = toon(new THREE.CapsuleGeometry(hr * 0.06, hr * 0.5, 4, 8), 0x2a1d17, { t: 0.1, outline: false });
    m.rotation.z = Math.PI / 2; m.position.set(0, -hr * 0.33, hr * 0.95); head.add(m);
  }
  if (o.bow) {
    [-1, 1].forEach(function (sg) {
      const w = toon(new THREE.ConeGeometry(0.026 * s, 0.05 * s, 4), 0xd42a2a, { t: 0.1, outline: false });
      w.rotation.z = sg * Math.PI / 2; w.position.set(sg * 0.03 * s, T - 0.012 * s, 0.07 * s); torso.add(w);
    });
    const k = toon(new THREE.SphereGeometry(0.014 * s, 8, 6), 0xb01e1e, { t: 0.1, outline: false }); k.position.set(0, T - 0.012 * s, 0.073 * s); torso.add(k);
  }
  if (o.collar) {
    const c = toon(new THREE.TorusGeometry(0.045 * s, 0.014 * s, 6, 14), o.collar, { outline: false }); c.rotation.x = Math.PI / 2; c.position.y = T - 0.01 * s; torso.add(c);
  }

  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.2 * s, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.01; g.add(blob);

  const P = {
    g: g, pelvis: pelvis, torso: torso, head: head, legs: legs, arms: arms, s: s, L: L, hr: hr,
    restY: restY, ankleH: ankleH, hipW: hipW, shW: shW, T: T, eyes: eyes, mouth: mouth,
    blinkT: 2 + Math.random() * 3, t: Math.random() * 10, breathe: 1
  };
  const _w = new V3(), _w2 = new V3(), _q = new Qn(), _q3 = new Qn();

  P.hand = (i) => arms[i].hand;
  P.worldOf = (obj, out) => obj.getWorldPosition(out || new V3());
  P.shoulderMid = (out) => { out = out || new V3(); g.updateMatrixWorld(true); return torso.localToWorld(out.set(0, 0.275 * s, 0)); };
  P.armWorld = (i, v) => { arms[i].mode = 'world'; arms[i].tw.copy(v); };
  P.armTorso = (i, x, y, z) => { arms[i].mode = 'torso'; arms[i].tl.set(x, y, z); };
  P.armRest = (i) => { arms[i].mode = 'rest'; };
  P.armLimp = (i) => { if (arms[i].mode !== 'dangle') { arms[i].mode = 'dangle'; arms[i].dangle.reset(); } };
  P.restAll = () => { arms.forEach((a, i) => P.armRest(i)); legs.forEach((l) => l.target.set(l.sg * hipW, ankleH, 0)); };
  P.leg = (i, x, y, z) => legs[i].target.set(x, y, z);
  P.look = (pt, k) => {
    k = k === undefined ? 1 : k;
    torso.updateMatrixWorld(true);
    const l = torso.worldToLocal(pt.clone()).sub(head.position);
    const yaw = clamp(Math.atan2(l.x, l.z), -1.1, 1.1), pit = clamp(-Math.atan2(l.y, Math.hypot(l.x, l.z)), -0.6, 0.6);
    head.rotation.set(pit * k, yaw * k, 0);
  };
  P.capsules = () => {
    g.updateMatrixWorld(true);
    const w = (ob) => ob.getWorldPosition(new V3()), out = [];
    legs.forEach(function (l, i) {
      out.push({ a: w(l.hip), b: w(l.knee), r: 0.044 * s, tag: 'legs', id: 'L' + i });
      out.push({ a: w(l.knee), b: w(l.foot), r: 0.035 * s, tag: 'legs', id: 'S' + i });
    });
    out.push({ a: w(pelvis), b: torso.localToWorld(new V3(0, 0.31 * s, 0)), r: 0.1 * s, tag: 'torso', id: 'T' });
    const hc = w(head); out.push({ a: hc, b: hc.clone(), r: hr * 1.1, tag: 'head', id: 'H' });
    arms.forEach(function (a, i) {
      out.push({ a: w(a.sh), b: w(a.el), r: 0.035 * s, tag: 'arms', id: 'A' + i });
      out.push({ a: w(a.el), b: w(a.hand), r: 0.032 * s, tag: 'arms', id: 'F' + i });
    });
    return out;
  };
  // run cycle: ph in radians, amt 0..1
  P.run = (ph, amt) => {
    legs.forEach(function (l, i) {
      const p = ph + (i ? Math.PI : 0);
      l.target.set(l.sg * hipW, ankleH + Math.max(0, Math.cos(p)) * 0.2 * s * amt, Math.sin(p) * 0.34 * s * amt);
    });
    arms.forEach(function (a, i) {
      const p = ph + (i ? 0 : Math.PI);
      P.armTorso(i, a.sg * 0.13 * s, 0.02 * s + 0.07 * s * amt, Math.sin(p) * 0.25 * s * amt);
    });
    torso.rotation.x = 0.22 * amt;
    pelvis.position.y = restY - 0.035 * s * amt + Math.abs(Math.sin(ph)) * 0.03 * s * amt;
  };

  P.solve = (dt) => {
    P.t += dt;
    g.updateMatrixWorld(true);
    // idle life: breathing + blink
    const br = Math.sin(P.t * 1.9) * 0.006 * P.breathe;
    torso.scale.set(1 + br, 1 + br * 0.5, 1 + br);
    P.blinkT -= dt;
    const blink = P.blinkT < 0 && P.blinkT > -0.12 ? 0.1 : 1;
    if (P.blinkT < -0.12) P.blinkT = 2 + Math.random() * 4;
    eyes.forEach((e) => { e.scale.y = blink; });

    arms.forEach(function (a) {
      a.sh.getWorldPosition(_w);
      let tgt;
      if (a.mode === 'world') tgt = a.tw;
      else if (a.mode === 'torso') tgt = torso.localToWorld(_w2.copy(a.tl));
      else if (a.mode === 'dangle') tgt = a.dangle.step(_w, (L.upper + L.fore) * 0.9, dt);
      else tgt = torso.localToWorld(_w2.set(a.sg * 0.15 * s, 0.275 * s - (L.upper + L.fore) * 0.97, 0.012 * s));
      const pole = _w.clone().add(a.poleDir.clone().applyQuaternion(torso.getWorldQuaternion(_q)).multiplyScalar(0.5));
      ik2(a.sh, a.el, L.upper, L.fore, tgt.clone(), pole);
    });
    legs.forEach(function (l) {
      const tgt = g.localToWorld(l.target.clone());
      l.hip.getWorldPosition(_w);
      const pole = _w.clone().add(l.pole.clone().applyQuaternion(g.getWorldQuaternion(_q)));
      ik2(l.hip, l.knee, L.thigh, L.shin, tgt, pole);
      l.knee.getWorldQuaternion(_q);
      g.getWorldQuaternion(_q3);
      l.foot.quaternion.copy(_q.invert().multiply(_q3));
    });
  };

  P.restAll();
  return P;
}

/* ---------------------------------------------------------------- helicopter */
export function makeHeli(o) {
  o = o || {};
  const col = o.color || 0x3562b8, trim = o.trim || 0xf2f2f4, dark = 0x1b1d24;
  const g = new THREE.Group();
  // cabin floor and belly
  const floor = toon(new THREE.BoxGeometry(1.9, 0.14, 2.7), col, { t: 0.03 }); floor.position.set(0, 0.62, 0.3); g.add(floor);
  const belly = toon(new THREE.CylinderGeometry(0.6, 0.85, 0.45, 14), col, { t: 0.03 }); belly.scale.z = 1.6; belly.position.set(0, 0.45, 0.2); g.add(belly);
  // glass bubble (see-through, with a frame)
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshToonMaterial({ color: 0xb4e4ff, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }));
  glass.scale.set(0.95, 1.0, 1.35); glass.position.set(0, 0.69, 0.35); g.add(glass);
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.025, 6, 28, Math.PI), new THREE.MeshBasicMaterial({ color: dark }));
    rib.scale.set(0.95, 1.0, 1.35 * 0.0 + 0.01); rib.rotation.y = i * Math.PI / 3; rib.position.set(0, 0.69, 0.35); rib.scale.set(0.95 * (i === 1 ? 0.01 : 1), 1, 1); g.add(rib);
  }
  // roof, engine cowl and mast
  const roof = toon(new THREE.BoxGeometry(1.5, 0.12, 1.4), col, { t: 0.03 }); roof.position.set(0, 2.05, -0.55); g.add(roof);
  const cowl = toon(new THREE.CapsuleGeometry(0.46, 1.0, 6, 14), col, { t: 0.03 }); cowl.rotation.x = Math.PI / 2; cowl.scale.set(1, 1, 1.0); cowl.position.set(0, 1.4, -1.3); g.add(cowl);
  const stripe = toon(new THREE.BoxGeometry(1.95, 0.1, 2.2), trim, { t: 0.02, outline: false }); stripe.position.set(0, 0.8, 0.3); g.add(stripe);
  const mast = toon(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 10), dark, { t: 0.1 }); mast.position.set(0, 2.5, -0.95); g.add(mast);
  // tail
  const boom = toon(new THREE.CylinderGeometry(0.11, 0.2, 4.6, 12), col, { t: 0.04 }); boom.rotation.x = Math.PI / 2; boom.position.set(0, 1.5, -4.0); g.add(boom);
  const finV = toon(new THREE.BoxGeometry(0.07, 1.0, 0.7), col, { t: 0.04 }); finV.position.set(0, 1.95, -6.1); finV.rotation.x = -0.2; g.add(finV);
  const finH = toon(new THREE.BoxGeometry(1.1, 0.06, 0.45), col, { t: 0.04 }); finH.position.set(0, 1.5, -5.7); g.add(finH);
  // skids
  [-0.95, 0.95].forEach(function (x) {
    const sk = toon(new THREE.CapsuleGeometry(0.05, 2.9, 4, 8), dark, { t: 0.1 }); sk.rotation.x = Math.PI / 2; sk.position.set(x, 0.06, 0.2); g.add(sk);
    const up = toon(new THREE.CapsuleGeometry(0.05, 0.5, 4, 6), dark, { t: 0.1 }); up.rotation.x = Math.PI / 2; up.position.set(x, 0.06, 1.55); up.rotation.set(0.5, 0, 0); g.add(up);
    [-0.6, 0.9].forEach(function (z) {
      const st = toon(new THREE.CylinderGeometry(0.035, 0.035, 0.58, 6), dark, { t: 0.1 }); st.position.set(x * 0.93, 0.34, z); st.rotation.z = x > 0 ? 0.12 : -0.12; g.add(st);
    });
  });
  // main rotor
  const rotor = new THREE.Group(); rotor.position.set(0, 2.98, -0.95); g.add(rotor);
  const hub = toon(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10), dark, { t: 0.1 }); rotor.add(hub);
  [0, Math.PI].forEach(function (a) {
    const bl = toon(new THREE.BoxGeometry(3.9, 0.035, 0.26), 0x14161b, { t: 0.06 }); bl.position.x = Math.cos(a) * 2.0; rotor.add(bl);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.27), basic(0xffb43a)); tip.position.x = Math.cos(a) * 3.8; rotor.add(tip);
  });
  const blur = new THREE.Mesh(new THREE.CircleGeometry(4.0, 40), new THREE.MeshBasicMaterial({ color: 0xcfd8ee, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide }));
  blur.rotation.x = -Math.PI / 2; rotor.add(blur);
  // tail rotor
  const trot = new THREE.Group(); trot.position.set(0.14, 1.95, -6.1); g.add(trot);
  [0, Math.PI / 2].forEach(function (a) {
    const b = toon(new THREE.BoxGeometry(0.05, 0.9, 0.1), 0x14161b, { t: 0.06 }); b.rotation.x = a; trot.add(b);
  });
  // lights
  const nav = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), basic(0xff3030)); nav.position.set(-0.8, 0.66, 1.4); g.add(nav);
  const nav2 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), basic(0x30ff60)); nav2.position.set(0.8, 0.66, 1.4); g.add(nav2);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), basic(0xff2020)); beacon.position.set(0, 2.1, -6.3); g.add(beacon);
  return { g: g, rotor: rotor, trot: trot, blur: blur, beacon: beacon, floorY: 0.69 };
}
