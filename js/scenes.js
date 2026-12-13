// Four machines that sort, as short looping stories. Each entry is one phase table and build(root, stage) => apply(pose, time, loop);
// the facts and their sources are in examples.js. A row of the table holds the pose reached at its end, a row with text opens a
// caption step. Every scene is a small diorama: things arrive mixed, something senses them, they leave in separate streams.
// `u` in a pose is the story's own clock in seconds: a row that moves it slowly is slow motion. Where a thing is follows from the
// pose alone, nothing is remembered between frames, so any caption step can be jumped to.
(function () {
  const RA = window.RA;
  const PI = Math.PI;
  const { clamp, lerp } = THREE.MathUtils;
  const mod = (i, n) => ((i % n) + n) % n;
  // 1 while x is between a and b, 0 outside, with soft edges e wide.
  const within = (x, a, b, e = 0.1) => clamp((x - a) / e, 0, 1) * clamp((b - x) / e, 0, 1);

  const mats = {};
  const mat = (color, o) => {
    const key = color + (o ? JSON.stringify(o) : '');
    return mats[key] || (mats[key] = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.38, envMapIntensity: 0.5 }, o)));
  };

  // Collects shapes and merges them per material, so a rigid part costs one draw call per colour.
  function kit(parent) {
    const sets = new Map();
    const k = {
      geo(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
        g = (g.index ? g.toNonIndexed() : g).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
        if (!sets.has(m)) sets.set(m, []);
        sets.get(m).push(g);
        return k;
      },
      box: (w, h, d, m, x, y, z, rx, ry, rz) => k.geo(new THREE.RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.14), m, x, y, z, rx, ry, rz),
      bar: (w, h, d, m, x, y, z, rx, ry, rz) => k.geo(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz), // sharp and cheap, for slats and stickers
      cyl: (r, h, m, x, y, z, axis, r2 = r) => k.geo(new THREE.CylinderGeometry(r, r2, h, 20), m, x, y, z, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? -PI / 2 : 0),
      done() {
        sets.forEach((list, m) => {
          list.forEach((g) => g.deleteAttribute('uv'));
          const mesh = new THREE.Mesh(list.length > 1 ? THREE.BufferGeometryUtils.mergeGeometries(list) : list[0], m);
          mesh.castShadow = mesh.receiveShadow = !m.transparent; // see-through parts must not throw a solid shadow
          parent.add(mesh);
        });
        return parent;
      },
    };
    return k;
  }

  // The diorama's base: the floor of the story, with a thin edge.
  const slab = (root, w, d, color) => kit(root).box(w, 1.2, d, mat(color, { roughness: 0.85 }), 0, -0.6, 0).done();

  // One thing that moves: its shapes go through a kit of their own into a group.
  const part = (parent, make) => {
    const g = new THREE.Group();
    make(kit(g)).done();
    parent.add(g);
    return g;
  };

  // Light you can see: what a sensor looks at, a puff of air, a mark the machine keeps on a thing. Dark until the story sets its opacity.
  const light = (parent, geo, color, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const disc = (r) => new THREE.CircleGeometry(r, 24).rotateX(-PI / 2);                                       // lies flat under a thing
  const cone = (r, h) => new THREE.ConeGeometry(r, h, 14, 1, true).translate(0, -h / 2, 0).rotateZ(PI / 2);   // tip at the origin, opens along +X
  const tent = (top, foot, h, deep) => new THREE.CylinderGeometry(top, foot, h, 4, 1, true).rotateY(PI / 4).scale(1, 1, deep);   // a sensor's light, falling from above

  // An open box to fall into, standing on the floor: inner size w × d, walls h high.
  const bin = (k, m, x, z, w, d, h, t = 0.8) => k.box(w + 2 * t, t, d + 2 * t, m, x, t / 2, z)
    .box(w + 2 * t, h, t, m, x, h / 2, z - d / 2 - t / 2).box(w + 2 * t, h, t, m, x, h / 2, z + d / 2 + t / 2)
    .box(t, h, d, m, x - w / 2 - t / 2, h / 2, z).box(t, h, d, m, x + w / 2 + t / 2, h / 2, z);

  // A conveyor along X from x0 to x1 with its top at height y: belt, end rollers, side rails, legs.
  const conveyor = (k, x0, x1, y, z, w, rail = '#00adc4') => {
    const len = x1 - x0, mid = (x0 + x1) / 2, steel = mat('#9aa4ab');
    k.bar(len, 1, w, mat('#30363d', { roughness: 0.9 }), mid, y - 0.5, z);
    [x0, x1].forEach((x) => k.cyl(1.5, w, steel, x, y - 1.5, z, 'z'));
    [-1, 1].forEach((s) => {
      k.bar(len + 3, 1.4, 0.7, mat(rail), mid, y - 1, z + s * (w / 2 + 0.35));
      [x0 + 3, mid, x1 - 3].forEach((x) => k.bar(1, y - 1.6, 1, steel, x, (y - 1.6) / 2, z + s * (w / 2 + 0.35)));
    });
    return k;
  };

  // Where you are after going s along the straight legs between points [x, y, z]; you stay at the last one.
  function walk(obj, pts, s) {
    let i = 1;
    for (; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      if (s <= len) break;
      s -= len;
    }
    const a = pts[i - 1], b = pts[i], f = clamp(s / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0, 1);
    obj.position.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f));
  }

  // Thrown from a to b ([x, y, z]) in T seconds under gravity g: where it is at time t. It lands exactly on b.
  const toss = (obj, a, b, T, t, g) => {
    t = clamp(t, 0, T);
    obj.position.set(lerp(a[0], b[0], t / T), a[1] + ((b[1] - a[1]) / T + (g * T) / 2) * t - (g * t * t) / 2, lerp(a[2], b[2], t / T));
  };

  /* ---------- 3. Recycling plant: an infrared sensor over the belt tells one plastic from the rest, an air jet throws it further ---------- */
  function plastic(root) {
    slab(root, 116, 46, '#d9dee2');
    const Y = 12, SENSOR = -12, END = 12, V = 10, D = 9.5, X0 = -26, G = 40;      // belt height, the sensor, the belt's end; speed, gap, where the first thing starts
    const k = kit(root), steel = mat('#9aa4ab'), dark = mat('#24282d'), magenta = mat('#c92e85');
    conveyor(k, -46, END, Y, 0, 14);
    k.box(13, 24, 20, mat('#fed920'), -47.5, 12, 0);                              // the belt comes out of here
    k.bar(1.2, 31, 1.2, steel, SENSOR, 15.5, -9.6).bar(1.2, 1.2, 10.8, steel, SENSOR, 31, -4.8)                // the sensor hangs over the belt from a post behind it
      .box(9, 5.5, 13, dark, SENSOR, 27.8, 0).bar(9.3, 1, 13.3, magenta, SENSOR, 26.4, 0);
    k.box(2.4, 2.4, 15, dark, END + 1.4, Y - 5.4, 0).bar(1, Y - 6.6, 1, steel, END + 1.4, (Y - 6.6) / 2, -6).bar(1, Y - 6.6, 1, steel, END + 1.4, (Y - 6.6) / 2, 6);      // the air nozzles
    bin(k, magenta, 22, 0, 11.5, 15, 6);                                          // the rest falls here
    bin(k, mat('#00adc4'), 40, 0, 17, 15, 6);                                     // the wanted plastic is thrown this far
    k.done();
    const bottle = (color) => (k) => k.cyl(1.7, 5.2, mat(color), 0, 1.7, 0, 'x').cyl(0.75, 1.5, mat(color), 3.35, 1.7, 0, 'x', 1.7).cyl(0.9, 0.9, mat('#eceded'), 4.55, 1.7, 0, 'x');
    const jug = (color) => (k) => k.box(4.8, 4.4, 3.2, mat(color), 0, 2.2, 0).box(1.5, 1.2, 1.5, mat('#e2342b'), 1.1, 4.9, 0);
    const tub = (color) => (k) => k.cyl(2.3, 3, mat(color), 0, 1.5, 0, 'y', 1.7).cyl(2.5, 0.4, mat('#eceded'), 0, 3, 0);
    // In the order they ride. `to` is where a thing comes to rest; only the first five get that far before the story ends.
    const things = [
      { make: bottle('#8fd3ea'), want: 1, to: [38, 0.8, -3] }, { make: jug('#f29b1d'), to: [19.5, 0.8, 2.5] }, { make: bottle('#58b368'), want: 1, to: [43, 0.8, 2.5] },
      { make: bottle('#1c1e22'), to: [22, 0.8, -3] }, { make: tub('#fed920'), to: [24.5, 0.8, 3.5] }, { make: bottle('#8fd3ea'), want: 1 },
      { make: jug('#eceded') }, { make: bottle('#58b368'), want: 1 }, { make: tub('#e2342b') },
    ].map((o, i) => Object.assign(o, { g: part(root, o.make), yaw: [0.5, -0.3, 1.1, -0.7, 0, 0.9, -0.5, 0.3, 0.7][i], z: [1.5, -2, 0.5, -1, 2, -1.5, 1, 0, -2][i],
      mark: o.want && light(root, disc(4.6), '#00d5f5') }));
    const curtain = light(root, tent(0.9, 2.6, 13, 3), '#ff4d6d', SENSOR, 18.6, 0), puff = light(root, cone(3.4, 10), '#ffffff', END + 1.4, Y - 4, 0);
    puff.rotation.z = 0.95;
    return (p) => {
      let found = 0, air = 0;
      things.forEach((o, i) => {
        const x = X0 + V * p.u - i * D, t = (x - END) / V, T = o.want ? 1.25 : 0.62;
        o.g.visible = x > -40.5;
        o.g.position.set(x, Y, o.z);
        o.g.rotation.set(0, o.yaw, 0);
        if (t > 0 && o.to) {
          toss(o.g, [END, Y, o.z], o.to, T, t, G);
          o.g.rotation.z = 2 * PI * Math.min(1, t / T);                        // one tumble, and it lands flat
        }
        if (o.mark) {
          o.mark.position.set(x, Y + 0.08, o.z);
          o.mark.material.opacity = 0.9 * within(x, SENSOR, END - 1, 2);
          found = Math.max(found, within(x, SENSOR - 3, SENSOR + 3, 2));
          air = Math.max(air, within(t, -0.03, 0.3, 0.06));
        }
      });
      curtain.material.opacity = 0.2 + 0.25 * p.look + 0.3 * found;
      puff.material.opacity = 0.8 * air;
    };
  }

  /* ---------- 2. Parcel sorting centre: a loop of tilting trays, a scanner, a chute for every direction ---------- */
  function parcels(root) {
    slab(root, 100, 68, '#dfe3e6');
    const S = 44, R = 10, TURN = PI * R, LOOP = 2 * S + 2 * TURN, N = 16, V = 10, Y = 7.9;   // the track: straights, turns; trays; speed; tray height
    const ON = 8, SCAN = 28, FEED = 12, SLIDE = 14;                                           // along the track: where a parcel boards, the scanner; how long boarding and sliding take
    const DOOR = [14, 0, -14], TINT = ['#00adc4', '#c92e85', '#f29b1d'];
    // The track seen from above: back straight left to right, a turn, front straight right to left, a turn. => [x, z, heading]
    const at = (q) => {
      q = mod(q, LOOP);
      if (q < S) return [q - S / 2, -16, 0];
      if (q < S + TURN) return [S / 2 + R * Math.sin((q - S) / R), -6 - R * Math.cos((q - S) / R), (q - S) / R];
      if (q < 2 * S + TURN) return [S / 2 - (q - S - TURN), 4, PI];
      return [-S / 2 - R * Math.sin((q - 2 * S - TURN) / R), -6 + R * Math.cos((q - 2 * S - TURN) / R), PI + (q - 2 * S - TURN) / R];
    };
    const k = kit(root), steel = mat('#9aa4ab'), dark = mat('#30363d', { roughness: 0.9 }), white = mat('#eceded');
    k.bar(S, 0.5, 5, dark, 0, 0.25, -16).bar(S, 0.5, 5, dark, 0, 0.25, 4);
    [-1, 1].forEach((s) => k.geo(new THREE.RingGeometry(R - 2.5, R + 2.5, 24, 1, 0, PI).rotateX(-PI / 2).rotateY(-s * PI / 2), dark, (s * S) / 2, 0.5, -6));
    k.bar(7, 1, 12, dark, -14, Y, -25.4).bar(7.8, 1.4, 12, steel, -14, Y - 1.2, -25.4).bar(1, Y - 2, 1, steel, -14, (Y - 2) / 2, -21).box(12, 13, 6, white, -14, 6.5, -31);   // the belt that brings parcels
    k.bar(1.2, 20, 1.2, steel, 6, 10, -21.6).bar(1.2, 1.2, 8.6, steel, 6, 20, -17.9).box(5, 3.4, 8, mat('#24282d'), 6, 18, -16);                                             // the scanner
    DOOR.forEach((x, c) => {
      const m = mat(TINT[c]);
      k.bar(8.4, 0.6, 12.4, m, x, 4.7, 13.2, 0.33).bar(0.6, 2, 12.4, m, x - 4.4, 5.6, 13.2, 0.33).bar(0.6, 2, 12.4, m, x + 4.4, 5.6, 13.2, 0.33)   // the chute
        .box(11, 8, 10, m, x, 4, 24.6);                                                                                                           // and the container it leads into
    });
    k.done();
    const trays = Array.from({ length: N }, () => {
      // The cart is low and holds the plate on a post, so that a tipped plate does not cut into it.
      const g = part(root, (k) => k.box(5.6, 5, 3.8, mat('#47586a'), 0, 3, 0).bar(1.4, 1.9, 1.4, mat('#47586a'), 0, 6.4, 0)), plate = part(g, (k) => k.box(7.6, 0.6, 6.2, mat('#fed920'), 0, 0, 0));
      plate.position.y = Y - 0.3;
      return { g, plate };
    });
    const boxes = [[4.6, 3, 3.8], [3.6, 3.6, 3.6], [5, 2.4, 4.2], [4, 2.8, 3.4]].map(([w, h, d]) => {
      const g = part(root, (k) => k.box(w, h, d, mat('#c08a52', { roughness: 0.7 }), 0, h / 2, 0).bar(w * 0.5, 0.1, d * 0.45, white, w * 0.12, h + 0.02, 0));
      return { g, mark: light(g, disc(3.9), '#ffffff', 0, 0.08, 0) };
    });
    const ray = light(root, tent(0.5, 3.2, 9, 1.3), '#ff3b30', 6, 12.2, -16);
    return (p) => {
      let read = 0;
      trays.forEach((t, j) => {
        const [x, z, h] = at((j * LOOP) / N + V * p.u);
        t.g.position.set(x, 0, z);
        t.g.rotation.y = -h;
        t.plate.rotation.x = 0;
      });
      boxes.forEach((b, n) => {
        // Every fourth tray carries a parcel. Its lap starts when the parcel sets off along the feeding belt.
        const run = (n * 4 * LOOP) / N + V * p.u - ON + FEED, lap = Math.floor(run / LOOP), q = run - lap * LOOP, c = mod(n + lap, 3);
        const ride = S + TURN + S / 2 - DOOR[c] - 2 - ON, w = (q - FEED - ride) / SLIDE, [x, z, h] = at(ON + q - FEED);
        b.g.visible = w < 1;
        b.g.rotation.set(0, -h, 0);
        if (q < FEED) b.g.position.set(-14, Y + 0.5, lerp(-30, -16, q / FEED));
        else {
          if (w < 0) b.g.position.set(x, Y, z);
          else walk(b.g, [[DOOR[c] + 2, Y, 4], [DOOR[c] + 0.5, 6.9, 8.4], [DOOR[c], 2.9, 19.4], [DOOR[c], 2.4, 24]], w * 22.5);
          // The tray tips towards the chute, the parcel with it, then the parcel lies on the chute's slope.
          trays[n * 4].plate.rotation.x = -0.6 * within(w, -0.12, 0.62, 0.14);
          b.g.rotation.x = clamp((w + 0.12) / 0.14, 0, 1) * lerp(0.6, 0.33, clamp(w / 0.3, 0, 1));
        }
        const d = ON + q - FEED - SCAN;                                    // how far past the scanner it is
        b.mark.material.color.set(TINT[c]);
        b.mark.material.opacity = q < FEED ? 0 : 0.95 * clamp(d / 2, 0, 1) * clamp(1 - w * 3, 0, 1);
        if (q >= FEED) read = Math.max(read, within(d, -3, 3, 1.5));
      });
      ray.material.opacity = 0.22 + 0.25 * p.look + 0.45 * read;
    };
  }

  /* ---------- 1. Reverse vending machine: one container at a time, cameras all round it, a bin for every material ---------- */
  function bottles(root) {
    slab(root, 96, 50, '#e3e7ea');
    const Y = 15, Z = -1.2, WALL = -13, RING = -2, BIN = [12, 26];                // belt height and line, the customer's wall, the cameras, the two bins
    const k = kit(root), white = mat('#eceded'), azure = mat('#00adc4'), dark = mat('#24282d'), steel = mat('#9aa4ab'), magenta = mat('#c92e85');
    k.box(52, 36, 1.2, white, 12.6, 18, -9.6).box(53, 1.4, 25, azure, 12.6, 36.6, 2.4).box(1.2, 36, 24, white, 38, 18, 2.4).box(52, 1, 24, mat('#b9c2c8'), 12.6, 0.5, 2.4);   // the cabinet, open towards us
    k.box(1.2, 14.4, 24, white, WALL, 7.2, 2.4).box(1.2, 13.6, 24, white, WALL, 29.2, 2.4).box(1.2, 8, 4.8, white, WALL, 18.4, -7.2).box(1.2, 8, 12, white, WALL, 18.4, 8.4)   // its wall with the window
      .geo(new THREE.TorusGeometry(4.4, 0.7, 8, 20).rotateY(PI / 2), azure, WALL - 0.8, 18.4, Z);
    k.box(27, 1, 8, steel, WALL - 14, Y - 0.5, Z).bar(1, Y - 1, 1, steel, WALL - 26, (Y - 1) / 2, Z).bar(1, Y - 1, 1, steel, WALL - 3, (Y - 1) / 2, Z);                         // the shelf outside
    conveyor(k, WALL + 0.8, 31, Y, Z, 6.4, '#9aa4ab');
    k.geo(new THREE.TorusGeometry(6.6, 0.8, 8, 24).rotateY(PI / 2), dark, RING, 18.2, Z).bar(1.2, 1.2, 8, steel, RING, 25.4, -5.6);                                            // the ring of cameras
    for (let i = 0; i < 6; i++) k.box(2.2, 1.7, 1.7, mat('#47586a'), RING, 18.2 + 6.6 * Math.cos(i * PI / 3 + 0.5), Z + 6.6 * Math.sin(i * PI / 3 + 0.5));
    bin(k, azure, BIN[0], 8.2, 11, 7.6, 7);
    bin(k, magenta, BIN[1], 8.2, 11, 7.6, 7);
    k.cyl(1.9, 2.6, mat('#8fd3ea'), BIN[0] - 2.5, 2.7, 7, 'x').cyl(1.9, 2.6, mat('#58b368'), BIN[0] + 2.4, 2.7, 9.6, 'x')                                                        // what is in them already
      .cyl(1.8, 1.8, mat('#c9ced3'), BIN[1] - 2.6, 2.6, 9.4, 'x').cyl(1.8, 1.8, mat('#c9ced3'), BIN[1] + 2.4, 2.6, 7, 'x');
    k.done();
    const code = (k, r) => [-0.8, -0.3, 0.1, 0.7].forEach((x, i) => k.bar(i % 2 ? 0.2 : 0.34, 0.12, 1.5, dark, x, r + 0.1, 0));   // the bar code on a label
    const things = [
      { r: 2.2, bin: 0, rest: 6.6, color: '#2fd06b', make: (k) => { k.cyl(2.2, 7, mat('#8fd3ea'), -0.6, 0, 0, 'x').cyl(0.9, 1.8, mat('#8fd3ea'), 3.8, 0, 0, 'x', 2.2).cyl(1.1, 1, white, 5.2, 0, 0, 'x').cyl(2.28, 2.6, white, -0.4, 0, 0, 'x'); code(k, 2.28); return k; } },
      { r: 1.9, bin: 1, rest: 6.3, color: '#2fd06b', make: (k) => { k.cyl(1.9, 5.2, mat('#c9ced3'), 0, 0, 0, 'x').cyl(1.96, 3, mat('#e2342b'), 0, 0, 0, 'x').cyl(1.98, 1.9, white, 0, 0, 0, 'x'); code(k, 1.98); return k; } },
      { r: 2, bin: -1, color: '#ff3b30', make: (k) => k.box(6.2, 4, 3.6, mat('#f29b1d'), 0, 0, 0).bar(6.3, 1, 3.7, white, 0, 1, 0) },
    ].map((o, i) => Object.assign(o, { g: part(root, o.make), home: WALL - 6 - 8.5 * i, T: [0, 3.4, 7][i] }));
    const pushers = BIN.map((x) => {
      const g = part(root, (k) => k.box(5.4, 3.2, 0.8, magenta, 0, 0, 0).bar(1, 1, 4.4, steel, 0, 0, -2.6));
      g.position.set(x, Y + 1.9, Z - 4);
      return g;
    });
    const glowBall = light(root, new THREE.SphereGeometry(5, 16, 10), '#ffd36b', RING, 18.2, Z);
    return (p) => {
      let lit = 0, verdict = false;
      const push = [0, 0];
      things.forEach((o) => {
        const t = p.u - o.T, back = o.bin < 0, x1 = back ? o.home + 8.5 * 2 : BIN[o.bin];     // rides in, turns under the cameras, then on to its bin or back out
        const x = t < 3 ? lerp(o.home, RING, clamp(t / 1.2, 0, 1)) : lerp(RING, x1, clamp((t - 3) / (back ? 1.3 : 1), 0, 1));
        o.g.position.set(x, Y + o.r, Z);
        o.g.rotation.x = clamp((t - 1.2) / 1.4, 0, 1) * 4 * PI;
        o.g.scale.x = 1;
        if (!back && t > 4) {
          const out = clamp((t - 4) / 0.6, 0, 1);
          push[o.bin] = Math.max(push[o.bin], out * clamp((5.4 - t) / 0.5, 0, 1));
          toss(o.g, [x1, Y + o.r, Z + out * 5.6], [x1, o.rest, 8.4], 0.5, t - 4.6, 60);
          o.g.scale.x = 1 - 0.5 * clamp((t - 4.9) / 0.25, 0, 1);            // pressed flat to take less room
        }
        const here = within(t, 1.05, 3.1, 0.15);
        if (here > lit) { lit = here; verdict = t > 2.6; glowBall.material.color.set(verdict ? o.color : '#ffd36b'); }
      });
      glowBall.material.opacity = (verdict ? 0.5 : 0.25) * lit;         // faint while the cameras look, so the bottle shows through; bright for the answer
      pushers.forEach((g, i) => { g.position.z = Z - 4 + 5.2 * push[i]; });
    };
  }

  /* ---------- 4. Steel cans: a magnet over the belt lifts them off and carries them aside, everything else rides on ---------- */
  function magnet(root) {
    slab(root, 116, 60, '#d9dee2');
    // Belt height, the magnet's x, the belt's end; speed, gap, where the first thing starts; the underside of the magnet's belt,
    // where that belt ends, how fast it runs; gravity.
    const Y = 12, MAG = -6, END = 14, V = 8, D = 9, X0 = -30, MY = 21.2, EDGE = 14, VZ = 9, G = 40, CAN = 3.8;
    const k = kit(root), steel = mat('#9aa4ab'), dark = mat('#2c3036'), yellow = mat('#fed920');
    conveyor(k, -46, END, Y, 0, 14);
    k.box(13, 24, 20, yellow, -47.5, 12, 0);                                        // the belt comes out of here
    // The magnet: a heavy block on a frame over the belt, with a belt of its own running across under it, towards the viewer.
    k.box(12, 6, 16, dark, MAG, MY + 3.8, 3);
    [-4, 0, 4].forEach((dx) => k.bar(2, 6.1, 16.2, yellow, MAG + dx, MY + 3.8, 3));                // warning stripes round the block
    k.bar(13, 0.8, 22, mat('#1c1e22', { roughness: 0.9 }), MAG, MY + 0.4, 4)
      .cyl(1.2, 13, steel, MAG, MY + 0.8, -7, 'x').cyl(1.2, 13, steel, MAG, MY + 0.8, 15, 'x');
    [-7.5, 7.5].forEach((dx) => [-9, 17].forEach((z) => k.bar(1.2, MY + 7.6, 1.2, steel, MAG + dx, (MY + 7.6) / 2, z)));
    [-9, 17].forEach((z) => k.bar(16.2, 1.2, 1.2, steel, MAG, MY + 7.6, z));
    bin(k, mat('#00adc4'), MAG, 22, 12, 8, 5);                                      // the steel falls here, in front of the belt
    bin(k, mat('#c92e85'), 24, 0, 13, 15, 6);                                       // everything else rides on to here
    k.done();
    const can = (band) => (k) => k.cyl(1.6, CAN, mat('#b9c1c7', { metalness: 0.5, roughness: 0.3 }), 0, CAN / 2, 0).cyl(1.64, 2, mat(band), 0, CAN / 2, 0);
    const alu = (k) => k.cyl(1.3, 4.2, mat('#dfe4e8', { metalness: 0.6, roughness: 0.25 }), 0, 2.1, 0).cyl(1.34, 2.2, mat('#1e6fd9'), 0, 2.1, 0);
    const bottle = (color) => (k) => k.cyl(1.7, 5.2, mat(color), 0, 1.7, 0, 'x').cyl(0.75, 1.5, mat(color), 3.35, 1.7, 0, 'x', 1.7).cyl(0.9, 0.9, mat('#eceded'), 4.55, 1.7, 0, 'x');
    const paper = (k) => k.box(5.4, 0.7, 4.2, mat('#d9b98c', { roughness: 0.8 }), 0, 0.35, 0);
    // In the order they ride. `to` is where a thing comes to rest; the story ends before the later ones get that far.
    const things = [
      { make: can('#e2342b'), steel: 1, to: [MAG - 2.5, 0.8, 21] }, { make: bottle('#8fd3ea'), to: [21, 0.8, -3] }, { make: alu, to: [25.5, 0.8, 3], alu: 1 },
      { make: paper, to: [27, 0.8, -2] }, { make: can('#1f9d55'), steel: 1, to: [MAG + 2.5, 0.8, 23] }, { make: bottle('#58b368') },
      { make: alu, alu: 1 }, { make: can('#f29b1d'), steel: 1 }, { make: paper },
    ].map((o, i) => Object.assign(o, { g: part(root, o.make), yaw: [0, 0.4, 0, -0.5, 0, -0.3, 0, 0, 0.6][i], z: [1.5, -2, 0.5, -1, -0.5, 1.5, -1.5, 1, 0][i],
      mark: o.alu && light(root, disc(3.4), '#ff4d6d') }));
    const field = light(root, tent(4.6, 6.4, MY - Y - 0.4, 1.7), '#7fd1ff', MAG, (MY + Y) / 2, 0);
    return (p) => {
      let pull = 0;
      things.forEach((o, i) => {
        const x = X0 + V * p.u - i * D, t = (x - MAG) / V, e = (x - END) / V;
        o.g.visible = x > -40.5;
        o.g.position.set(x, Y, o.z);
        o.g.rotation.set(0, o.yaw, 0);
        if (o.steel && t > 0) {
          // Up to the magnet, along its belt to the far end, off into the bin.
          const ride = Math.max(0, t - 0.3), off = (EDGE - o.z) / VZ;
          pull = Math.max(pull, within(t, 0, 0.6, 0.1));
          if (ride < off || !o.to) o.g.position.set(MAG, lerp(Y, MY - CAN, clamp(t / 0.3, 0, 1) ** 2), o.z + VZ * Math.min(ride, off));
          else toss(o.g, [MAG, MY - CAN, EDGE], o.to, 0.75, ride - off, G);
        } else if (e > 0 && o.to) {
          toss(o.g, [END, Y, o.z], o.to, 0.62, e, G);
          o.g.rotation.z = -PI * 0.5 * Math.min(1, e / 0.62);                    // it tips over the end as it falls
        }
        if (o.mark) {
          o.mark.position.set(x, Y + 0.08, o.z);
          o.mark.material.opacity = 0.85 * within(x, MAG - 6, MAG + 6, 2);
        }
      });
      field.material.opacity = 0.08 + 0.2 * p.look + 0.35 * pull;
    };
  }

  RA.SCENES = [
    {
      id: 'bottles', bg: 'linear-gradient(#eef5f6, #cfe0e3)', camera: [-68, 78, 158], target: [-4, 16, 0], poster: 4,
      start: { u: -0.4 },
      phases: [
        { s: 2.4, text: 'Пустую бутылку кладут в окно автомата', u: 1.2, linear: true },
        { s: 3.6, text: 'Бутылка крутится, а камеры читают штрихкод', u: 3, linear: true },
        { s: 2.6, text: 'Пластиковая бутылка едет в свой бак', u: 5.2, linear: true },
        { s: 3, text: 'А алюминиевая банка едет в другой', u: 8.6, linear: true },
        { s: 3.4, text: 'Чужую упаковку автомат отдаёт обратно', u: 11.6, linear: true },
      ],
      build: bottles,
    },
    {
      id: 'parcels', bg: 'linear-gradient(#f2f5f7, #d6dde2)', camera: [0, 112, 120], target: [0, 2, 0], poster: 7.2,
      start: { u: 0, look: 0 },
      phases: [
        { s: 2.4, text: 'Посылки едут по кругу, каждая на своём лотке', u: 2.3, linear: true },
        { s: 3, text: 'Сканер читает штрихкод на наклейке', u: 3.15, look: 1, linear: true },
        { s: 4, text: 'Лоток наклоняется, и посылка съезжает в жёлоб', u: 5, look: 0, linear: true },
        { s: 4.6, text: 'У каждого направления свой жёлоб', u: 9.8, linear: true },
      ],
      build: parcels,
    },
    {
      id: 'plastic', bg: 'linear-gradient(#eef1f3, #cfd7dc)', camera: [-2.5, 111, 170], target: [-2.5, 10, 0], poster: 8.7,
      start: { u: 0, look: 0 },
      phases: [
        { s: 2.2, text: 'По ленте едет упаковка из разного пластика', u: 1.15, linear: true },
        { s: 2.8, text: 'Датчик светит на неё и узнаёт нужный пластик', u: 1.8, look: 1, linear: true },
        { s: 1.6, u: 3.55, look: 0, linear: true },
        { s: 3, text: 'Нужную бутылку подбрасывает воздух', u: 4.55, linear: true },
        { s: 1.8, text: 'Остальное падает в ближний ящик', u: 5.6, linear: true },
        { s: 3.2, text: 'Чёрную бутылку датчик не увидел', u: 7.75, linear: true },
      ],
      build: plastic,
    },
    {
      id: 'magnet', bg: 'linear-gradient(#eef1f3, #cfd7dc)', camera: [40, 62, 165], target: [-2, 11, 4], poster: 6.4,
      start: { u: 0, look: 0 },
      phases: [
        { s: 2.4, text: 'По ленте едет мусор вперемешку', u: 2.4, linear: true },
        { s: 2.2, text: 'Над лентой висит сильный магнит', u: 2.9, look: 1, linear: true },
        { s: 2.6, text: 'Стальная банка сама прыгает к магниту', u: 3.4, linear: true },
        { s: 2.8, text: 'Лента магнита несёт её в сторону, в ящик', u: 5, look: 0, linear: true },
        { s: 3, text: 'Алюминиевую банку магнит не берёт', u: 6.6, linear: true },
        { s: 3.4, text: 'Пластик, бумага и алюминий едут дальше', u: 9.8, linear: true },
      ],
      build: magnet,
    },
  ];
})();
