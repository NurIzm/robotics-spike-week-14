// «Сортировщик мусора»: a waste sorter for SPIKE Prime, built procedurally after the teacher's building instruction (73 steps).
// It is our own model: the same parts in the same places, drawn from scratch. 1 unit = 1 LEGO module (8 mm).
// Axes of r.group: +Z is the model's front (where the open bin is), +Y up, +X the viewer's right when they face the front.
// Origin: on the table under the middle of the yellow plate. Motor C stands at the left end of the divider wall and tilts the
// platform about an axle along X. A positive position tips the platform's front edge down: SPIKE turns a motor clockwise, seen
// from its main face, at positive speeds, and the main face looks at the hub (-X).
// Two frames carry the pieces: `base` stands still, `tray` tilts with motor C. Geometry and materials are built once and shared.
(function () {
  const RA = window.RA;
  const T = THREE;
  const { mergeGeometries, toCreasedNormals } = T.BufferGeometryUtils;
  const Q = Math.PI / 2, TAU = Math.PI * 2, DEG = Math.PI / 180;
  const clamp = T.MathUtils.clamp;
  const smooth = (t) => t * t * (3 - 2 * t);
  const polar = (a, r = 1) => [Math.cos(a) * r, Math.sin(a) * r];
  const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

  const PARTS = [
    { id: 'base', name: 'Основание', role: 'Жёлтая пластина 11 × 19: на ней стоит вся модель' },
    { id: 'wall', name: 'Перегородка', role: 'Чёрная рамка делит модель на два отсека, передний и задний' },
    { id: 'motor', name: 'Мотор', role: 'Средний мотор в порту C наклоняет платформу вперёд или назад' },
    { id: 'platform', name: 'Платформа', role: 'Пять жёлтых балок на моторе: на неё кладут предмет' },
    { id: 'sensor', name: 'Датчик цвета', role: 'Порт A: смотрит на предмет на платформе и называет его цвет' },
    { id: 'frame', name: 'Корпус', role: 'Стойки, верхние балки и стенки: держат форму и закрывают задний отсек' },
    { id: 'hub', name: 'Хаб', role: 'Мозг: хранит программу, слушает датчик, управляет мотором и рисует рожицы на экране' },
    { id: 'items', name: 'Мусор', role: 'Предметы трёх цветов: жёлтая бутылка, зелёная банка, красная батарейка' },
    { id: 'cables', name: 'Кабели', role: 'Соединяют мотор и датчик с портами хаба' },
  ];
  const PORTS = { motor: 'C', color: 'A' };
  // The two bins. `position` is motor C's position that tips the platform towards the bin, `side` the sign of z on that side,
  // `box` its floor [x0, z0, x1, z1] on the plate.
  const BINS = [
    { id: 'front', name: 'передний отсек', short: 'вперёд', position: 90, side: 1, box: [-0.6, 0.9, 8.2, 5.3] },
    { id: 'back', name: 'задний отсек', short: 'назад', position: 270, side: -1, box: [-0.6, -4.4, 8.2, -0.9] },
  ];
  // The rubbish. The colour sensor tells only colours apart, so each kind wears its own colour. `bin` and `face` are the rule
  // of the instruction's program: yellow and green to the back with a smile, red to the front with a sad face.
  const ITEMS = {
    7: { code: 7, name: 'жёлтый', css: '#f7cf14', what: 'пластиковая бутылка', bin: 'back', face: 'smile' },
    6: { code: 6, name: 'зелёный', css: '#1f9d55', what: 'стеклянная банка', bin: 'back', face: 'smile' },
    9: { code: 9, name: 'красный', css: '#e2342b', what: 'батарейка', bin: 'front', face: 'sad' },
  };
  const ORDER = [7, 9, 6, 9, 7, 6];             // the start screen and the lesson sort these, in this order
  const { FACES } = RA;                         // the hub's pictures, from js/core.js

  const STAGES = [
    { id: 'base', title: 'Основание', steps: 'шаг 1', parts: 'Жёлтая пластина 11 × 19',
      text: 'Положи большую жёлтую пластину длинной стороной к себе. На ней будет стоять вся модель.' },
    { id: 'wall', title: 'Перегородка', steps: 'шаги 2–11', parts: 'Чёрная рамка 5 × 7, три пурпурные балки на 5 отверстий, голубая балка на 7 отверстий, синие штифты',
      text: 'Поставь чёрную рамку стоймя посередине пластины и заполни её пурпурными балками, сверху закрепи голубую балку. Перегородка делит модель на передний и задний отсеки.' },
    { id: 'motor', title: 'Мотор и платформа', steps: 'шаги 12–26', parts: 'Средний мотор, чёрный соединитель, голубая толстая балка 1 × 2, пять жёлтых балок на 3 отверстия, штифты',
      text: 'Поставь мотор стоймя у левого конца перегородки. На его задний выход надень голубую балку, а на неё пять жёлтых балок: получится платформа. Поверни выход мотора так, чтобы платформа лежала ровно, когда метки на моторе совпадают: это положение 0.' },
    { id: 'sensor', title: 'Датчик цвета', steps: 'шаг 27', parts: 'Датчик цвета',
      text: 'Закрепи датчик цвета сверху на моторе, окошком к платформе. Он будет смотреть на предмет, который положат на платформу.' },
    { id: 'rails', title: 'Стойки и верхние балки', steps: 'шаги 28–44', parts: 'Голубые балки на 13 и 7 отверстий, жёлтые угловые балки, чёрные штифты',
      text: 'Поставь стойки спереди и сзади от мотора и закрепи на них верхние балки. С двух сторон всё одинаково, а между верхними балками остаётся место для руки.' },
    { id: 'back', title: 'Стенка заднего отсека', steps: 'шаги 45–60', parts: 'Чёрные балки на 9 отверстий, пурпурные балки на 11 отверстий, чёрные панели',
      text: 'Собери заднюю стенку из балок и панелей. Задний отсек получается закрытым: предмет из него не выкатится.' },
    { id: 'end', title: 'Рамки на конце', steps: 'шаги 61–70', parts: 'Пурпурная рамка 7 × 11, чёрная рамка 5 × 7, пурпурная балка на 11 отверстий, серые штифты',
      text: 'Закрой правый конец модели пурпурной рамкой с чёрной рамкой внутри, а сверху спереди закрепи длинную пурпурную балку.' },
    { id: 'hub', title: 'Хаб и кабели', steps: 'шаги 71–73', parts: 'Хаб, батарея',
      text: 'Вставь батарею в хаб и поставь его стоймя на левый край пластины, экраном к себе. Кабель мотора вставь в порт C, кабель датчика в порт A.' },
  ];

  // Everything merges as plain non-indexed triangles with normals.
  const solid = (g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
  const box = (w, h, d, r = 0.05, seg = 1) => solid(new T.RoundedBoxGeometry(w, h, d, seg, r));
  const brick = (w, h, d) => solid(new T.BoxGeometry(w, h, d));
  const cyl = (r, h, seg = 12) => solid(new T.CylinderGeometry(r, r, h, seg));
  // Turned around Y from a profile of [radius, y]; walking the profile, the outside is on the right.
  const lathe = (pts, seg = 24) => solid(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg));
  const flat = (shape) => solid(new T.ShapeGeometry(shape, 4));
  const disc = (r, seg = 14) => solid(new T.CircleGeometry(r, seg));
  const ring = (a, b, seg = 14) => solid(new T.RingGeometry(a, b, seg, 1));

  // Extruded along +Z from 0 to depth; the bevel stays inside the nominal outline.
  const extrude = (shape, depth, bevel = 0.04, curveSegments = 6) => {
    const g = new T.ExtrudeGeometry(shape, { depth: depth - bevel * 2, curveSegments, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1 });
    g.translate(0, 0, bevel);
    g.deleteAttribute('uv');
    return toCreasedNormals(g, 0.6);
  };
  // Same, from a plan drawn in the X-Z plane, standing on y0.
  const plan = (shape, y0, h, bevel, curveSegments) => extrude(shape, h, bevel, curveSegments).rotateX(Q).translate(0, y0 + h, 0);

  const rrect = (x0, y0, x1, y1, r) => {
    const s = new T.Shape();
    s.absarc(x1 - r, y0 + r, r, -Q, 0);
    s.absarc(x1 - r, y1 - r, r, 0, Q);
    s.absarc(x0 + r, y1 - r, r, Q, 2 * Q);
    s.absarc(x0 + r, y0 + r, r, 2 * Q, 3 * Q);
    s.closePath();
    return s;
  };
  // A motor's white end seen from above: square at the back, rounded at the front (x1).
  const head = (x0, x1, z0, z1, r) => {
    const s = new T.Shape();
    s.moveTo(x0, z0);
    s.lineTo(x1 - r, z0);   // an arc right after a bare moveTo drops the moveTo point, and the outline then cuts this corner off
    s.absarc(x1 - r, z0 + r, r, -Q, 0);
    s.absarc(x1 - r, z1 - r, r, 0, Q);
    s.lineTo(x0, z1);
    s.closePath();
    return s;
  };
  // Outline of a straight Technic beam with n holes along +X, the first at the origin.
  const beamShape = (n, r = 0.49) => {
    const s = new T.Shape();
    s.absarc(0, 0, r, Q, 3 * Q);
    s.absarc(n - 1, 0, r, -Q, Q);
    s.closePath();
    return s;
  };
  const addHole = (shape, x, y, r = 0.38) => { const p = new T.Path(); p.absarc(x, y, r, 0, TAU, true); shape.holes.push(p); };
  const crossShape = (r, w) => {
    const s = new T.Shape();
    [[w, -w], [r, -w], [r, w], [w, w], [w, r], [-w, r], [-w, w], [-r, w], [-r, -w], [-w, -w], [-w, -r], [w, -r]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    return s;
  };
  const cog = (r, root, teeth) => {
    const s = new T.Shape(), step = TAU / teeth;
    for (let i = 0; i < teeth; i++) {
      [[root, -0.5], [root, -0.32], [r, -0.22], [r, 0.22], [root, 0.32], [root, 0.5]].forEach(([q, k]) => {
        const [x, y] = polar(i * step + k * step * 0.5, q);
        if (i || k > -0.5) s.lineTo(x, y); else s.moveTo(x, y);
      });
    }
    s.closePath();
    return s;
  };
  // Flat cable through points [x, y, z, ax, ay, az]: (ax, ay, az) is the side its width leans to from that point on,
  // so a path can lie flat, stand on edge and twist in between.
  const ribbon = (pts, W = 0.43, H = 0.045) => {
    let lean = [1, 0, 0];
    const sides = pts.map((p) => new T.Vector3(...(lean = p.length > 3 ? p.slice(3) : lean)));
    const at = pts.map((p) => new T.Vector3(p[0], p[1], p[2]));
    const curve = new T.CatmullRomCurve3(at, false, 'centripetal');
    const n = at.length - 1, pos = [], idx = [];
    const t = new T.Vector3(), w = new T.Vector3(), up = new T.Vector3(), p = new T.Vector3();
    let rows = 0;
    for (let k = 0; k < n; k++) {
      const steps = Math.max(2, Math.ceil(at[k].distanceTo(at[k + 1]) * 3));
      for (let i = k ? 1 : 0; i <= steps; i++, rows++) {
        const u = (k + i / steps) / n;
        curve.getPoint(u, p);
        curve.getTangent(u, t);
        w.lerpVectors(sides[k], sides[k + 1], i / steps).addScaledVector(t, -t.dot(w)).normalize();
        up.crossVectors(t, w);
        for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) pos.push(p.x + w.x * W * a + up.x * H * b, p.y + w.y * W * a + up.y * H * b, p.z + w.z * W * a + up.z * H * b);
      }
    }
    for (let i = 0; i < rows - 1; i++) for (let k = 0; k < 4; k++) {
      const c0 = i * 4 + k, c1 = i * 4 + ((k + 1) % 4);
      idx.push(c0, c1, c1 + 4, c0, c1 + 4, c0 + 4);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    return toCreasedNormals(g, 0.7);
  };

  const FACES_ = { '+x': [1, 0, 0, 0, Q, 0], '-x': [-1, 0, 0, 0, -Q, 0], '+y': [0, 1, 0, -Q, 0, 0], '-y': [0, -1, 0, Q, 0, 0], '+z': [0, 0, 1, 0, 0, 0], '-z': [0, 0, -1, 0, Math.PI, 0] };
  const compose = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
  // A frame from where its three axes point and where its origin lies.
  const basis = (ex, ey, ez, at = [0, 0, 0]) => new T.Matrix4().makeBasis(new T.Vector3(...ex), new T.Vector3(...ey), new T.Vector3(...ez)).setPosition(...at);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rotX = (a) => new T.Matrix4().makeRotationX(a), rotY = (a) => new T.Matrix4().makeRotationY(a);
  const move = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);

  /* ---------- Layout, in modules ---------- */
  const AXIS = [0, 9.5, 0];                    // motor C's axle: along X, over the divider wall
  const SEAT = [1.5, 0.5, 0];                  // the middle of an item's foot on the platform, in the tray's frame
  const H = 3.2;                               // every item is this tall: its top stands in front of the sensor's window
  const LENS = [-1, 12.5, 0];                  // the colour sensor's window, looking along +X over the platform
  const WALL_TOP = 7;                          // the platform's corners pass 1 module over it when it stands on edge
  const PALE = new T.Color('#cddae2');
  const RING_OFF = '#ece3bd';
  const LED_X = -6.25, LED_PITCH = 0.84;
  // Week 9's hub (face +Z, ports A, C, E along y=0, centre button at x=0) stood on its end at the left of the plate: the
  // screen looks forward, the centre button is at the bottom, ports A, C, E look left.
  const HUB_M = basis([0, -1, 0], [1, 0, 0], [0, 0, 1], [-9.5, 1, 3.5]);
  const PORT_Y = { A: 8.6, C: 6.4 }, PORT_X = -9.5, PORT_Z = 4.54;
  // Drawn as week 12's drive motor (rotor's face at z 5.5 around x 0, y 3.5), then stood up: the white end on top, the main
  // face towards the hub, the back output (local z 2.5) towards the platform.
  const MOTOR_M = basis([0, 1, 0], [0, 0, -1], [-1, 0, 0], [1.5, AXIS[1], 3.5]);
  // The sensor's own frame: the window is the origin and looks along -y, the housing is above it.
  const EYE_M = basis([0, 0, 1], [-1, 0, 0], [0, -1, 0], LENS);
  // Where the n-th item of a bin lies, as [x, row]: they fall off the platform's edge around x 1.5 and roll a little.
  const SLOTS = [[1.4, 0], [4.4, 0], [2.6, 1], [5.6, 1]];
  const ROW_Z = { front: [2.1, 3.7], back: [-1.7, -3.2] };

  function buildKit() {
    const plastic = (color, roughness = 0.35) => new T.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.35 });
    // Holes carry a darker tone of their part so they read as depth without ambient occlusion.
    const M = {
      azure: plastic('#4fc3e3'), magenta: plastic('#c92e85'), yellow: plastic('#fed920'), white: plastic('#eceded'),
      black: plastic('#16151a'), grey: plastic('#a9b0b5'), blue: plastic('#1f5aa8'),
      dark: plastic('#2a2d33', 0.6), face: plastic('#dfe2e4', 0.45), plate: plastic('#cdd1d4', 0.5), tan: plastic('#d8bf8a', 0.45),
      cable: plastic('#e2e5e8', 0.6), plug: plastic('#e6e2d6', 0.5), battery: plastic('#f4ce14'),
      glove: plastic('#3f78d1', 0.75), cuff: plastic('#e8ecef', 0.8),
      azureRim: plastic('#2f9fc0', 0.5), azureHole: plastic('#17616f', 0.7),
      magentaRim: plastic('#8f1c5d', 0.5), magentaHole: plastic('#4d0a33', 0.7),
      yellowRim: plastic('#e8bb12', 0.5), yellowHole: plastic('#a87d05', 0.7),
      whiteRim: plastic('#d5d8da', 0.5), whiteHole: plastic('#7f868b', 0.7),
      greyRim: plastic('#7c848a', 0.5), greyHole: plastic('#3d4347', 0.7), blackHole: plastic('#050506', 0.8),
      led: new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
      ledWindow: new T.MeshBasicMaterial({ color: '#3b4a54' }),
    };
    const card = (css) => new T.MeshStandardMaterial({ color: new T.Color(css).lerp(new T.Color('#ffffff'), 0.3), roughness: 0.9, envMapIntensity: 0.2 });

    const RIM = ring(0.27, 0.38), CORE = disc(0.27);
    const dimple = (add, rim, core, x, y, z, face) => {
      const [nx, ny, nz, ...rot] = FACES_[face], o = 0.006;
      add(rim, RIM, x + nx * o, y + ny * o, z + nz * o, ...rot);
      add(core, CORE, x + nx * o, y + ny * o, z + nz * o, ...rot);
    };
    const AXLE_END = flat(crossShape(0.27, 0.09));

    // A piece: meshes merged per material, in the coordinates of its frame. `from` is where it flies in from when its stage
    // is built, `out` where it goes in the exploded view; both in the model's own axes.
    const local = (t) => (t[0] && t[0].isMatrix4 ? t[0] : compose(...t));
    const piece = (part, frame, stage, from, out, fill) => {
      const lists = new Map();
      fill((mat, g, ...t) => {
        if (!lists.has(mat)) lists.set(mat, []);
        lists.get(mat).push(g.clone().applyMatrix4(local(t)));
      });
      return { part, frame, stage, from, out, meshes: [...lists].map(([mat, list]) => ({ mat, geo: mergeGeometries(list) })) };
    };
    // Everything added through it is moved by m afterwards.
    const under = (add, m) => (mat, g, ...t) => add(mat, g.clone().applyMatrix4(local(t)), m);

    // A straight beam 1 thick, n holes along X, the holes along Z.
    const BORE = lathe([[0.38, 0.42], [0.285, 0.42], [0.285, -0.42], [0.38, -0.42]], 10);
    const BEAMS = {};
    const beam = (n) => {
      if (BEAMS[n]) return BEAMS[n];
      const s = beamShape(n), holes = [...Array(n).keys()];
      holes.forEach((x) => addHole(s, x, 0));
      return (BEAMS[n] = { body: extrude(s, 1, 0.04, 4).translate(0, 0, -0.5), bores: mergeGeometries(holes.map((x) => BORE.clone().rotateX(Q).translate(x, 0, 0))) });
    };
    // A beam of n holes from `at` (its first hole) along `dir`, its holes looking along `hole`.
    const putBeam = (add, colour, n, at, dir, hole) => {
      const m = basis(dir, cross(hole, dir), hole, at), b = beam(n);
      add(M[colour], b.body, m);
      add(M[colour + 'Hole'], b.bores, m);
    };
    // An open frame w × d lying flat with its holes up, centred, standing on y = 0.
    const frame = (w, d) => {
      const s = rrect(-w / 2, -d / 2, w / 2, d / 2, 0.5), open = new T.Path(), a = w / 2 - 1, b = d / 2 - 1;
      open.moveTo(-a, -b); open.lineTo(-a, b); open.lineTo(a, b); open.lineTo(a, -b); open.closePath();
      s.holes.push(open);
      for (let x = -(w - 1) / 2; x <= (w - 1) / 2; x++) { addHole(s, x, -(d - 1) / 2, 0.36); addHole(s, x, (d - 1) / 2, 0.36); }
      for (let z = -(d - 3) / 2; z <= (d - 3) / 2; z++) { addHole(s, -(w - 1) / 2, z, 0.36); addHole(s, (w - 1) / 2, z, 0.36); }
      return plan(s, 0, 1, 0, 4);
    };
    // The same frame stood up: w along X and d up, holes along Z (`across`); or d along Z and w up, holes along X (`end`).
    const across = (w, d, cx, cy, cz) => frame(w, d).rotateX(-Q).translate(cx, cy, cz + 0.5);
    const end = (w, d, cx, cy, cz) => frame(w, d).rotateZ(Q).translate(cx + 0.5, cy, cz);
    const axleX = (add, mat, x0, x1, y, z, r = 0.2) => add(mat, cyl(r, x1 - x0, 8), (x0 + x1) / 2, y, z, 0, 0, Q);

    /* ---------- Stage 1: the yellow plate, holes all over ---------- */
    const plate = piece('base', 'base', 0, [0, 6, 0], [0, 0, 0], (add) => {
      add(M.yellow, box(19, 1, 11, 0.12, 2), 0, 0.5, 0);
      for (let x = -9; x <= 9; x++) for (let z = -5; z <= 5; z++) dimple(add, M.yellowRim, M.yellowHole, x, 1, z, '+y');
      for (let x = -9; x <= 9; x++) { dimple(add, M.yellowRim, M.yellowHole, x, 0.5, 5.5, '+z'); dimple(add, M.yellowRim, M.yellowHole, x, 0.5, -5.5, '-z'); }
      for (let z = -5; z <= 5; z++) { dimple(add, M.yellowRim, M.yellowHole, 9.5, 0.5, z, '+x'); dimple(add, M.yellowRim, M.yellowHole, -9.5, 0.5, z, '-x'); }
    });

    /* ---------- Stage 2: the divider wall, a black frame on edge along the plate, filled with magenta beams ---------- */
    const wall = piece('wall', 'base', 1, [0, 8, 0], [0, 1, 0], (add) => {
      add(M.black, across(7, 5, 3, 3.5, 0));
      for (const y of [2.5, 3.5, 4.5]) putBeam(add, 'magenta', 5, [1, y, 0], [1, 0, 0], [0, 0, 1]);
      putBeam(add, 'azure', 7, [0, WALL_TOP - 0.5, 0], [1, 0, 0], [0, 0, 1]);
      for (const x of [0, 6]) add(M.blue, cyl(0.24, 0.8, 10), x, 1.05, 0);      // the blue pins down into the plate
    });

    /* ---------- Stage 3: the medium motor standing on a black connector, the platform on its back output ---------- */
    const motor = piece('motor', 'base', 2, [0, 8, 0], [-3, 3, 0], (add0) => {
      add0(M.black, box(3, 1, 3, 0.2, 2), -2.5, 1.5, 0);                       // the connector block it stands on
      for (const x of [-3.5, -1.5]) dimple(add0, M.dark, M.blackHole, x, 1.5, 1.5, '+z');
      const add = under(add0, MOTOR_M);
      add(M.azure, box(5.5, 3, 3, 0.1, 2), -4.75, 3.5, 4);
      add(M.white, plan(head(-2.1, 1.5, 2.5, 5.5, 0.6), 2, 3, 0.045, 3));
      const face = under(add, compose(0, 3.5, 5.5, Q, 0, 0));                    // the main rotor, towards the hub
      face(M.azureRim, lathe([[1.46, 0], [1.46, 0.06]], 28));
      face(M.azure, lathe([[1.5, 0.06], [1.5, 0.36], [1.42, 0.46], [0, 0.46]], 28));
      face(M.azureHole, AXLE_END, 0, 0.465, 0, -Q);
      // the back output, under the platform's liftarm, with the two marks that line up at position 0
      add(M.azure, disc(0.9, 20), 0, 3.5, 2.494, 0, Math.PI, 0);
      add(M.dark, brick(0.45, 0.1, 0.01), -1.2, 3.5, 2.488);
      add(M.dark, brick(0.22, 0.1, 0.01), -1.75, 3.5, 2.494);
      for (const [x, y] of [[1, 0], [0, 1], [0, -1]]) dimple(add, M.whiteRim, M.whiteHole, x, 3.5 + y, 2.5, '-z');
      add(M.dark, brick(0.5, 0.9, 0.01), -3.6, 3.5, 2.497);                      // the label
      for (const y of [2.6, 4.4]) dimple(add, M.azureRim, M.azureHole, -6.9, y, 2.5, '-z');
      add(M.dark, brick(0.01, 0.3, 1), -7.503, 3.5, 4);                           // the cable leaves the lower end
    });
    // In the tray's frame: the origin is on the axle, x as in the model. Five yellow beams side by side make a platform 5 × 3.
    const platform = piece('platform', 'tray', 2, [3, 8, 0], [3, 5, 0], (add) => {
      putBeam(add, 'azure', 2, [-0.5, 0, 0], [0, 0, 1], [1, 0, 0]);             // the thick liftarm on the back output
      for (let i = 0; i < 5; i++) putBeam(add, 'yellow', 3, [i + 0.5, 0, -1], [0, 0, 1], [1, 0, 0]);
      axleX(add, M.black, -0.95, 5.15, 0, 0, 0.24);                            // the axle pin through the middle holes
      axleX(add, M.blue, -0.05, 5.15, 0, 1, 0.24);                             // the blue pin through the front holes
    });

    /* ---------- Stage 4: the colour sensor on top of the motor, its window over the platform ---------- */
    const eye = piece('sensor', 'base', 3, [0, 6, 0], [-3, 7, 0], (add0) => {
      const add = under(add0, EYE_M);
      add(M.white, box(3, 1.15, 3, 0.16, 2), 0, 0.575, 0);
      add(M.black, box(3, 1.9, 3, 0.16, 2), 0, 2.1, 0);
      add(M.black, ring(0.55, 0.95, 24), 0, -0.004, 0, Q);
      add(M.dark, disc(0.55, 20), 0, -0.003, 0, Q);
      add(M.greyRim, disc(0.3, 16), 0, -0.006, 0, Q);
      add(M.black, box(1.3, 1.5, 0.5, 0.2, 2), 0, 2.2, -1.5);                     // the cable's hump, on top
      for (const x of [-1.05, 1.05]) add(M.white, brick(0.45, 0.16, 0.01), x, 1.3, -1.503);
      for (const z of [-0.6, 0.6]) dimple(add, M.dark, M.blackHole, -1.5, 2.1, z, '-x');
      for (const z of [-0.6, 0.6]) dimple(add, M.dark, M.blackHole, 1.5, 2.1, z, '+x');
    });

    /* ---------- Stage 5: posts at both sides of the motor and the top beams on them, the same in front and behind ---------- */
    const rails = piece('frame', 'base', 4, [0, 8, 0], [0, 7, 0], (add) => {
      for (const s of [1, -1]) {
        putBeam(add, 'azure', 13, [-1.5, 1.5, 3 * s], [0, 1, 0], [0, 0, 1]);
        for (const y of [12.5, 13.5]) {
          putBeam(add, 'yellow', 4, [-1.5, y, 4 * s], [1, 0, 0], [0, 0, 1]);
          putBeam(add, 'azure', 7, [2.5, y, 4 * s], [1, 0, 0], [0, 0, 1]);
        }
        putBeam(add, 'yellow', 2, [-1.5, 11.5, 4 * s], [0, 1, 0], [0, 0, 1]);   // the short arm of the angled beam
        for (const y of [12.5, 13.5]) add(M.black, cyl(0.24, 1.2, 10), -1.5, y, 3.5 * s, Q);   // the pins into the post
      }
    });

    /* ---------- Stage 6: the back bin's wall ---------- */
    const back = piece('frame', 'base', 5, [0, 3, -6], [0, 1, -5], (add) => {
      for (const x of [-1.5, 7.5]) putBeam(add, 'black', 9, [x, 1.5, -4], [0, 1, 0], [0, 0, 1]);
      for (const y of [2.5, 6, 9.5]) putBeam(add, 'magenta', 11, [-1.5, y, -5], [1, 0, 0], [0, 0, 1]);
      for (const y of [4.25, 7.75]) add(M.black, box(10, 2.4, 0.3, 0.1, 1), 3.5, y, -5.05);
    });

    /* ---------- Stage 7: the frames that close the right end, and the long beam across the top front ---------- */
    const ends = piece('frame', 'base', 6, [6, 3, 0], [5, 1, 0], (add) => {
      add(M.magenta, end(11, 7, 9, 6.5, 0));
      add(M.black, end(7, 5, 8.6, 6.5, 0));
      putBeam(add, 'magenta', 11, [-1.5, 11.5, 4], [1, 0, 0], [0, 0, 1]);
      for (const z of [-3, 3]) add(M.grey, cyl(0.24, 1, 10), 8.6, 11.5, z, 0, 0, Q);
    });

    /* ---------- Stage 8: the hub on its end at the left, and the two cables ---------- */
    const hub = piece('hub', 'base', 7, [-6, 3, 0], [-5, 1, 0], (add0) => {
      const add = under(add0, HUB_M);
      add(M.yellow, box(11, 7, 3.15, 0.28, 2), -5.5, 3.5, -0.425);
      add(M.face, extrude(rrect(-11, 0, 0, 7, 0.62), 1, 0.1, 4), 0, 0, 1);
      add(M.battery, box(9.4, 5.4, 0.1, 0.04), -5.5, 3.5, -2.03);
      for (const x of [-10.35, -0.65]) for (const y of [0.65, 6.35]) {
        add(M.grey, cyl(0.42, 0.08, 16), x, y, 2.01, Q);
        add(M.greyRim, disc(0.2, 10), x, y, 2.056);
      }
      add(M.plate, flat(rrect(-2.45, 0.8, -0.95, 6.2, 0.74)), 0, 0, 2.004);
      add(M.plate, disc(1.34, 32), -1.7, 3.5, 2.006);
      add(M.grey, ring(0.52, 0.62, 24), -9.6, 5.5, 2.006);                       // the Bluetooth button
      add(M.white, lathe([[0.52, 0], [0.5, 0.05], [0, 0.05]], 20), -9.6, 5.5, 2, Q);
      add(M.plate, flat(rrect(-10.15, 1.35, -9.05, 2.45, 0.08)), 0, 0, 2.004);
      // Ports: A, C, E along y=0 (the model's left end), B, D, F along y=7 (towards the platform).
      for (const x of [-7.6, -5.4, -3.2]) for (const [y, ny] of [[7, 1], [0, -1]]) {
        add(M.dark, brick(1.5, 0.1, 0.5), x, y + ny * 0.02, 1.04);
        add(M.greyHole, brick(1.2, 0.1, 0.18), x, y + ny * 0.05, 1.04);
      }
      for (const [y, face] of [[7, '+y'], [0, '-y']]) {
        for (const x of [-1, -10]) for (const z of [0.5, -0.5, -1.5]) dimple(add, M.yellowRim, M.yellowHole, x, y, z, face);
        add(M.yellowRim, brick(2.8, 0.03, 0.9), -5.5, y, -1.5);
      }
      add(M.dark, disc(0.92, 24), 0.006, 3.5, -0.3, 0, Q);                       // the speaker, under the centre button's end
      add(M.dark, brick(0.02, 0.9, 0.3), -11.004, 3.5, 0.55);                    // the USB socket, on top
      for (const [x, face] of [[0, '+x'], [-11, '-x']]) {
        for (const y of [1.5, 5.5]) for (const z of [1, 0, -1]) dimple(add, M.yellowRim, M.yellowHole, x, y, z, face);
      }
    });
    // A plug sticks out of the port on the hub's left end; the cable is flat, its width up and down there.
    const plugAt = (add, port) => add(M.plug, box(1.25, 0.9, 0.62, 0.12, 2), PORT_X - 0.6, PORT_Y[port], PORT_Z);
    const cables = [
      piece('cables', 'base', 7, [-4, 3, -3], [-6, 1, -2], (add) => {
        add(M.cable, ribbon([[-2.5, 2.2, -1.55, 1, 0, 0], [-3.8, 2.3, -1.45, 0, 1, 0], [-7.4, 2.4, 0.5], [-9.75, 3, 1.4, 0.6, 0.8, 0], [-10.15, 4.8, 3.4, 0, 1, 0], [-10.5, 6.2, 4.4], [PORT_X - 1.25, PORT_Y.C, PORT_Z]]));
        plugAt(add, 'C');
      }),
      piece('cables', 'base', 7, [-4, 6, 0], [-6, 3, 0], (add) => {
        add(M.cable, ribbon([[-3.2, 14.05, 0, 0, 0, 1], [-4.6, 13.3, 0.4], [-7.2, 12.35, 1.2, 0.3, 0.95, 0], [-9.4, 12.15, 2.4, 0.6, 0.8, 0], [-9.95, 11, 3.9, 0, 1, 0], [-10.2, 9.5, 4.45], [PORT_X - 1.25, PORT_Y.A, PORT_Z]]));
        plugAt(add, 'A');
      }),
    ];

    /* ---------- The rubbish: three shapes, each 3.2 tall, its foot at the origin ---------- */
    const gloss = (css, roughness) => new T.MeshStandardMaterial({ color: css, roughness, envMapIntensity: 0.5 });
    const ITEM = {
      7: { r: 0.88, body: lathe([[0, 0], [0.82, 0], [0.88, 0.08], [0.88, 1.9], [0.72, 2.35], [0.38, 2.7], [0.38, 2.85], [0, 2.85]], 28),
        cap: cyl(0.42, 0.35, 18).translate(0, 3.02, 0), mat: gloss(ITEMS[7].css, 0.25), capMat: M.white },
      6: { r: 0.98, body: lathe([[0, 0], [0.92, 0], [0.98, 0.08], [0.98, 2.25], [0.86, 2.45], [0.86, 2.8], [0, 2.8]], 28),
        cap: cyl(0.9, 0.4, 28).translate(0, 3, 0), mat: gloss(ITEMS[6].css, 0.12), capMat: M.grey },
      9: { r: 0.74, body: lathe([[0, 0], [0.7, 0], [0.74, 0.05], [0.74, 2.9], [0.7, 2.95], [0, 2.95]], 24),
        cap: cyl(0.26, 0.25, 14).translate(0, 3.07, 0), mat: gloss(ITEMS[9].css, 0.35), capMat: M.grey },
    };
    // The bins' floors in the colours they take, shown with the labels.
    const floor = (x0, z0, x1, z1) => flat(rrect(x0, -z1, x1, -z0, 0.4)).rotateX(-Q).translate(0, 1.03, 0);
    const [fx0, fz0, fx1, fz1] = BINS[0].box, [bx0, bz0, bx1, bz1] = BINS[1].box, mid = (bx0 + bx1) / 2;
    const cards = [
      { mat: card(ITEMS[9].css), geo: floor(fx0, fz0, fx1, fz1) },
      { mat: card(ITEMS[7].css), geo: floor(bx0, bz0, mid - 0.1, bz1) },
      { mat: card(ITEMS[6].css), geo: floor(mid + 0.1, bz0, bx1, bz1) },
    ];
    // A gloved hand that grips an item from above: the origin is the middle of the item's top.
    const capsule = (r, len) => solid(new T.CapsuleGeometry(r, len, 3, 8));
    const glove = mergeGeometries([box(2.3, 0.8, 2.2, 0.35, 3).translate(0, 0.75, 0),
      ...[-0.78, -0.26, 0.26, 0.78].map((x) => capsule(0.24, 1).translate(x, -0.1, 1.27)), capsule(0.27, 0.8).translate(0.2, 0, -1.3)]);
    const cuff = cyl(0.95, 3.2, 18).translate(0, 2.7, 0);

    /* ---------- Per-instance hub parts and the sensor's light share these ---------- */
    const quads = [], order = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const x = LED_X + (r - 2) * LED_PITCH, y = 3.5 + (c - 2) * LED_PITCH, s = LED_PITCH * 0.33, i = quads.length / 3;
      quads.push(x - s, y - s, 2.012, x + s, y - s, 2.012, x + s, y + s, 2.012, x - s, y + s, 2.012);
      order.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    const pill = (y0, y1) => extrude(rrect(-2.32, y0, -1.08, y1, 0.6), 0.12, 0.03, 4).translate(0, 0, 2).applyMatrix4(HUB_M);
    const arrow = (y, s) => { const a = new T.Shape(); a.moveTo(-1.95, y); a.lineTo(-1.45, y); a.lineTo(-1.7, y + s * 0.32); a.closePath(); return flat(a); };
    return {
      M, ITEM, cards, glove, cuff,
      pieces: [plate, wall, motor, platform, eye, rails, back, ends, hub, ...cables],
      ledPos: new T.Float32BufferAttribute(quads, 3).applyMatrix4(HUB_M), ledIndex: order,
      ledWindow: flat(rrect(LED_X - 2.3, 1.2, LED_X + 2.3, 5.8, 0.25)).translate(0, 0, 2.008).applyMatrix4(HUB_M),
      left: pill(0.9, 3.6), right: pill(3.4, 6.1),
      arrows: mergeGeometries([arrow(1.55, -1), arrow(5.45, 1)].map((g) => g.translate(0, 0, 2.123))).applyMatrix4(HUB_M),
      center: lathe([[1, 0], [0.99, 0.2], [0.86, 0.3], [0, 0.32]], 32).rotateX(Q).translate(-1.7, 3.5, 2).applyMatrix4(HUB_M),
      lightRing: ring(1.04, 1.22, 48).translate(-1.7, 3.5, 2.012).applyMatrix4(HUB_M),
      // the sensor's light: a bright window and a faint beam to the item
      ray: new T.CylinderGeometry(0.5, 0.8, 1.4, 20, 1, true).translate(0, -0.72, 0).applyMatrix4(EYE_M),
      rayMat: new T.MeshBasicMaterial({ color: '#fff0a8', transparent: true, opacity: 0.25, depthWrite: false, side: T.DoubleSide }),
      lens: disc(0.55, 20).rotateX(Q).translate(0, -0.01, 0).applyMatrix4(EYE_M),
      lensMat: new T.MeshBasicMaterial({ color: '#fffbe6' }),
    };
  }

  let KIT = null;
  // A steady pseudo-random number for the n-th of something: items in a bin lie a little askew, the same way every time.
  const jitter = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const BIN = Object.fromEntries(BINS.map((b) => [b.id, b]));
  // Which bin an item tipped off the platform falls into: the side that is down.
  const binAt = (deg) => (wrap(deg) > 0 ? 'front' : 'back');

  RA.createRobot = () => {
    const K = KIT || (KIT = buildKit());
    const group = new T.Group();
    const parts = {}, fade = {}, clones = {}, pieces = [];
    PARTS.forEach(({ id }) => { group.add((parts[id] = new T.Group())); fade[id] = 0; clones[id] = new Map(); });

    const mesh = (geo, mat, into) => {
      const m = new T.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = true;
      m.userData.base = mat;
      into.add(m);
      return m;
    };
    // Every piece sits in its own group and is moved as a whole: by its frame, by the build and by the exploded view.
    const byPart = {};
    K.pieces.forEach((p) => {
      const g = new T.Group();
      g.matrixAutoUpdate = false;
      p.meshes.forEach(({ geo, mat }) => mesh(geo, mat, g));
      parts[p.part].add(g);
      const pc = { stage: p.stage, frame: p.frame, from: new T.Vector3(...p.from), out: new T.Vector3(...p.out), group: g };
      pieces.push(pc);
      (byPart[p.part] = byPart[p.part] || []).push(pc);
    });
    parts.cables.traverse((o) => { if (o.isMesh && o.material === K.M.cable) o.receiveShadow = false; });   // a ribbon this thin only collects shadow acne

    // The hub's buttons, ring and LEDs belong to this instance.
    const hubGroup = byPart.hub[0].group;
    const hubButtons = { left: mesh(K.left, K.M.white, hubGroup), right: mesh(K.right, K.M.white, hubGroup), center: mesh(K.center, K.M.white, hubGroup) };
    mesh(K.arrows, K.M.greyRim, hubGroup);
    const lightMat = new T.MeshBasicMaterial({ color: RING_OFF });
    hubGroup.add(new T.Mesh(K.lightRing, lightMat));
    const ledGeo = new T.BufferGeometry();
    ledGeo.setAttribute('position', K.ledPos);
    ledGeo.setIndex(K.ledIndex);
    ledGeo.setAttribute('color', new T.BufferAttribute(new Float32Array(25 * 4 * 4), 4));
    const led = new T.Mesh(ledGeo, K.M.led);
    led.visible = false;
    led.renderOrder = 1;
    const ledWindow = new T.Mesh(K.ledWindow, K.M.ledWindow);
    ledWindow.visible = false;
    hubGroup.add(ledWindow, led);

    // The sensor's own light travels with the sensor.
    const light = new T.Group();
    light.add(new T.Mesh(K.ray, K.rayMat), new T.Mesh(K.lens, K.lensMat));
    light.visible = false;
    byPart.sensor[0].group.add(light);

    const cards = new T.Group();
    K.cards.forEach(({ geo, mat }) => { const m = new T.Mesh(geo, mat); m.receiveShadow = true; cards.add(m); });
    cards.visible = false;
    group.add(cards);

    // The hand is a visitor, not a part of the model: it never fades and never comes apart.
    const hand = new T.Group();
    hand.matrixAutoUpdate = false;
    for (const [geo, mat] of [[K.glove, K.M.glove], [K.cuff, K.M.cuff]]) { const m = new T.Mesh(geo, mat); m.castShadow = true; hand.add(m); }
    hand.visible = false;
    group.add(hand);

    // The items: one group each (body and cap), made when first needed.
    const items = [];
    let list = [], handT = 0;
    const LAST = STAGES.length - 1;

    let tilt = 0, exploded = 0, buildN = LAST, buildT = 1, focus = null;
    const F = { base: new T.Matrix4(), tray: new T.Matrix4() };
    const off = new T.Vector3(), m4 = new T.Matrix4(), m5 = new T.Matrix4();
    const p0 = new T.Vector3(), p1 = new T.Vector3(), q0 = new T.Quaternion(), q1 = new T.Quaternion(), one = new T.Vector3(1, 1, 1), sc = new T.Vector3();
    // Where the hand carries an item: from high over the platform (t 0) down onto it (t 1).
    const carry = (t, into) => into.makeTranslation(SEAT[0] + 0.3 * (1 - t), AXIS[1] + SEAT[1] + 8.5 * (1 - t), SEAT[2] + 0.4 * (1 - t));
    const onTray = (deg, into) => into.makeTranslation(...AXIS).multiply(m5.makeRotationX(wrap(deg) * DEG)).multiply(m5.makeTranslation(...SEAT));
    // An item in a bin lies on its side; past four a second layer starts.
    const rest = (b, into) => {
      const n = b.n || 0, [x, row] = SLOTS[n % SLOTS.length], seed = (b.bin === 'front' ? 17 : 41) + n, r = K.ITEM[b.c].r;
      into.makeTranslation(x + jitter(seed) * 0.3, 1 + r + Math.floor(n / SLOTS.length) * 1.8, ROW_Z[b.bin][row] + jitter(seed + 0.5) * 0.15);
      return into.multiply(m5.makeRotationY(jitter(seed + 0.7) * 0.25)).multiply(m5.makeRotationZ(Q)).multiply(m5.makeTranslation(0, -H / 2, 0));
    };
    const placeItems = () => {
      const show = buildN >= LAST && !exploded;
      for (let i = 0; i < Math.max(list.length, items.length); i++) {
        const b = list[i];
        if (!b) { items[i].visible = false; continue; }
        let g = items[i];
        if (!g || g.userData.c !== b.c) {
          if (g) parts.items.remove(g);
          g = items[i] = new T.Group();
          g.matrixAutoUpdate = false;
          g.userData.c = b.c;
          mesh(K.ITEM[b.c].body, K.ITEM[b.c].mat, g);
          mesh(K.ITEM[b.c].cap, K.ITEM[b.c].capMat, g);
          parts.items.add(g);
          if (fade.items) paint('items');
        }
        g.visible = show;
        if (b.at === 'hand') carry(clamp(b.t, 0, 1), m4);
        else if (b.at === 'tray') onTray(tilt, m4);
        else if (b.at === 'slide') {
          // off the platform as it stood when the item let go, down into its bin: slow at first, as things fall
          onTray(b.tilt, m4).decompose(p0, q0, sc);
          rest(b.to, m5).decompose(p1, q1, sc);
          const t = clamp(b.t, 0, 1);
          p0.set(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t * t, p0.z + (p1.z - p0.z) * Math.sqrt(t));
          m4.compose(p0, q0.slerp(q1, t), one);
        } else rest(b, m4);
        g.matrix.copy(m4);
      }
    };
    const placeHand = () => {
      hand.visible = handT > 0.001 && buildN >= LAST && !exploded;
      if (hand.visible) hand.matrix.copy(carry(handT, m4)).multiply(m5.makeTranslation(0, H, 0));
    };
    const pose = () => {
      F.tray.makeTranslation(...AXIS).multiply(m4.makeRotationX(wrap(tilt) * DEG));
      pieces.forEach((pc) => {
        pc.group.visible = pc.stage <= buildN;
        const fly = pc.stage === buildN ? 1 - smooth(buildT) : 0;
        off.copy(pc.from).multiplyScalar(fly).addScaledVector(pc.out, exploded);
        pc.group.matrix.copy(F[pc.frame]);
        if (off.lengthSq()) pc.group.matrix.premultiply(m4.makeTranslation(off.x, off.y, off.z));
      });
      placeItems();
      placeHand();
    };

    function paint(id) {
      const f = fade[id];
      parts[id].traverse((m) => {
        const base = m.userData.base;
        if (!base) return;
        if (!f) { m.material = base; return; }
        if (!clones[id].has(base)) clones[id].set(base, base.clone());      // private to this instance, so two models never fade each other
        m.material = clones[id].get(base);
        m.material.color.copy(base.color).lerp(PALE, f * 0.9);
      });
    }

    pose();
    group.updateMatrixWorld(true);
    return {
      group, parts, PARTS, PORTS, BINS, ITEMS, FACES, ORDER, STAGES, AXIS, SEAT, H, binAt, hubButtons, box: new T.Box3().setFromObject(group),
      // Motor C's position: 90 tips the platform forward, 270 (that is -90) backward.
      setTilt(deg) { deg = +deg || 0; if (deg !== tilt) { tilt = deg; pose(); } },
      // [{c, at: 'hand', t} | {c, at: 'tray'} | {c, at: 'slide', tilt, t, to} | {c, at: 'bin', bin, n}]
      setItems(next) { list = next || []; placeItems(); },
      // The hand over the platform: 0 is gone, 1 is down at the platform's seat.
      setHand(t) { handT = clamp(+t || 0, 0, 1); placeHand(); },
      setLabels(on) { cards.visible = !!on; },
      setSensorLight(on) { light.visible = !!on; },
      setMatrix(arr) {
        const c = ledGeo.attributes.color;
        let any = false;
        for (let i = 0; i < 25; i++) {
          const a = arr ? clamp(arr[i] || 0, 0, 100) / 100 : 0;
          any = any || a > 0;
          for (let k = 0; k < 4; k++) c.setXYZW(i * 4 + k, 1, 1, 1, a);
        }
        c.needsUpdate = true;
        led.visible = ledWindow.visible = any;
      },
      setCenterLight(css) { lightMat.color.set(css || RING_OFF); },
      highlight(id) { focus = id || null; },
      setExplode(t) { exploded = clamp(+t || 0, 0, 1); pose(); },
      setBuildStage(n, t) { buildN = Math.floor(clamp(+n || 0, 0, LAST)); buildT = clamp(t === undefined ? 1 : +t || 0, 0, 1); pose(); },
      update(dt) {
        PARTS.forEach(({ id }) => {
          const goal = focus && focus !== id ? 1 : 0;
          if (fade[id] === goal) return;
          const step = RA.reducedMotion ? 1 : (dt || 0) * 5;
          fade[id] = goal > fade[id] ? Math.min(goal, fade[id] + step) : Math.max(goal, fade[id] - step);
          paint(id);
        });
      },
    };
  };
  // The lesson and the simulator read these before any robot is built.
  Object.assign(RA.createRobot, { PARTS, PORTS, BINS, ITEMS, FACES, ORDER, STAGES, AXIS, SEAT, H, LENS, WALL_TOP, SLOTS, ROW_Z, binAt });
})();
