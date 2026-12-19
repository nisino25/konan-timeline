import * as THREE from 'three';
import { toon, person, makeHeli, Spring, Prop, Sparks, segSeg, clamp, lerp, ss } from './rig.js';
import { sfx, rotorSnd } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createHeliport(ctx) {
  const root = new THREE.Group();
  const ui = ctx.ui;

  /* ---------- lights and world ---------- */
  root.add(new THREE.AmbientLight(0x8a96d8, 0.95));
  const moon = new THREE.DirectionalLight(0xb7c4ff, 1.35);
  moon.position.set(-6, 14, 9); moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  const sc = moon.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 40;
  moon.shadow.bias = -0.0008;
  root.add(moon);
  const lamp = new THREE.PointLight(0xffd9a0, 55, 24, 2); lamp.position.set(0, 5, 1); root.add(lamp);
  const flashLight = new THREE.PointLight(0xffc070, 0, 8, 2); root.add(flashLight);

  const roof = toon(new THREE.BoxGeometry(40, 0.6, 40), 0x2a3150, { outline: false }); roof.position.y = -0.3; root.add(roof);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(6.4, 64), new THREE.MeshToonMaterial({ color: 0x353f63 })); pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.01, -5.5); pad.receiveShadow = true; root.add(pad);
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.7, 6.0, 64), new THREE.MeshBasicMaterial({ color: 0xf2c14e })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.02, -5.5); root.add(ring);
  [[-0.9, 0.35, 3.2], [0.9, 0.35, 3.2], [0, 2.2, 0.35]].forEach(function (p) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(p[1], 0.02, p[2]), new THREE.MeshBasicMaterial({ color: 0xf2c14e })); b.position.set(p[0], 0.025, -5.5); root.add(b);
  });
  const lights = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
    l.position.set(Math.cos(a) * 6.2, 0.11, -5.5 + Math.sin(a) * 6.2); root.add(l); lights.push(l);
  }
  [[0, 19.8, 40, 0.4], [0, -19.8, 40, 0.4], [19.8, 0, 0.4, 40], [-19.8, 0, 0.4, 40]].forEach(function (p) {
    const w = toon(new THREE.BoxGeometry(p[2], 1.0, p[3]), 0x3a4260, { outline: false }); w.position.set(p[0], 0.5, p[1]); root.add(w);
  });
  // far city
  (function () {
    const count = 130, inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshToonMaterial({ color: 0xffffff }), count);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, r = 26 + Math.random() * 70, w = 3 + Math.random() * 6, d = 3 + Math.random() * 6, h = 20 + Math.random() * 40, top = -6 - Math.random() * 24;
      m.compose(V(Math.cos(a) * r, top - h / 2, Math.sin(a) * r), new THREE.Quaternion(), V(w, h, d));
      inst.setMatrixAt(i, m); c.setHSL(0.62 + Math.random() * 0.05, 0.4, 0.1 + Math.random() * 0.07); inst.setColorAt(i, c);
    }
    root.add(inst);
    const n = 3000, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, r = 24 + Math.random() * 70; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = -8 - Math.random() * 24; pos[i * 3 + 2] = Math.sin(a) * r; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    root.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffd98a, size: 0.4, fog: false })));
    const sn = 500, sp = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) { const a = Math.random() * Math.PI * 2, e = 0.12 + Math.random() * 1.3, r = 190; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    root.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, sizeAttenuation: false, fog: false })));
    const mo = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 16), new THREE.MeshBasicMaterial({ color: 0xfff3c8, fog: false })); mo.position.set(-70, 70, -140); root.add(mo);
  })();

  const heli = makeHeli({ color: 0x3562b8 });
  heli.g.position.set(0, 0, -5.5); heli.g.rotation.y = 0.35; root.add(heli.g);
  heli.blur.material.opacity = 0.1;

  /* ---------- people ---------- */
  const ran = person({ h: 1.62, skin: 0xffdcc0, hair: 0x5a3a2c, eye: 0x3a5aa8, top: 0xf2f4fa, armLow: 0xffdcc0, skirt: 0x2c3f7a, bottom: 0xffdcc0, shoe: 0x6b3a2a, longHair: true });
  const sawaki = person({ h: 1.78, skin: 0xf2cfb0, hair: 0x15110f, jacket: 0x1b1f2b, tie: 0x7a1a1a, bottom: 0x12141b, shoe: 0x0e0e10 });
  const conan = person({ h: 1.0, hs: 1.38, skin: 0xffdcc0, hair: 0x1d1a1a, eye: 0x2a4a9a, jacket: 0x2b4aa0, bottom: 0x3b4f8f, shin: 0xffdcc0, shoe: 0xc8321e, glasses: true, bow: true, cowlick: true, armLow: 0x2b4aa0 });
  const shira = person({ h: 1.78, skin: 0xf2cfb0, hair: 0x8a6240, jacket: 0xaaa28c, tie: 0x3a3a55, bottom: 0x3c3f4a, shoe: 0x1a1a1e });
  const kogoro = person({ h: 1.76, skin: 0xf2cfb0, hair: 0x2a2220, jacket: 0x7a5c3a, tie: 0x9b1c1c, bottom: 0x5a432b, shoe: 0x1a1210, mustache: true });
  [ran, sawaki, conan, shira, kogoro].forEach(function (p) { root.add(p.g); });
  sawaki.g.rotation.order = 'YXZ';
  [ran, sawaki].forEach(function (p) { p.arms.forEach(function (a) { a.dangle.reset(); }); });

  const RAN0 = V(0, 0, 0), SAW0 = V(0, 0, -0.3), CON0 = V(0.35, 0, 3.5), SHI0 = V(-0.95, 0, 4.3), KOG0 = V(-7, 0, 1.4);

  /* ---------- props ---------- */
  const gun = new THREE.Group();
  (function () {
    const slide = toon(new THREE.BoxGeometry(0.03, 0.036, 0.16), 0x2a2d36, { t: 0.1 }); slide.position.z = 0.08; gun.add(slide);
    const grip = toon(new THREE.BoxGeometry(0.03, 0.07, 0.04), 0x15151a, { t: 0.1 }); grip.position.set(0, -0.05, 0.03); grip.rotation.x = -0.25; gun.add(grip);
    root.add(gun);
  })();
  const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe27a })); muzzleFlash.position.z = 0.19; muzzleFlash.visible = false; gun.add(muzzleFlash);
  const gunP = new Prop(gun, { r: 0.03, bounce: 0.3, rest: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.6, Math.PI / 2)) });
  gunP.onHit = function (v) { sfx.clank(); };

  const knife = new THREE.Group();
  (function () {
    const blade = toon(new THREE.BoxGeometry(0.2, 0.026, 0.006), 0xe9eff8, { t: 0.2 }); blade.position.x = -0.12; knife.add(blade);
    const grip = toon(new THREE.BoxGeometry(0.09, 0.03, 0.03), 0x2a2020, { t: 0.15 }); grip.position.x = 0.02; knife.add(grip);
    root.add(knife);
  })();
  const knifeP = new Prop(knife, { r: 0.02, bounce: 0.3, rest: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.5)) });
  knifeP.onHit = function () { sfx.clank(); };

  const bullet = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd24a })); bullet.visible = false; root.add(bullet);
  const trail = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 1), new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.7 })); trail.visible = false; root.add(trail);
  const sparks = new Sparks(300); root.add(sparks.pts);
  const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 6), new THREE.MeshBasicMaterial({ color: 0xd6a24a })); casing.visible = false; root.add(casing);
  const casingP = new Prop(casing, { r: 0.01, bounce: 0.4 }); casingP.onHit = function () { sfx.beep(); };

  /* ---------- state ---------- */
  const spr = {
    ranDrop: new Spring(0, 38, 7), ranLean: new Spring(0, 30, 6), ranSit: new Spring(0, 14, 5), ranHead: new Spring(0, 30, 5),
    sawLean: new Spring(0, 40, 6), sawZ: new Spring(0, 40, 8), sawYaw: new Spring(0, 22, 6), sawPitch: new Spring(0, 16, 3.2),
    conCrouch: new Spring(0, 40, 9), conX: new Spring(CON0.x, 30, 11), conZ: new Spring(CON0.z, 30, 11), conYaw: new Spring(Math.PI, 40, 10),
    recoil: new Spring(0, 160, 10), kogLean: new Spring(0, 30, 7), kogDrop: new Spring(0, 26, 8), shiDrop: new Spring(0, 26, 8)
  };
  let phase = 'title', pt = 0, tAll = 0, st = 0, auto = false;
  let ammo = 3, danger = 0, aimElapsed = 0, usedShots = 0;
  let gunState = 'shira'; // shira | prop | conan
  let aimNdc = { x: 0, y: 0 }, aimTouch = false, aimActive = false, swayT = 0;
  let bul = null, timeScale = 1, tsTarget = 1, shotResolved = false, hitPoint = V(0, 0.5, 0), arrestPhaseFlags = {};
  let autoT = 0, camPos = V(6, 2.4, 8), camLook = V(0, 1, 0), camFov = 40, camInit = false, bulletCamK = 0;
  let kogPh = 0, kogStepT = 0, drawKnife = true, conanAimK = 0, failTimer = -1, failMsg = '';
  const aimPt = V(0, 0.8, 0), muzzle = V(), aimDir = V(0, 0, -1), shoulderMid = V();
  const raycaster = new THREE.Raycaster(), tmp = V();

  function resetWorld() {
    ran.g.position.copy(RAN0); ran.g.rotation.set(0, 0, 0);
    sawaki.g.position.copy(SAW0); sawaki.g.rotation.set(0, 0, 0);
    conan.g.position.copy(CON0); conan.g.rotation.set(0, Math.PI, 0);
    shira.g.position.copy(SHI0); shira.g.rotation.set(0, Math.PI, 0);
    kogoro.g.position.copy(KOG0); kogoro.g.rotation.set(0, Math.PI / 2, 0);
    [ran, sawaki, conan, shira, kogoro].forEach(function (p) { p.restAll(); p.torso.rotation.set(0, 0, 0); p.pelvis.position.y = p.restY; p.head.rotation.set(0, 0, 0); p.arms.forEach(function (a) { a.dangle.reset(); }); });
    Object.keys(spr).forEach(function (k) { spr[k].snap(0); });
    spr.conX.snap(CON0.x); spr.conZ.snap(CON0.z); spr.conYaw.snap(Math.PI);
    gunState = 'shira'; gunP.on = false; knifeP.on = false; drawKnife = true; casingP.on = false; casing.visible = false;
    bul = null; bullet.visible = false; trail.visible = false; timeScale = 1; tsTarget = 1; shotResolved = false;
    ammo = 3; danger = 0; aimElapsed = 0; usedShots = 0; st = 0; pt = 0; autoT = 0; conanAimK = 0; failTimer = -1; arrestPhaseFlags = {};
    aimActive = false; aimNdc = { x: 0.0, y: -0.3 };
    ui.markers([]);
  }
  function setPhase(p) { phase = p; pt = 0; }

  /* ---------- helpers ---------- */
  function ndcToWorld(nx, ny, out) {
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), ctx.camera);
    const o = raycaster.ray.origin, d = raycaster.ray.direction;
    const t = (0.02 - o.z) / (Math.abs(d.z) < 1e-4 ? -1e-4 : d.z);
    return out.copy(o).addScaledVector(d, t);
  }
  function legTarget() {
    ran.g.updateMatrixWorld(true);
    const c = ran.capsules().filter(function (c) { return c.tag === 'legs'; })[0];
    return c.a.clone().lerp(c.b, 0.55).add(V(-ran.s * 0.04 + 0.01, 0, 0.0));
  }

  /* ---------- poses ---------- */
  function poseHostage(dt) {
    const w = Math.sin(tAll * 1.7);
    // Sawaki: knife at the throat, other hand on her shoulder
    sawaki.torso.rotation.x = spr.sawLean.x;
    sawaki.torso.rotation.z = 0.02 * w;
    if (st <= 0) {
      sawaki.armWorld(0, V(-0.05 + 0.004 * w, 1.33, 0.12));
      sawaki.armWorld(1, V(-0.17, 1.29, 0.0));
      sawaki.arms[0].poleDir.set(0.2, -1, -0.2);
      sawaki.arms[1].poleDir.set(-0.6, -0.8, -0.4);
      // Ran: both hands clutching his arm, frightened
      ran.armWorld(0, V(0.06, 1.27, 0.15));
      ran.armWorld(1, V(-0.14, 1.28, 0.16));
      ran.arms[0].poleDir.set(0.6, -0.9, -0.2); ran.arms[1].poleDir.set(-0.6, -0.9, -0.2);
      ran.head.rotation.set(-0.18 + 0.02 * w, 0, 0.04);
      ran.mouth.scale.y = 3;
    }
    if (drawKnife) {
      sawaki.hand(0) && sawaki.arms[0].hand.getWorldPosition(tmp);
      knife.position.copy(tmp).add(V(0.0, 0.0, 0.0));
      knife.quaternion.setFromEuler(new THREE.Euler(0, 0.12, -0.08 + 0.01 * w));
    }
  }
  sawaki.hand = function (i) { return sawaki.arms[i].hand; };

  function poseConan(dt) {
    conan.g.position.set(spr.conX.x, 0, spr.conZ.x);
    conan.g.rotation.y = spr.conYaw.x;
    const cr = spr.conCrouch.x;
    conan.pelvis.position.y = conan.restY - 0.29 * conan.s * cr;
    conan.torso.rotation.x = 1.15 * cr + 0.04;
    conan.shoulderMid(shoulderMid);
    // low carry position (torso space) and aiming position (world)
    const lowL = V(0.0, -0.02, 0.2).multiplyScalar(conan.s);
    const kk = conanAimK;
    const dir = aimDir.clone();
    const side = new THREE.Vector3().crossVectors(dir, V(0, 1, 0)).normalize();
    const reach = 0.265 * conan.s - spr.recoil.x * 0.05;
    const mid = shoulderMid.clone().addScaledVector(dir, reach);
    mid.y += spr.recoil.x * 0.02;
    for (let i = 0; i < 2; i++) {
      const sg = conan.arms[i].sg;
      const aimP = mid.clone().addScaledVector(side, sg * -0.022 * conan.s);
      const lowW = conan.torso.localToWorld(lowL.clone().add(V(sg * 0.05 * conan.s, 0, 0)));
      conan.armWorld(i, lowW.lerp(aimP, kk));
      conan.arms[i].poleDir.set(sg * 0.7, -0.9, -0.1);
    }
    if (gunState === 'conan') {
      const gp = mid.clone().addScaledVector(dir, 0.01);
      const lowGun = conan.torso.localToWorld(lowL.clone().add(V(0, 0.0, 0.03)));
      gun.position.copy(lowGun.lerp(gp, kk));
      const lowDir = conan.torso.localToWorld(V(0, 0, 1)).sub(conan.torso.localToWorld(V(0, 0, 0)));
      const d2 = lowDir.lerp(dir, kk).normalize();
      gun.quaternion.setFromUnitVectors(V(0, 0, 1), d2);
      gun.scale.setScalar(0.9);
    }
    gun.updateMatrixWorld(true);
  }
  function poseShira(dt) {
    if (!arrestPhaseFlags.shiRun) { shira.g.position.copy(SHI0); shira.torso.rotation.x = 0; }
    shira.pelvis.position.y = shira.restY - spr.shiDrop.x;
    if (gunState === 'shira' && st <= 0 && !arrestPhaseFlags.shiRun) {
      shira.shoulderMid(tmp);
      const dir = V(0, 1.5, -0.3).sub(tmp).normalize();
      const side = new THREE.Vector3().crossVectors(dir, V(0, 1, 0)).normalize();
      const mid = tmp.clone().addScaledVector(dir, 0.46);
      shira.armWorld(0, mid.clone().addScaledVector(side, -0.02));
      shira.armWorld(1, mid.clone().addScaledVector(side, 0.02));
      shira.arms[0].poleDir.set(0.7, -0.9, -0.1); shira.arms[1].poleDir.set(-0.7, -0.9, -0.1);
      gun.position.copy(mid.clone().addScaledVector(dir, 0.04));
      gun.quaternion.setFromUnitVectors(V(0, 0, 1), dir);
      gun.scale.setScalar(1.15);
      shira.look(V(0, 1.4, -0.3));
    } else if (!arrestPhaseFlags.shiRun) {
      shira.armLimp(0); shira.armLimp(1);
      shira.look(V(0, 1.4, 0));
    }
  }

  /* ---------- shooting ---------- */
  function muzzlePos(out) {
    gun.updateMatrixWorld(true);
    return gun.localToWorld(out.set(0, 0, 0.17 * 0.9 / 0.9));
  }
  function fire() {
    if (phase !== 'aim' || bul) return;
    usedShots++;
    muzzlePos(muzzle);
    const dir = aimPt.clone().sub(muzzle).normalize();
    bul = { p: muzzle.clone(), prev: muzzle.clone(), v: dir.clone().multiplyScalar(42), age: 0, rec: {}, dir: dir, done: false };
    bullet.visible = true; trail.visible = true;
    sfx.shot(); setTimeout(sfx.whoosh, 30);
    ui.flash(false); ui.shake(0.35);
    spr.recoil.kick(26);
    muzzleFlash.visible = true; flashLight.intensity = 40; flashLight.position.copy(muzzle);
    setTimeout(function () { muzzleFlash.visible = false; }, 70);
    casingP.launch(muzzle.clone().add(V(0, 0.02, 0)), V(0.9, 1.4, 0.3), V(8, 4, 2)); casing.visible = true;
    tsTarget = 0.12; timeScale = 0.12;
    setPhase('shot');
    shotResolved = false;
  }
  function endShot(kind, msg, point, penalty) {
    if (shotResolved) return;
    shotResolved = true;
    bul.done = true;
    if (point) { sparks.burst(point, 28, 4, kind === 'graze' ? 0xfff2b0 : 0xff8a5a); flashLight.position.copy(point); flashLight.intensity = 30; }
    bullet.visible = false; trail.visible = false;
    if (kind === 'graze') {
      sfx.graze(); ui.flash(false);
      hitPoint.copy(point);
      tsTarget = 0.35;
      setTimeout(function () { tsTarget = 1; }, 450);
      st = 0.0001; setPhase('arrest');
      return;
    }
    if (kind === 'fatal') { sfx.direct(); ui.flash(true); ui.shake(0.5); failTimer = 1.2; failMsg = msg; tsTarget = 0.3; setPhase('failing'); return; }
    // penalty shots: lose a bullet, danger goes up, try again
    (kind === 'direct' ? sfx.direct : sfx.miss)();
    ui.flash(true); ui.shake(0.2);
    ammo--; danger = Math.min(100, danger + penalty);
    ui.say(msg, 3200);
    tsTarget = 1;
    if (ammo <= 0) { failTimer = 1.0; failMsg = '弾切れ…。蘭を救う一発を撃てなかった。'; setPhase('failing'); }
    else setPhase('aim');
  }
  function stepBullet(dt) {
    const b = bul;
    b.age += dt;
    const dist = b.v.length() * dt, n = Math.max(1, Math.ceil(dist / 0.04)), h = dt / n;
    const caps = [];
    ran.capsules().forEach(function (c) { c.owner = 'ran'; caps.push(c); });
    sawaki.capsules().forEach(function (c) { c.owner = 'saw'; caps.push(c); });
    for (let k = 0; k < n && !b.done; k++) {
      b.prev.copy(b.p);
      b.v.y -= 9.8 * h * 0.3;
      b.p.addScaledVector(b.v, h);
      for (let i = 0; i < caps.length && !b.done; i++) {
        const c = caps[i], key = c.owner + c.id;
        const d = Math.sqrt(segSeg(b.prev, b.p, c.a, c.b).d2);
        const legRan = c.owner === 'ran' && c.tag === 'legs';
        const thr = legRan ? c.r * 1.25 + 0.012 : c.r + 0.014;
        const rec = b.rec[key] || (b.rec[key] = { md: 9, inside: false });
        if (d < thr) { rec.inside = true; rec.md = Math.min(rec.md, d); }
        if (legRan) {
          if (d < c.r * 0.5) { endShot('direct', '直撃だ…！ 蘭の足の「端」をかすめるんだ。', b.p, 22); return; }
          if (rec.inside && d >= thr) { endShot('graze', '', b.p, 0); return; }
        } else if (d < thr) {
          if (c.owner === 'ran') {
            if (c.tag === 'arms') endShot('direct', '腕に当たった。手を離させるには、足の端を。', b.p, 12);
            else endShot('fatal', '急所に当たってしまった…。', b.p, 0);
          } else endShot('direct', '犯人に当たった…ナイフが蘭の喉に迫る！', b.p, 30);
          return;
        }
      }
      if (b.p.y < 0.015) { endShot('miss', '外れた！ 落ち着いて、もう一度。', b.p, 10); return; }
      if (b.p.z < -14 || b.age > 3) { endShot('miss', '外れた！ 落ち着いて、もう一度。', b.p, 10); return; }
    }
    // a graze still in progress when the bullet reaches its end
    bullet.position.copy(b.p); bullet.lookAt(b.p.clone().add(b.v));
    trail.position.copy(b.p).addScaledVector(b.v.clone().normalize(), -0.4); trail.scale.z = 0.8; trail.lookAt(b.p);
  }

  /* ---------- main update ---------- */
  function update(realDt) {
    timeScale += (tsTarget - timeScale) * Math.min(1, realDt * 8);
    const dt = realDt * timeScale;
    tAll += dt;
    if (phase === 'title') { pt += dt; }
    else pt += dt;
    swayT += realDt;

    // props & sparks
    gunP.step(dt); knifeP.step(dt); casingP.step(dt); sparks.update(dt);
    flashLight.intensity *= Math.pow(0.002, realDt);
    Object.keys(spr).forEach(function (k) { spr[k].step(dt); });
    spr.recoil.t = 0;
    heli.rotor.rotation.y += realDt * 38; heli.trot.rotation.x += realDt * 50;
    heli.beacon.visible = Math.sin(tAll * 7) > 0;
    lights.forEach(function (l, i) { l.material.color.setHex(Math.sin(tAll * 3 - i * 0.4) > 0 ? 0xffe08a : 0xaa8a40); });

    /* ----- phase logic ----- */
    if (phase === 'intro' && pt > 2.2) {
      // Shiratori is shaken and lets the gun fall
      gun.scale.setScalar(1.15);
      shira.arms.forEach(function (a) { a.dangle.reset(); });
      gunState = 'prop'; gunP.launch(gun.position.clone(), V(0.1, 0.7, 0.1), V(3, 1, 4)); gun.scale.setScalar(1);
      spr.shiDrop.t = 0.05; sfx.beep();
      ui.say('白鳥警部の手から、拳銃が落ちた――', 2600);
      setPhase('pickup');
    }
    if (phase === 'pickup') {
      if (pt > 0.5 && gunP.grounded && !arrestPhaseFlags.gunPos) arrestPhaseFlags.gunPos = gun.position.clone();
      if (arrestPhaseFlags.gunPos && pt > 0.7) {
        const gp = arrestPhaseFlags.gunPos;
        const toGun = V(gp.x - CON0.x, 0, gp.z - CON0.z), L = toGun.length(); toGun.normalize();
        spr.conYaw.t = Math.atan2(toGun.x, toGun.z);
        if (!arrestPhaseFlags.grab) {
          spr.conX.t = gp.x - toGun.x * 0.25; spr.conZ.t = gp.z - toGun.z * 0.25;
          spr.conCrouch.t = clamp((pt - 0.7) / 0.5);
          // hand reaches for the gun
          conan.armWorld(0, gp.clone().add(V(0, 0.03, 0)));
          conan.armWorld(1, gp.clone().add(V(0.03, 0.04, 0)));
          conan.arms[0].poleDir.set(0.6, -0.8, -0.3); conan.arms[1].poleDir.set(-0.6, -0.8, -0.3);
          if (pt > 1.55) { arrestPhaseFlags.grab = true; gunState = 'conan'; gunP.on = false; sfx.click(); ui.say('コナンが拳銃を拾い上げた', 2200); arrestPhaseFlags.grabT = pt; }
        }
      }
      if (arrestPhaseFlags.grab) {
        const k = pt - arrestPhaseFlags.grabT;
        spr.conCrouch.t = 0;
        spr.conYaw.t = Math.atan2(-0.95, -3.2);
        spr.conX.t = 0.85; spr.conZ.t = 3.15;
        conanAimK = ss(0.3, 1.2, k);
        if (k > 1.4) { setPhase('aim'); aimActive = true; ui.say('ねらえ！ 蘭の足の「端」をかすめろ', 3500); sfx.alarm(); }
      }
    }
    if (phase === 'aim' || phase === 'shot' || phase === 'failing') { conanAimK = 1; }
    if (phase === 'aim') {
      aimElapsed += dt;
      danger += dt * (100 / 20);
      if (danger >= 100) { danger = 100; failTimer = 1.0; failMsg = '時間切れ。ナイフが蘭の喉に…。'; setPhase('failing'); sfx.buzz(); }
      if (danger > 70 && Math.floor(tAll * 3) !== Math.floor((tAll - dt) * 3)) sfx.beep();
      if (auto) {
        autoT += dt;
        const tp = legTarget(); const sx = tp.clone().project(ctx.camera);
        const k = ss(0.6, 2.4, autoT);
        aimNdc.x = lerp(0, sx.x, k); aimNdc.y = lerp(-0.3, sx.y, k);
        if (autoT > 3.0) fire();
      }
    }
    if (phase === 'failing') { failTimer -= realDt; if (failTimer < 0) { phase = 'over'; rotorSnd.stop(); sfx.lose(); ui.lose(failMsg); } }

    // aim point from reticle (with a little breathing sway)
    const swayAmt = phase === 'aim' ? 1 : 0;
    const sx = aimNdc.x + Math.sin(swayT * 1.7) * 0.006 * swayAmt + Math.sin(swayT * 3.1) * 0.003;
    const sy = aimNdc.y + Math.cos(swayT * 1.3) * 0.006 * swayAmt;
    ctx.camera.updateMatrixWorld(true);
    if (phase !== 'shot') ndcToWorld(sx, sy, aimPt);
    muzzlePos(muzzle);
    conan.shoulderMid(shoulderMid);
    aimDir.copy(aimPt).sub(shoulderMid).normalize();
    if (phase === 'aim' || phase === 'shot' || phase === 'arrest') {
      const horiz = V(aimDir.x, 0, aimDir.z).normalize();
      spr.conYaw.t = Math.atan2(horiz.x, horiz.z);
    }
    if (phase === 'shot' && bul) stepBullet(dt);

    /* ----- arrest choreography ----- */
    if (phase === 'arrest') {
      st += dt;
      const f = arrestPhaseFlags;
      if (!f.hit) {
        f.hit = true;
        spr.ranDrop.t = 0.7; spr.ranDrop.kick(-3); spr.ranLean.t = 0.5; spr.ranSit.t = 1; spr.ranHead.t = 0.4;
        ran.armLimp(0); ran.armLimp(1);
        spr.sawLean.t = -0.2; spr.sawLean.kick(-2);
        sawaki.armLimp(0); sawaki.armLimp(1);
        knifeP.launch(knife.position.clone(), V(-0.7, 0.9, 0.5), V(5, 8, 3)); drawKnife = false;
        ui.say('蘭の足をかすめた！ 犯人の手がゆるむ――', 3000);
        setTimeout(sfx.clank, 300);
      }
      if (st > 0.5 && !f.run) { f.run = true; }
      if (f.run && !f.arrive) {
        const k = clamp((st - 0.5) / 0.85);
        kogoro.g.position.set(lerp(-7, -0.85, k), 0, lerp(1.4, -0.25, k));
        kogoro.g.rotation.y = Math.PI / 2 - 0.15;
        kogPh += dt * 16; kogoro.run(kogPh, 1);
        kogStepT += dt; if (kogStepT > 0.2) { kogStepT = 0; sfx.step(); }
        if (k >= 1) { f.arrive = true; f.arriveT = st; kogoro.restAll(); kogoro.torso.rotation.set(0, 0, 0); kogoro.pelvis.position.y = kogoro.restY; sfx.thud(); ui.shake(0.3); ui.say('毛利小五郎が犯人に飛びかかる！', 2600); }
      }
      if (f.arrive) {
        const k = st - f.arriveT;
        // grab the knife arm, twist, throw
        sawaki.g.updateMatrixWorld(true);
        const wrist = sawaki.arms[0].hand.getWorldPosition(V()), wrist2 = sawaki.arms[1].hand.getWorldPosition(V());
        if (k < 1.2) {
          kogoro.armWorld(0, wrist.clone()); kogoro.armWorld(1, wrist.clone().add(V(0, -0.05, 0.05)));
          spr.kogLean.t = 0.45; kogoro.torso.rotation.x = spr.kogLean.x;
          kogoro.look(sawaki.arms[0].hand.getWorldPosition(V()));
          // Sawaki gets turned around by the arm lock, then dragged to the ground
          if (k > 0.15) spr.sawYaw.t = 1.5;
          sawaki.armWorld(0, kogoro.arms[0].hand.getWorldPosition(V()));
        }
        if (k > 1.0 && !f.fall) { f.fall = true; spr.sawPitch.t = 1.52; sfx.thud(); ui.shake(0.4); }
        if (k > 1.2) {
          // pinned: arms twisted behind his back, Kogoro kneels on him
          for (let i = 0; i < 2; i++) sawaki.armTorso(i, sawaki.arms[i].sg * 0.06 * sawaki.s, 0.03 * sawaki.s, -0.2 * sawaki.s);
          const pel = sawaki.pelvis.getWorldPosition(V());
          const kn = V(pel.x + 0.15, 0, pel.z + 0.38);
          kogoro.g.position.lerp(kn, 1 - Math.exp(-dt * 6));
          kogoro.g.rotation.y += (Math.PI - kogoro.g.rotation.y) * (1 - Math.exp(-dt * 6));
          spr.kogDrop.t = 0.42 * kogoro.s * 0.55; kogoro.pelvis.position.y = kogoro.restY - spr.kogDrop.x;
          spr.kogLean.t = 0.55; kogoro.torso.rotation.x = spr.kogLean.x;
          kogoro.leg(0, kogoro.hipW, kogoro.ankleH, 0.28); kogoro.leg(1, -kogoro.hipW, kogoro.s * 0.1, -0.28);
          kogoro.leg(1, -kogoro.hipW, kogoro.s * 0.08, -0.3);
          const w1 = sawaki.arms[0].hand.getWorldPosition(V()), w2 = sawaki.arms[1].hand.getWorldPosition(V());
          kogoro.armWorld(0, w1); kogoro.armWorld(1, w2);
          kogoro.arms[0].poleDir.set(0.5, -0.8, -0.4); kogoro.arms[1].poleDir.set(-0.5, -0.8, -0.4);
        }
        if (k > 1.8 && !f.shiRun) { f.shiRun = true; f.shiT = st; shira.armRest(0); shira.armRest(1); shira.look(V(1, 0.3, 0)); ui.say('白鳥警部も駆けつける', 2200); }
        if (f.shiRun) {
          const q = clamp((st - f.shiT) / 1.3);
          shira.g.position.set(lerp(SHI0.x, 1.75, q), 0, lerp(SHI0.z, 0.55, q));
          shira.g.rotation.y = Math.PI + 0.1;
          if (q < 1) { kogPh = 0; shira.run(st * 16, 1); kogStepT += dt; if (kogStepT > 0.2) { kogStepT = 0; sfx.step(); } }
          else {
            shira.restAll(); spr.shiDrop.t = 0.3; shira.pelvis.position.y = shira.restY - spr.shiDrop.x; shira.torso.rotation.x = 0.4;
            const w1 = sawaki.arms[0].hand.getWorldPosition(V());
            shira.armWorld(0, w1); shira.armWorld(1, w1.clone().add(V(0, 0, 0.05)));
            if (!f.cuff && st - f.shiT > 1.9) { f.cuff = true; sfx.cuff(); ui.say('確保！', 2000); }
          }
        }
        if (f.cuff && !f.won && st - f.shiT > 3.6) { f.won = true; sfx.win(); rotorSnd.stop(); ui.win(winInfo()); phase = 'clear'; }
      }
      // Ran slumps, letting go
      ran.g.position.x = -0.25 * spr.ranSit.x;
    }

    /* ----- body poses ----- */
    ran.pelvis.position.y = ran.restY - spr.ranDrop.x;
    ran.torso.rotation.x = spr.ranLean.x;
    if (st > 0) {
      ran.head.rotation.x = spr.ranHead.x;
      for (let i = 0; i < 2; i++) ran.leg(i, ran.legs[i].sg * ran.hipW, ran.ankleH, spr.ranSit.x * 0.34 * ran.s);
      ran.mouth.scale.y = 1;
    }
    sawaki.g.position.z = SAW0.z - spr.sawZ.x;
    sawaki.g.rotation.y = spr.sawYaw.x;
    sawaki.g.rotation.x = spr.sawPitch.x;
    if (st > 0) { spr.sawZ.t = 0.12; sawaki.head.rotation.x = -0.3; }

    poseHostage(dt);
    poseConan(dt); poseShira(dt);
    ran.solve(dt); sawaki.solve(dt); conan.solve(dt); shira.solve(dt); kogoro.solve(dt);
    if (phase === 'aim' || phase === 'shot') conan.look(aimPt, 0.9);
    else if (phase === 'pickup' && !arrestPhaseFlags.grab && arrestPhaseFlags.gunPos) conan.look(arrestPhaseFlags.gunPos, 1);

    if (phase === 'title' || phase === 'intro') { ran.head.rotation.z = 0.04; }

    // recoil sprite for the gun while firing
    if (casing.visible && casingP.grounded && casingP.v.lengthSq() < 0.01) { /* stays on the roof */ }

    camera(realDt);
    hudUpdate();
  }

  function winInfo() {
    const rank = (usedShots === 1 && aimElapsed < 7) ? 'S' : (usedShots <= 2 && aimElapsed < 12) ? 'A' : 'B';
    return { rank: rank, msg: '発射 ' + usedShots + '発 ・ ねらい ' + aimElapsed.toFixed(1) + '秒 ・ 傷つけてでも守る一発。' };
  }

  /* ---------- camera ---------- */
  function camera(dt) {
    let pos, look, fov, k = 3;
    if (phase === 'title') {
      const a = tAll * 0.3;
      pos = V(Math.sin(a) * 5.0 + 1.0, 1.6, 6.6 + Math.cos(a) * 1.0); look = V(0, 1.0, 0); fov = 40;
    } else if (phase === 'intro') {
      const q = ss(0, 2.2, pt);
      pos = V(lerp(4.2, 2.6, q), lerp(1.8, 1.55, q), lerp(7.0, 5.6, q)); look = V(0.2, 1.0, 1.0); fov = 40;
    } else if (phase === 'pickup') {
      const g = arrestPhaseFlags.gunPos || V(1.2, 0.2, 3.8);
      pos = V(g.x + 2.4, 0.9, 5.6); look = V(g.x + 0.2, 0.35, g.z - 0.2); fov = 34; k = 2.5;
    } else if (phase === 'aim' || phase === 'failing') {
      pos = V(2.0, 1.42, 4.9); look = V(-0.05, 0.85, 0); fov = 22; k = 2.2;
    } else if (phase === 'shot' && bul && !bul.done) {
      const d = bul.dir;
      pos = bul.p.clone().addScaledVector(d, -0.85).add(V(0.1, 0.1, 0)); look = bul.p.clone().addScaledVector(d, 2.5); fov = 38; k = 14;
    } else if (phase === 'arrest' || phase === 'clear') {
      const f = arrestPhaseFlags;
      if (!f.arrive) { pos = V(-3.2, 1.3, 3.2); look = V(0, 0.8, 0.0); fov = 42; k = 2.5; }
      else if (st - f.arriveT < 1.3) { pos = V(1.2, 1.5, 4.0); look = V(-0.2, 0.9, -0.2); fov = 40; k = 3; }
      else { pos = V(3.6, 1.5, 3.1); look = V(0.8, 0.35, 0.0); fov = 38; k = 2; }
    } else { pos = camPos; look = camLook; fov = camFov; }
    if (!camInit) { camPos.copy(pos); camLook.copy(look); camFov = fov; camInit = true; }
    const a = 1 - Math.exp(-dt * k);
    camPos.lerp(pos, a); camLook.lerp(look, a); camFov += (fov - camFov) * a;
    ctx.camera.position.copy(camPos);
    if (ui.shakeAmt) ctx.camera.position.add(V((Math.random() - 0.5) * ui.shakeAmt, (Math.random() - 0.5) * ui.shakeAmt, 0));
    ctx.camera.lookAt(camLook);
    ctx.fov(camFov);
  }

  function hudUpdate() {
    if (phase === 'aim' || phase === 'shot' || phase === 'failing' || phase === 'arrest' || phase === 'pickup' || phase === 'intro') {
      let a = '<small>AMMO</small>';
      for (let i = 0; i < 3; i++) a += i < ammo ? '●' : '<span class="gone">●</span>';
      ui.hud({ mission: '人質を救え', right: a, label: 'ナイフの危険度', pct: danger, hot: danger > 70 });
    }
    // hints: the outer edge of each of Ran's legs
    if (phase === 'aim') {
      const out = [];
      ran.g.updateMatrixWorld(true);
      ran.capsules().filter(function (c) { return c.tag === 'legs' && c.id[0] === 'L'; }).forEach(function (c) {
        const m = c.a.clone().lerp(c.b, 0.55);
        const sg = m.x >= ran.g.position.x ? 1 : -1;
        const p = m.add(V(sg * c.r * 0.95, 0, 0)).project(ctx.camera);
        out.push({ x: p.x, y: p.y });
      });
      ui.markers(out);
    } else ui.markers([]);
  }

  /* ---------- scene API ---------- */
  return {
    id: 'heliport',
    label: '14番目の標的 ・ ヘリポートの一発',
    kicker: 'MISSION 01',
    title: 'ヘリポートの一発',
    desc: '犯人は蘭の喉元にナイフを突きつけている。<br>狙うのは蘭の足の「端」だけ。<br>直撃は大怪我、外せば犯人に気づかれる。<br>弾は3発。',
    hint: 'ドラッグ／マウスでねらい、離す／クリックで発砲。蘭の足の端（光る点）を、かすめるように。',
    env: { bg: 0x070b1c, fog: [45, 150] },
    root: root,
    reticle() { return (phase === 'aim' || phase === 'shot') ? { x: aimNdc.x, y: aimNdc.y, off: aimTouch } : null; },
    reset() { resetWorld(); phase = 'title'; auto = false; camInit = false; },
    start(isAuto) {
      resetWorld(); auto = !!isAuto; phase = 'intro'; pt = 0; camInit = false;
      rotorSnd.start(); rotorSnd.set(0.8, 0.22);
      ui.say('夜のヘリポート。犯人は蘭を人質に――', 2600);
    },
    stop() { rotorSnd.stop(); },
    pointer(kind, nx, ny, touch) {
      if (phase !== 'aim') return;
      aimTouch = !!touch;
      if (kind === 'move' || kind === 'down') {
        aimNdc.x = nx; aimNdc.y = touch ? ny + 0.12 : ny;
      }
      if (auto) return;
      if (kind === 'down' && !touch) fire();
      if (kind === 'up' && touch) fire();
    },
    update: update
  };
}
