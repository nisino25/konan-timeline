import * as THREE from 'three';
import { toon, person, makeHeli, Sparks, clamp, lerp, ss } from './rig.js';
import { sfx, rotorSnd } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createSchool(ctx) {
  const root = new THREE.Group();
  const ui = ctx.ui;
  const C = V(4, 0, -22), R = 5.5;           // landing circle
  const START = V(-24, 36, 50);

  /* ---------- light ---------- */
  root.add(new THREE.HemisphereLight(0xcfe6ff, 0x6a8a4a, 0.95));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0006;
  root.add(sun); root.add(sun.target);

  /* ---------- ground ---------- */
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshToonMaterial({ color: 0x5f9e4a })); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; root.add(grass);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(96, 70), new THREE.MeshToonMaterial({ color: 0xdcc796 })); sand.rotation.x = -Math.PI / 2; sand.position.set(4, 0.02, -2); sand.receiveShadow = true; root.add(sand);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  [[0, -26, 90, 0.25], [0, 28, 90, 0.25], [-40, 0, 0.25, 54], [48, 0, 0.25, 54], [4, 5, 0.25, 40]].forEach(function (l) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l[2], l[3]), white); m.rotation.x = -Math.PI / 2; m.position.set(l[0] + 4 * 0, 0.04, l[1] - 2); root.add(m);
  });
  const oval = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), white); oval.rotation.x = -Math.PI / 2; oval.scale.set(34, 20, 1); oval.position.set(4, 0.05, 6); root.add(oval);
  // landing circle + painted H + beam
  const ring = new THREE.Mesh(new THREE.RingGeometry(R - 0.5, R, 64), new THREE.MeshBasicMaterial({ color: 0xffc84a })); ring.rotation.x = -Math.PI / 2; ring.position.set(C.x, 0.06, C.z); root.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R - 0.5, 48), new THREE.MeshBasicMaterial({ color: 0xd24a3a, transparent: true, opacity: 0.35 })); disc.rotation.x = -Math.PI / 2; disc.position.set(C.x, 0.05, C.z); root.add(disc);
  [[-1.4, 0.7, 4.4], [1.4, 0.7, 4.4], [0, 3.2, 0.7]].forEach(function (p) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p[1], p[2]), white); m.rotation.x = -Math.PI / 2; m.position.set(C.x + p[0], 0.07, C.z); root.add(m);
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.9, R * 0.9, 70, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.set(C.x, 35, C.z); root.add(beam);

  /* ---------- school building ---------- */
  const BLD = { x0: -34, x1: 6, z0: -44, z1: -32, h: 12 };
  const bld = toon(new THREE.BoxGeometry(BLD.x1 - BLD.x0, BLD.h, BLD.z1 - BLD.z0), 0xece4d0, { outline: false });
  bld.position.set((BLD.x0 + BLD.x1) / 2, BLD.h / 2, (BLD.z0 + BLD.z1) / 2); root.add(bld);
  const slab = toon(new THREE.BoxGeometry(BLD.x1 - BLD.x0 + 1, 0.5, BLD.z1 - BLD.z0 + 1), 0x9a9486, { outline: false }); slab.position.set(bld.position.x, BLD.h + 0.25, bld.position.z); root.add(slab);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(BLD.x1 - BLD.x0 + 0.1, 0.6, 0.1), new THREE.MeshBasicMaterial({ color: 0x3a6ab0 })); stripe.position.set(bld.position.x, 8.3, BLD.z1 + 0.06); root.add(stripe);
  (function () {
    const cnt = 3 * 16, inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 1.6, 0.1), new THREE.MeshBasicMaterial({ color: 0x4a6a96 }), cnt);
    const m = new THREE.Matrix4(); let n = 0;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 16; c++) { m.makeTranslation(BLD.x0 + 1.8 + c * 2.4, 2.2 + r * 3.4, BLD.z1 + 0.06); inst.setMatrixAt(n++, m); }
    root.add(inst);
  })();
  const TW = { x0: 6.5, x1: 9.7, z0: -39.5, z1: -36.3, h: 19 };
  const tower = toon(new THREE.BoxGeometry(3.2, TW.h, 3.2), 0xe0d8c4, { outline: false }); tower.position.set(8.1, TW.h / 2, -37.9); root.add(tower);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff })); clock.position.set(8.1, 15.5, -36.28); root.add(clock);
  const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.8, 0.02), new THREE.MeshBasicMaterial({ color: 0x111111 })); hand1.position.set(8.1, 15.7, -36.25); root.add(hand1);
  const flag = toon(new THREE.CylinderGeometry(0.08, 0.1, 9, 8), 0xcccccc, { outline: false }); flag.position.set(-22, 4.5, -8); root.add(flag);
  const flagCloth = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); flagCloth.position.set(-20.9, 8.2, -8); root.add(flagCloth);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), new THREE.MeshBasicMaterial({ color: 0xd22 })); dot.position.set(0, 0, 0.01); flagCloth.add(dot);
  // soccer goals
  [[-30, 0], [38, 0]].forEach(function (p) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xf4f4f4 });
    [[-3, 0], [3, 0]].forEach(function (q) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 6), mat); post.position.set(p[0], 1.2, p[1] + q[0]); root.add(post); });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 6.2, 6), mat); bar.rotation.x = Math.PI / 2; bar.position.set(p[0], 2.4, p[1]); root.add(bar);
  });
  // trees
  const trunkM = new THREE.MeshToonMaterial({ color: 0x6a4a2a }), leafM = new THREE.MeshToonMaterial({ color: 0x3f8a3a });
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, r = 46 + Math.random() * 55;
    let x = 4 + Math.cos(a) * r * 1.2, z = -2 + Math.sin(a) * r * 0.9;
    if (z < -30 && x > -36 && x < 12) continue;
    const t = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 3.2, 6), trunkM); tr.position.y = 1.6; tr.castShadow = true; t.add(tr);
    const sz = 2.2 + Math.random() * 1.6, lf = new THREE.Mesh(new THREE.IcosahedronGeometry(sz, 0), leafM); lf.position.y = 3.2 + sz * 0.7; lf.castShadow = true; t.add(lf);
    t.position.set(x, 0, z); root.add(t);
  }
  // clouds
  const cloudM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: false });
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 4; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(6 + Math.random() * 5, 10, 8), cloudM); b.position.set(j * 8 - 12, Math.random() * 3, Math.random() * 4); b.scale.y = 0.55; c.add(b); }
    c.position.set((Math.random() - 0.5) * 420, 70 + Math.random() * 40, -60 - Math.random() * 200); root.add(c);
  }
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff6d0, fog: false })); sunDisc.position.set(120, 150, -330); root.add(sunDisc);

  /* ---------- kids cheering around the circle ---------- */
  const kids = [];
  const kidCols = [[0xf4f4f8, 0x2c3f7a], [0xf4d03a, 0x3a3a48], [0xe86a6a, 0x2c3f7a], [0xf4f4f8, 0x5a5a6a], [0x6ac28a, 0x3a3a48], [0xf4f4f8, 0x2c3f7a]];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.4, rr = 12 + (i % 2) * 3;
    const k = person({ h: 1.25 + (i % 3) * 0.06, skin: 0xffdcc0, hair: [0x1d1a1a, 0x5a3a2c, 0x2a2220][i % 3], top: kidCols[i][0], bottom: kidCols[i][1], shoe: 0xe8e8ec, armLow: i % 2 ? 0xffdcc0 : kidCols[i][0] });
    k.g.position.set(C.x + Math.cos(a) * rr, 0, C.z + Math.sin(a) * rr);
    k.g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    root.add(k.g); kids.push(k);
  }

  /* ---------- helicopter with Conan at the controls ---------- */
  const heli = makeHeli({ color: 0xd9433a, trim: 0xffffff });
  root.add(heli.g);
  const seat = toon(new THREE.BoxGeometry(0.7, 0.14, 0.6), 0x2a2d36, { t: 0.05 }); seat.position.set(0, 0.8, 0.1); heli.g.add(seat);
  const seatBack = toon(new THREE.BoxGeometry(0.7, 0.7, 0.12), 0x2a2d36, { t: 0.05 }); seatBack.position.set(0, 1.15, -0.2); heli.g.add(seatBack);
  const stick = toon(new THREE.CylinderGeometry(0.025, 0.03, 0.4, 8), 0x15151a, { t: 0.1 }); stick.position.set(0, 1.0, 0.62); heli.g.add(stick);
  const conan = person({ h: 1.0, hs: 1.38, skin: 0xffdcc0, hair: 0x1d1a1a, eye: 0x2a4a9a, jacket: 0x2b4aa0, bottom: 0x3b4f8f, shin: 0xffdcc0, shoe: 0xc8321e, glasses: true, bow: true, cowlick: true, armLow: 0x2b4aa0 });
  conan.g.position.set(0, 0.86, 0.12);
  heli.g.add(conan.g);
  conan.pelvis.position.y = 0.2; conan.torso.rotation.x = 0.05;
  conan.legs.forEach(function (l) { l.target.set(l.sg * 0.07, 0.08, 0.3); });
  conan.arms.forEach(function (a, i) { conan.armTorso(i, a.sg * 0.035, 0.1, 0.24); a.poleDir.set(a.sg * 0.7, -0.9, -0.2); });
  const heliShadow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.0, depthWrite: false })); heliShadow.rotation.x = -Math.PI / 2; root.add(heliShadow);

  const dust = new Sparks(220); dust.pts.material.size = 0.5; dust.pts.material.blending = THREE.NormalBlending; dust.pts.material.opacity = 0.7; root.add(dust.pts);
  const smoke = new Sparks(200); smoke.pts.material.size = 0.7; root.add(smoke.pts);

  /* ---------- flight state ---------- */
  const pos = START.clone(), vel = V(0, 0, 0);
  let phase = 'title', t = 0, tAll = 0, endT = 0, outcome = null, camPos = V(), camLook = V(), camFov = 50, camInit = false, spin = 0;
  let tilt = { x: 0, z: 0 }, dustT = 0;
  const LIM = { vV: 2.8, vH: 3.6 };

  function reset() {
    pos.copy(START); vel.set(0, 0, 0); t = 0; endT = 0; outcome = null; phase = 'title'; camInit = false;
    heli.blur.material.opacity = 0.12;
    ui.arrow(null);
  }
  function crash(msg) {
    if (phase !== 'fly') return;
    phase = 'crash'; endT = 0; outcome = msg;
    sfx.crash(); ui.shake(0.9); ui.flash(true);
    smoke.burst(pos.clone().add(V(0, 1, 0)), 60, 5, 0x555555, -1);
    smoke.burst(pos.clone().add(V(0, 1, 0)), 40, 7, 0xff8a3a, 3);
    rotorSnd.stop();
  }
  function land(info) {
    if (phase !== 'fly') return;
    phase = 'landed'; endT = 0; outcome = info;
    sfx.touch(); ui.shake(0.25);
    dust.burst(V(pos.x, 0.2, pos.z), 50, 6, 0xdcc796, -0.5);
  }

  function update(dt) {
    tAll += dt;
    spin += dt * (phase === 'landed' ? 22 : phase === 'crash' ? 8 : 38);
    heli.rotor.rotation.y = spin; heli.trot.rotation.x = spin * 1.4;
    heli.blur.material.opacity = phase === 'crash' ? 0.04 : 0.12;
    heli.beacon.visible = Math.sin(tAll * 7) > 0;
    beam.material.opacity = 0.09 + Math.sin(tAll * 3) * 0.03;
    ring.scale.setScalar(1 + Math.sin(tAll * 3) * 0.015);
    dust.update(dt); smoke.update(dt);
    flagCloth.rotation.y = Math.sin(tAll * 2) * 0.3;
    hand1.rotation.z = -tAll * 0.02;

    if (phase === 'title') {
      pos.copy(START); pos.y += Math.sin(tAll * 1.2) * 0.4;
    } else if (phase === 'fly') {
      t += dt;
      const inp = ctx.input;
      const ax = inp.x * 15, az = inp.z * 15;
      const wx = Math.sin(tAll * 0.5) * 1.6 + Math.sin(tAll * 1.7) * 0.6, wz = Math.cos(tAll * 0.37) * 1.4;
      vel.x += (ax + wx - vel.x * 1.15) * dt; vel.z += (az + wz - vel.z * 1.15) * dt;
      const vyT = inp.up ? 5.2 : inp.down ? -5.5 : -0.15;
      vel.y += (vyT - vel.y) * Math.min(1, dt * 2.4);
      pos.addScaledVector(vel, dt);
      pos.x = clamp(pos.x, -130, 130); pos.z = clamp(pos.z, -80, 120);
      if (pos.y > 62) { pos.y = 62; if (vel.y > 0) vel.y = 0; }
      // collisions
      if (pos.y < BLD.h + 0.6 && pos.x > BLD.x0 - 1.5 && pos.x < BLD.x1 + 1.5 && pos.z > BLD.z0 - 3 && pos.z < BLD.z1 + 3.2 && pos.y > 0.01) crash('校舎に衝突…！');
      if (pos.y < TW.h && pos.x > TW.x0 - 2.5 && pos.x < TW.x1 + 2.5 && pos.z > TW.z0 - 4 && pos.z < TW.z1 + 3.5) crash('時計塔にぶつかった…！');
      if (phase === 'fly' && pos.y < 0.02 + 0.0) {
        pos.y = 0;
        const dist = Math.hypot(pos.x - C.x, pos.z - C.z), vV = -vel.y, vH = Math.hypot(vel.x, vel.z);
        if (vV > 3.6 || vH > 5.2) crash('ハードランディング…！');
        else if (dist > R) crash('校庭の円の外に降りてしまった…');
        else if (vV > LIM.vV || vH > LIM.vH) crash('勢いがつきすぎた…！');
        else land({ dist: dist, vV: vV, vH: vH });
      }
      // warnings & sounds
      const low = pos.y < 12;
      if (low && -vel.y > LIM.vV && Math.floor(tAll * 5) !== Math.floor((tAll - dt) * 5)) sfx.alarm();
      rotorSnd.set(0.5 + clamp(Math.hypot(vel.x, vel.z) / 14) * 0.3 + clamp(vel.y / 5) * 0.2, 0.28);
      // downwash dust
      if (pos.y < 9) {
        dustT -= dt;
        if (dustT < 0) { dustT = 0.03; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28; dust.items.push({ p: V(pos.x + Math.cos(a) * 0.6, 0.15, pos.z + Math.sin(a) * 0.6), v: V(Math.cos(a) * (4 + Math.random() * 3), 0.6 + Math.random(), Math.sin(a) * (4 + Math.random() * 3)), life: 0.9, max: 0.9, c: new THREE.Color(0xdcc796), g: 0 }); } }
      }
    } else if (phase === 'landed') {
      endT += dt; vel.set(0, 0, 0); pos.y = 0;
      rotorSnd.set(Math.max(0.2, 0.7 - endT * 0.3), 0.2);
      if (endT > 1.6 && outcome) { const o = outcome; outcome = null; rotorSnd.stop(); sfx.win(); const rank = (o.vV < 1.3 && o.dist < 2 && t < 50) ? 'S' : (o.vV < 2.0 && o.dist < 3.5) ? 'A' : 'B'; ui.win({ rank: rank, msg: '時間 ' + t.toFixed(1) + '秒 ・ 接地 ' + o.vV.toFixed(1) + ' m/s ・ 円の中心から ' + o.dist.toFixed(1) + ' m' }); phase = 'clear'; }
    } else if (phase === 'crash') {
      endT += dt; vel.multiplyScalar(0.9);
      if (endT > 1.4) { phase = 'over'; sfx.lose(); ui.lose(outcome || 'クラッシュ…'); }
    }

    // pose helicopter
    heli.g.position.copy(pos);
    heli.g.rotation.order = 'YXZ';
    const tx = clamp(-vel.z * 0.035, -0.5, 0.5), tz = clamp(-vel.x * 0.035, -0.5, 0.5);
    tilt.x += (tx - tilt.x) * Math.min(1, dt * 4); tilt.z += (tz - tilt.z) * Math.min(1, dt * 4);
    heli.g.rotation.set(tilt.x + (phase === 'crash' ? 0.5 : 0), Math.PI, tilt.z + (phase === 'crash' ? 0.4 : 0));
    heliShadow.position.set(pos.x, 0.08, pos.z);
    sun.position.set(pos.x + 20, 40, pos.z + 14); sun.target.position.set(pos.x, 0, pos.z); sun.target.updateMatrixWorld();
    conan.head.rotation.set(0.08 + clamp(vel.y * -0.02, -0.15, 0.15), clamp(vel.x * 0.02, -0.4, 0.4), 0);
    conan.solve(dt);
    kids.forEach(function (k, i) {
      const wave = Math.sin(tAll * 5 + i) * 0.1;
      k.g.updateMatrixWorld(true);
      const head = k.head.getWorldPosition(V());
      k.armWorld(0, head.clone().add(V(0.22, 0.28 + wave, 0)));
      k.armWorld(1, head.clone().add(V(-0.22, 0.28 - wave, 0)));
      k.arms[0].poleDir.set(0.8, -0.2, -0.3); k.arms[1].poleDir.set(-0.8, -0.2, -0.3);
      k.pelvis.position.y = k.restY + Math.abs(Math.sin(tAll * 5 + i)) * 0.05;
      k.solve(dt);
    });

    // camera
    let cp, cl, f;
    if (phase === 'title') { const a = tAll * 0.25; cp = pos.clone().add(V(Math.sin(a) * 11, 3.5, Math.cos(a) * 11)); cl = pos.clone().add(V(0, 1.2, 0)); f = 42; }
    else { cp = V(pos.x - vel.x * 0.12, Math.max(pos.y + 3.2 - Math.min(pos.y, 3) * 0.3, 1.9), pos.z + 11 + clamp(-vel.z, -6, 10) * 0.25); cl = V(pos.x + vel.x * 0.1, pos.y + 0.6, pos.z - 8); f = 52; }
    if (!camInit) { camPos.copy(cp); camLook.copy(cl); camFov = f; camInit = true; }
    const k = 1 - Math.exp(-dt * (phase === 'title' ? 2 : 4));
    camPos.lerp(cp, k); camLook.lerp(cl, k); camFov += (f - camFov) * k;
    ctx.camera.position.copy(camPos);
    if (ui.shakeAmt) ctx.camera.position.add(V((Math.random() - 0.5) * ui.shakeAmt, (Math.random() - 0.5) * ui.shakeAmt, 0));
    ctx.camera.lookAt(camLook); ctx.fov(camFov);

    // HUD
    if (phase !== 'title') {
      const vV = Math.max(0, -vel.y), pct = pos.y < 25 ? vV / LIM.vV * 100 : 0;
      ui.hud({ mission: '校庭に着陸せよ', right: '<small>ALT</small>' + Math.max(0, pos.y).toFixed(0) + 'm<small>SPD</small>' + Math.hypot(vel.x, vel.z).toFixed(0) + 'm/s', label: '降下速度（赤はNG）', pct: Math.min(100, pct), hot: pct > 100 });
      const dx = C.x - pos.x, dz = C.z - pos.z;
      ui.arrow({ angle: Math.atan2(dx, -dz), dist: Math.hypot(dx, dz) });
    }
  }

  return {
    id: 'school',
    label: 'ヘリ操縦 ・ 校庭に着陸',
    kicker: 'MISSION 02',
    title: '校庭に着陸せよ',
    desc: 'ヘリの操縦桿を握るのはコナン。<br>校庭の円の中に、そっと降ろせ。<br>強い風と、校舎・時計塔に注意。',
    hint: '画面ドラッグ／矢印キーで移動、▲▼ボタン（W/S）で上昇・下降。接地は 2.8m/s 以下で。',
    env: { bg: 0x8cc4f0, fog: [90, 330] },
    root: root, controls: 'fly', noAuto: true,
    reticle() { return null; },
    reset: reset,
    start() { reset(); phase = 'fly'; t = 0; rotorSnd.start(); rotorSnd.set(0.6, 0.28); ui.say('校庭の光の円をめざせ！', 3000); },
    stop() { rotorSnd.stop(); },
    pointer() {},
    debug() { return { pos: pos.clone(), vel: vel.clone(), C: C.clone() }; },
    update: update
  };
}
