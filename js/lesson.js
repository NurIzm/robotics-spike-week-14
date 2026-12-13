// The lesson: separate collection, the sorter in 3D with one round of its work, motor C's three positions and the way it
// takes, the conditions inside «повторять всегда», the hub's screen, the model's program, the build stepper, a quiz. The
// experiments are plain 2D and need no WebGL. The two 3D stages are built on first sight and run only while on screen.
(function () {
  const RA = window.RA, T = THREE, { $, $$ } = RA;
  const live = !RA.reducedMotion;
  const DEG = Math.PI / 180;
  const BOT = RA.createRobot;          // the model's constants are on the factory too: PARTS, ITEMS, FACES, ORDER, STAGES
  const { ITEMS, FACES, ORDER } = BOT;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;   // a position as a signed angle, −180…179
  const turns = (deg) => ((Math.round(deg) % 360) + 360) % 360;      // a signed angle as a motor position, 0…359
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const COLOURS = [7, 6, 9];                                         // in the order of the model's program
  const tilt = (c) => (ITEMS[c].bin === 'front' ? 90 : 270);         // motor C's position that tips this item into its bin
  const TIP = 30;          // ° of tilt past which an item slides off, as in the simulator on the «Программа» screen (js/sim.js)
  const thing = (c) => `<use href="#les-thing-${c}"/>`;              // the drawings in src/views/lesson.html: bottom at y 18

  /* ---------- SPIKE-looking blocks as HTML; css/lesson.css draws them ---------- */
  const ico = (n) => `<svg class="blk__ico"><use href="#les-ico-${n}"/></svg>`;
  const pill = (t) => `<span class="blk__pill">${t}</span>`;
  const num = (v) => `<span class="blk__num">${v}</span>`;
  const WAYS = { shortest: 'самым коротким путём', clockwise: 'по часовой стрелке', counterclockwise: 'против часовой стрелки' };
  const goTo = (pos, way = 'shortest') => `<div class="blk blk--motor">${ico('motor')}${pill('C')}перейти<span class="blk__dd">${WAYS[way]}</span>в положение${num(pos)}</div>`;
  const wait = (sec) => `<div class="blk blk--ctrl">ждать${num(sec)}секунд</div>`;
  const image = (bits) => `<span class="blk__img">${[...bits].map((b) => `<i${b === '1' ? ' class="is-on"' : ''}></i>`).join('')}</span>`;
  const light = (face) => `<div class="blk blk--light">${ico('light')}включить${image(FACES[face])}</div>`;
  const dark = `<div class="blk blk--light">${ico('light')}отключить пиксели</div>`;
  const when = (c, inside) => `<div class="blk-c blk--ctrl" data-if="${c}"><div class="blk-c__bar">если<span class="blk blk--bool blk--sensor">${ico('colour')}${pill('A')}цвет`
    + `<span class="blk__pill blk__pill--col" style="--c:${ITEMS[c].css}"></span>?</span>, то</div><div class="blk-c__in">${inside}</div><div class="blk-c__bar blk-c__bar--end"></div></div>`;
  const forever = (inside) => `<div class="blk-c blk-c--loop blk--ctrl"><div class="blk-c__bar">повторять всегда</div><div class="blk-c__in">${inside}</div><div class="blk-c__bar blk-c__bar--end blk-c__bar--loop"></div></div>`;
  // One item's turn as the model's program takes it; `faces` adds the hub's picture.
  const sortOne = (c, faces) => when(c, wait(1) + (faces ? light(ITEMS[c].face) : '') + goTo(tilt(c)) + goTo(0) + (faces ? dark : ''));
  // The model's own program. Task 6's solution on the «Программа» screen is the same stack (js/programs.js).
  const PROGRAM = `<div class="blk blk--hat blk--event">${ico('play')}когда запускается подпрограмма</div>` + goTo(0) + forever(COLOURS.map((c) => sortOne(c, true)).join(''));

  /* ---------- Separate collection: twelve things in groups by material, or as the robot sorts them ---------- */
  // [colour code, size], mixed by hand.
  const THINGS = [[7, 1], [9, 0.8], [6, 0.9], [7, 0.8], [9, 1], [6, 1], [7, 0.9], [6, 0.8], [9, 0.9], [7, 1], [6, 0.9], [9, 0.8]];
  const SORTS = {
    mix: { say: 'В ведре 12 предметов вперемешку. Выбери, как их разложить.' },
    material: { groups: [['пластик', [7]], ['стекло', [6]], ['батарейки', [9]]],
      say: 'Получилось три группы. Пластик и стекло перерабатывают отдельно друг от друга. Батарейки сдают в отдельный контейнер.' },
    robot: { groups: [['назад, с улыбкой', [7, 6]], ['вперёд, с грустной рожицей', [9]]],
      say: 'У нашего робота два отсека. Бутылки и банки он отправляет назад: их можно переработать. Батарейки — вперёд, отдельно от всего.' },
  };
  function initSort(root) {
    const table = $('#les-sort-table', root), say = $('#les-sort-say', root);
    // Scaled about the bottom, so big and small things stand on one line.
    const draw = ([c, s]) => `<svg viewBox="-20 -20 40 40" aria-hidden="true"><g transform="translate(0 ${(18 * (1 - s)).toFixed(1)}) scale(${s})">${thing(c)}</g></svg>`;
    const show = (how) => {
      const by = SORTS[how];
      const groups = by.groups ? by.groups.map(([name, codes]) => [name, THINGS.filter((t) => codes.includes(t[0]))]) : [['', THINGS]];
      table.innerHTML = groups.map(([name, list]) => `<div class="les-sort__group">${name ? `<p>${name}: ${list.length}</p>` : ''}<div>${list.map(draw).join('')}</div></div>`).join('');
      say.textContent = by.say;
      $$('[data-sort]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.sort === how));
    };
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-sort]'); if (b) show(b.dataset.sort); });
    show('mix');
  }

  /* ---------- Motor C's positions: the model from the side, the way the motor takes, where the item falls ---------- */
  // Drawn after js/robot.js at 22 px a module, from the hub's side: the table at y 340, the divider (z 0) at x 330, the axle 9.5 up.
  const AXLE = [330, 131], SEAT = 11;          // px: the platform's top over the axle
  const SPEED = 200;       // °/s: the drawing turns about as fast as motor C at 75 %
  const SIZE = 1.45;       // the items' scale here
  const FALL = 0.5;        // s from the platform to the bin
  const HOLD = 4;          // items a bin shows before it is emptied
  function initPos(root) {
    const tray = $('#les-pos-tray', root), held = $('#les-pos-held', root), flying = $('#les-pos-flying', root), fallen = $('#les-pos-fallen', root);
    const arc = $('#les-pos-arc', root), note = $('#les-pos-note', root), blk = $('#les-pos-blk', root);
    let now = 0, from = 0, goal = 0, target = 0, way = 'shortest', raf = 0, last = 0, moving = false;
    let n = 0, item = ORDER[0], fly = null, fell = null, pause = 0;     // the item on the platform (null: empty), one in the air
    const bins = { front: [], back: [] };

    // An item lying in a bin: its bottom against the side it came from, the next one a layer higher.
    const lying = (side, k) => [side === 'front' ? 358 + (k % 2) * 22 : 304 - (k % 2) * 14, 316 - 32 * k, side === 'front' ? 90 : -90];
    const pose = (c, x, y, r) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${SIZE}) translate(0 -18)">${thing(c)}</g>`;
    const paintHeld = () => { held.innerHTML = item ? `<g transform="translate(0 ${-SEAT}) scale(${SIZE}) translate(0 -18)">${thing(item)}</g>` : ''; };
    const paintBins = () => { fallen.innerHTML = ['front', 'back'].flatMap((side) => bins[side].map((c, k) => pose(c, ...lying(side, k)))).join(''); };
    const R = 48;            // the path on the dial
    const pt = (a) => `${(R * Math.sin(a * DEG)).toFixed(1)} ${(-R * Math.cos(a * DEG)).toFixed(1)}`;
    const draw = () => {
      tray.setAttribute('transform', `rotate(${now.toFixed(1)})`);
      $('#les-pos-hand', root).setAttribute('transform', `rotate(${now.toFixed(1)})`);
      $('#les-pos-num', root).textContent = turns(now);
      const d = now - from;
      arc.setAttribute('d', Math.abs(d) < 1 ? '' : `M${pt(from)}A${R} ${R} 0 ${Math.abs(d) > 180 ? 1 : 0} ${d > 0 ? 1 : 0} ${pt(now)}`);
    };
    const say = () => {
      const d = Math.round(goal - from), to = turns(goal);
      if (!d) return to ? `Мотор уже в положении ${to}.` : 'Платформа уже лежит ровно: мотор в положении 0.';
      let text = `${d > 0 ? 'По часовой стрелке' : 'Против часовой стрелки'} от ${turns(from)} до ${to} мотор прошёл ${Math.abs(d)}°.`;
      if (fell) {
        const own = ITEMS[fell.c].bin;
        text += ` Платформа наклонилась ${fell.side === 'front' ? 'вперёд' : 'назад'}, и ${ITEMS[fell.c].what} упала в ${fell.side === 'front' ? 'передний' : 'задний'} отсек`
          + (own === fell.side ? '.' : `, а её место в ${own === 'front' ? 'переднем' : 'заднем'}.`);
      }
      if (Math.abs(d) > 180) text += ` Это длинный путь: самым коротким было бы ${360 - Math.abs(d)}°.`;
      if (!to) text += ' Платформа снова лежит ровно.';
      return text;
    };

    // Turns the platform by up to `deg`. Past TIP the item slides off towards the side that went down.
    const advance = (deg) => {
      now = Math.abs(goal - now) <= deg ? goal : now + Math.sign(goal - now) * deg;
      if (!item || Math.abs(wrap(now)) <= TIP) return;
      const side = wrap(now) > 0 ? 'front' : 'back', a = now * DEG;
      fly = { c: item, side, t: 0, r: wrap(now), x: AXLE[0] + SEAT * Math.sin(a), y: AXLE[1] - SEAT * Math.cos(a), k: bins[side].length % HOLD };
      fell = { c: item, side };
      item = null;
      paintHeld();
    };
    // Along a parabola, turning onto its side.
    const glide = (dt) => {
      fly.t = Math.min(1, fly.t + dt / FALL);
      const [x, y, r] = lying(fly.side, fly.k), t = fly.t;
      flying.innerHTML = pose(fly.c, fly.x + (x - fly.x) * t, fly.y + (y - fly.y) * t * t, fly.r + (r - fly.r) * t);
      if (t < 1) return;
      if (!fly.k) bins[fly.side].length = 0;     // a full bin was emptied
      bins[fly.side].push(fly.c);
      fly = null;
      flying.innerHTML = '';
      paintBins();
    };
    // The hand brings the next item once the platform lies level, still and empty.
    const refill = (dt) => {
      if (item || fly || now !== goal || Math.abs(wrap(now)) > 5) { pause = 0; return; }
      pause += dt;
      if (live && pause < 0.6) return;
      n += 1;
      item = ORDER[n % ORDER.length];
      paintHeld();
      note.textContent += ` Рука положила на платформу новый предмет: ${ITEMS[item].what}.`;
    };
    const arrive = () => { moving = false; note.textContent = say(); };
    const frame = (t) => {
      const dt = clamp((t - last) / 1000, 0, 0.05);
      last = t;
      if (now !== goal) advance(SPEED * dt);
      if (fly) glide(dt);
      if (moving && now === goal) arrive();
      refill(dt);
      draw();
      raf = now !== goal || fly || !item ? requestAnimationFrame(frame) : 0;
    };
    const paintBlock = () => {
      blk.innerHTML = goTo(target, way);
      blk.setAttribute('aria-label', `Блок: C перейти ${WAYS[way]} в положение ${target}.`);
      $$('[data-way]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.way === way));
    };
    const go = (pos) => {
      target = pos;
      paintBlock();
      const at = turns(now), cw = (((pos - at) % 360) + 360) % 360;
      from = now;
      goal = now + (way === 'clockwise' ? cw : way === 'counterclockwise' ? (cw ? cw - 360 : 0) : wrap(pos - at));
      fell = null;
      moving = true;
      $$('[data-pos]', root).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.pos === pos));
      if (!live) {
        while (now !== goal) advance(5);
        if (fly) glide(FALL);
        arrive();
        refill(0);
        draw();
        return;
      }
      note.textContent = `Мотор поворачивается ${goal > now ? 'по часовой стрелке' : goal < now ? 'против часовой стрелки' : ''}…`;
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    root.addEventListener('click', (e) => {
      const p = e.target.closest('[data-pos]'), w = e.target.closest('[data-way]');
      if (p) go(+p.dataset.pos);
      else if (w) { way = w.dataset.way; paintBlock(); }
    });
    paintHeld();
    paintBlock();
    draw();
    note.textContent = `На платформе лежит ${ITEMS[item].what}. Выбери путь и положение: куда она упадёт?`;
  }

  /* ---------- The conditions inside the loop: three questions about one item ---------- */
  function initIf(root) {
    const prog = $('#les-if-prog', root), picks = $('#les-if-picks', root);
    prog.innerHTML = forever(COLOURS.map((c) => sortOne(c, false)).join(''));
    picks.innerHTML = [...COLOURS, -1].map((c) => `<button type="button" data-item="${c}"><i${ITEMS[c] ? ` style="background:${ITEMS[c].css}"` : ''}></i>${ITEMS[c] ? ITEMS[c].what : 'ничего'}</button>`).join('');
    const pick = (c) => {
      const it = ITEMS[c];
      $$('[data-if]', prog).forEach((el) => el.classList.toggle('is-on', +el.dataset.if === c));
      $$('[data-item]', picks).forEach((el) => el.setAttribute('aria-pressed', +el.dataset.item === c));
      $('#les-if-say', root).textContent = it
        ? `Датчик отвечает «${it.name}». Два вопроса получают ответ «нет», один — «да»: платформа наклоняется ${it.bin === 'front' ? 'вперёд, в положение 90' : 'назад, в положение 270'}.`
        : 'Датчик отвечает «нет цвета». Все три вопроса получают ответ «нет», и цикл тут же начинает их сначала. Так сортировщик ждёт, пока на платформе что-нибудь появится.';
    };
    picks.addEventListener('click', (e) => { const el = e.target.closest('[data-item]'); if (el) pick(+el.dataset.item); });
    pick(COLOURS[0]);
  }

  /* ---------- The hub's screen: 25 lights to draw on ---------- */
  function initFace(root) {
    const grid = $('#les-face-grid', root), say = $('#les-face-say', root);
    grid.innerHTML = Array.from({ length: 25 }, (_, i) => `<button type="button" aria-pressed="false" aria-label="Ряд ${Math.floor(i / 5) + 1}, огонёк ${(i % 5) + 1}"></button>`).join('');
    const cells = $$('button', grid);
    $('#les-face-prog', root).innerHTML = light('smile') + dark;
    const paint = () => {
      const bits = cells.map((b) => (b.getAttribute('aria-pressed') === 'true' ? '1' : '0')).join(''), lit = bits.split('1').length - 1;
      say.textContent = bits === FACES.smile ? 'Это улыбка. Её программа показывает для бутылок и банок: их можно переработать.'
        : bits === FACES.sad ? 'Это грустная рожица: уголки рта опущены. Её программа показывает для батареек.'
        : !lit ? 'Экран погас, как после блока «отключить пиксели». Нажимай на клетки, чтобы зажечь огоньки.'
        : `Своя картинка из ${lit} ${lit % 10 === 1 && lit % 100 !== 11 ? 'огонька' : 'огоньков'}. Попробуй нарисовать грустную рожицу: глаза как у улыбки, а уголки рта вниз.`;
    };
    const set = (bits) => { cells.forEach((b, i) => b.setAttribute('aria-pressed', bits[i] === '1')); paint(); };
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
      paint();
    });
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-face]'); if (b) set(FACES[b.dataset.face] || ''); });
    set(FACES.smile);
  }

  /* ---------- 3D helpers ---------- */
  function shadowCatcher() {
    const m = new T.Mesh(new T.PlaneGeometry(240, 240), new T.ShadowMaterial({ opacity: 0.16 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = -0.02;
    m.receiveShadow = true;
    return m;
  }

  // A stage looking at the model from a direction [az, up]: az 0 is its front (+Z), a quarter turn is the viewer's right (+X).
  function botStage(el, [az, up]) {
    const dir = [Math.sin(az) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up)];
    const stage = RA.stage(el, { fov: 22, maxDpr: 1.5, camera: dir.map((v, i) => v * 100 + (i === 1 ? 4 : 0)), target: [0, 4, 0] });
    if (stage.controls) {
      stage.controls.enableZoom = false;      // the wheel must keep scrolling the page
      stage.renderer.domElement.style.touchAction = 'pan-y';
    }
    return stage;
  }

  // Keeps a box in view whatever the model looks like: the target glides to its centre, the camera keeps its direction.
  function fitter(stage, obj) {
    const box = new T.Box3(), one = new T.Box3(), mid = new T.Vector3(), d = new T.Vector3();
    const ax = [new T.Vector3(), new T.Vector3(), new T.Vector3()], corners = Array.from({ length: 8 }, () => new T.Vector3());
    const tan = Math.tan((stage.camera.fov * DEG) / 2);
    let snap = true;
    return {
      // Without a box: what is visible now (build stages, exploded view).
      measure(b) {
        if (b) box.copy(b);
        else {
          box.makeEmpty();
          obj.updateMatrixWorld(true);
          obj.traverseVisible((o) => { if (o.isMesh) box.union(one.setFromObject(o)); });
        }
        if (box.isEmpty()) return;
        box.getCenter(mid);
        corners.forEach((c, i) => c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(mid));
      },
      step(dt) {
        const c = stage.controls, cam = stage.camera;
        if (!c) return;
        const k = snap || !live ? 1 : 1 - Math.exp(-dt * 3);
        snap = false;
        d.copy(mid).sub(c.target).multiplyScalar(k);
        c.target.add(d);
        cam.position.add(d);
        // Every corner of the box must fit across and up the view; the corners nearer the camera need more room.
        cam.updateMatrixWorld();
        ax.forEach((a, i) => a.setFromMatrixColumn(cam.matrixWorld, i));
        let want = 0;
        corners.forEach((p) => {
          want = Math.max(want, Math.max(Math.abs(p.dot(ax[0])) / (tan * cam.aspect), Math.abs(p.dot(ax[1])) / tan) + p.dot(ax[2]));
        });
        const now = cam.position.distanceTo(c.target);
        cam.position.sub(c.target).setLength(now + (want * 1.08 - now) * k).add(c.target);
      },
    };
  }

  // Turns the camera round its target to a view [az, up], the short way round, until someone drags the model.
  function turner(stage) {
    const sph = new T.Spherical(), off = new T.Vector3(), c = stage.controls;
    let az = 0, polar = 0, turning = false;
    if (c) c.addEventListener('start', () => { turning = false; });   // a drag wins over the automatic turn
    return {
      to([a, up]) { az = a; polar = Math.PI / 2 - up; turning = true; },
      step(dt) {
        if (!turning || !c) return;
        sph.setFromVector3(off.copy(stage.camera.position).sub(c.target));   // theta is our az, phi is measured from straight up
        const k = live ? 1 - Math.exp(-dt * 3) : 1;
        const da = Math.atan2(Math.sin(az - sph.theta), Math.cos(az - sph.theta)), dp = polar - sph.phi;
        sph.theta += da * k;
        sph.phi += dp * k;
        if (Math.abs(da) + Math.abs(dp) < 0.01) turning = false;
        stage.camera.position.copy(c.target).add(off.setFromSpherical(sph));
      },
    };
  }

  /* ---------- Our robot: parts, ports and one round of its work ---------- */
  // Views [az, up]. COVER is where the start screen looks from; the others show a part from its best side.
  const COVER = [0.6, 0.5];
  const VIEW = { base: [0.5, 1.05], wall: [0.3, 0.3], motor: [-2.2, 0.45], platform: [1.3, 0.6], sensor: [-0.2, 0.6], frame: [2.6, 0.35],
    hub: [-0.6, 0.3], items: [1.05, 0.78], cables: [-0.8, 0.7] };
  const STEPS = ['Рука кладёт', 'Датчик видит', 'Рожица', 'Наклон', 'Обратно'];
  const WHAT = { 7: 'пластиковую бутылку', 6: 'стеклянную банку', 9: 'батарейку' };     // «кладёт что»

  // The buttons and the texts work from the start, also without WebGL; the 3D stage reads `sel` when it comes.
  function initBot(root) {
    const sel = { part: '', item: 0, step: 0, onPart() {} };
    const list = $('#les-parts', root), steps = $('#les-cycle-steps', root), name = $('#les-part-name', root), role = $('#les-part-role', root), all = role.textContent;
    list.innerHTML = [{ id: '', name: 'Вся модель' }, ...BOT.PARTS].map((p) => `<button type="button" data-part="${p.id}">${p.name}</button>`).join('');
    steps.innerHTML = STEPS.map((t, i) => `<li><button type="button" data-step="${i}"><b>${i + 1}</b>${t}</button></li>`).join('');
    const paint = () => {
      const p = BOT.PARTS.find((x) => x.id === sel.part), it = ITEMS[ORDER[sel.item]], front = it.bin === 'front';
      name.textContent = p ? p.name : 'Вся модель';
      role.textContent = p ? p.role : all;
      $$('[data-part]', list).forEach((el) => el.setAttribute('aria-pressed', el.dataset.part === sel.part));
      $$('[data-step]', steps).forEach((el, i) => { if (i === sel.step) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current'); });
      $('#les-cycle-say', root).textContent = [
        `Рука кладёт на платформу ${WHAT[ORDER[sel.item]]}. Платформа лежит ровно: мотор C в положении 0.`,
        `Датчик цвета отвечает «${it.name}». Программа ждёт 1 секунду, пока рука уберётся.`,
        front ? 'На экране хаба грустная рожица: батарейка — опасный мусор.' : 'На экране хаба улыбка: этот мусор можно переработать.',
        `Мотор C в положении ${tilt(ORDER[sel.item])}: платформа наклонилась ${front ? 'вперёд' : 'назад'}, и ${it.what} падает в ${front ? 'передний' : 'задний'} отсек.`,
        'Мотор C снова в положении 0, экран погас. Сортировщик ждёт следующий предмет.',
      ][sel.step];
    };
    const go = (s) => {
      if (s <= sel.step) sel.item = (sel.item + 1) % ORDER.length;      // time only runs forward: an earlier step is the next item's
      sel.step = s;
      paint();
    };
    root.addEventListener('click', (e) => {
      const part = e.target.closest('[data-part]'), step = e.target.closest('[data-step]');
      if (part) { sel.part = part.dataset.part; paint(); sel.onPart(); }
      else if (step) go(+step.dataset.step);
      else if (e.target.closest('#les-cycle-next')) go((sel.step + 1) % STEPS.length);
    });
    paint();
    return sel;
  }

  function makeBot(root, sel) {
    const stage = botStage($('#les-bot-stage', root), COVER);
    const r = BOT(), fit = fitter(stage, r.group), turn = turner(stage), play = RA.cycle.player(r), { TRIP, STOPS } = RA.cycle;
    r.setLabels(true);
    stage.scene.add(r.group, shadowCatcher());
    // The platform tips both ways: the camera keeps all of that in view.
    const box = new T.Box3();
    [-90, 0, 90].forEach((a) => { r.setTilt(a); r.group.updateMatrixWorld(true); box.union(new T.Box3().setFromObject(r.group)); });
    fit.measure(box);

    // Where the chosen step stands in the scripted loop of js/hero.js, in its seconds.
    const goal = () => sel.item * TRIP + STOPS[sel.step];
    let at = goal();
    play(at);
    sel.onPart = () => {
      r.highlight(sel.part || null);
      turn.to(VIEW[sel.part] || COVER);
    };
    sel.onPart();

    stage.frame((dt) => {
      const g = goal();
      // Forward at the model's own pace; after the last item the loop starts again at once.
      if (at !== g) { at = live && g > at ? Math.min(g, at + dt) : g; play(at); }
      turn.step(dt);
      fit.step(dt);
      r.update(dt);
    });
    return stage;
  }

  /* ---------- Build stepper ---------- */
  function makeBuild(root) {
    // The back wall is built from behind: that stage is shown from there.
    const FROM = COVER, SIDE = { 5: [2.6, 0.4] };
    const stage = botStage($('#les-build-stage', root), FROM);
    const r = BOT(), fit = fitter(stage, r.group), turn = turner(stage);
    r.setLabels(true);
    stage.scene.add(r.group, shadowCatcher());
    const S = r.STAGES, last = S.length - 1, plays = live && !!stage.renderer;
    const rail = $('#les-rail', root), prev = $('#les-stage-prev', root), next = $('#les-stage-next', root), explode = $('#les-explode', root);
    // One hole per instruction step: «шаги 1–6» is six holes.
    rail.innerHTML = S.map((s, i) => {
      const m = /(\d+)\D+(\d+)/.exec(s.steps), n = m ? m[2] - m[1] + 1 : 1;
      return `<li style="flex:${n} 1 0"><button type="button" data-stage="${i}" aria-label="Этап ${i + 1}: ${s.title}, ${s.steps}">${'<i></i>'.repeat(n)}</button><span>${m ? m[1] + '–' + m[2] : ''}</span></li>`;
    }).join('');
    const items = $$('li', rail);
    let n = 0, tween = 1, aim = FROM;

    const show = (i, animate) => {
      n = i;
      r.setBuildStage(n, 1);
      fit.measure();
      tween = animate && plays ? 0 : 1;
      r.setBuildStage(n, tween);
      const s = S[n];
      $('#les-stage-n', root).textContent = `Этап ${n + 1} из ${last + 1}.`;
      $('#les-stage-steps', root).textContent = `В инструкции: ${s.steps}`;
      $('#les-stage-title', root).textContent = s.title;
      $('#les-stage-text', root).textContent = s.text;
      $('#les-stage-parts', root).textContent = [].concat(s.parts).join(', ');
      items.forEach((li, k) => {
        li.classList.toggle('is-done', k < n);
        li.classList.toggle('is-now', k === n);
        if (k === n) li.firstChild.setAttribute('aria-current', 'step');
        else li.firstChild.removeAttribute('aria-current');
      });
      prev.disabled = n === 0;
      next.disabled = n === last;
    };
    const go = (i) => {
      explode.value = 0;
      r.setExplode(0);
      show(i, true);
      const want = SIDE[i] || FROM;
      if (want !== aim) turn.to((aim = want));     // only when the side changes: a model someone turned stays as it is
    };

    rail.addEventListener('click', (e) => { const b = e.target.closest('[data-stage]'); if (b) go(+b.dataset.stage); });
    prev.addEventListener('click', () => go(n - 1));
    next.addEventListener('click', () => go(n + 1));
    // Taking a model apart starts from the whole model.
    explode.addEventListener('input', () => {
      if (n !== last) show(last, false);
      r.setExplode(explode.value / 100);
      fit.measure();
    });
    show(0, false);

    stage.frame((dt) => {
      if (tween < 1) {
        tween = Math.min(1, tween + dt / 0.9);
        r.setBuildStage(n, tween);
      }
      turn.step(dt);
      fit.step(dt);
      r.update(dt);
    });
    return stage;
  }

  /* ---------- Quiz ---------- */
  const QUIZ = [
    { q: 'Что делает блок «повторять всегда»?', a: ['Повторяет блоки внутри без конца', 'Повторяет блоки 10 раз', 'Ждёт, пока датчик увидит цвет'], ok: 0,
      why: 'Всё, что внутри, выполняется снова и снова, пока программу не остановят. Так сортировщик ждёт каждый новый предмет.' },
    { q: 'Мотор C в положении 0. Куда наклонится платформа, если он поедет в положение 270 «самым коротким путём»?', a: ['Вперёд', 'Назад', 'Никуда: мотор сделает полный оборот'], ok: 1,
      why: 'От 0 до 270 самым коротким путём всего 90° против часовой стрелки. Платформа сразу наклоняется назад.' },
    { q: 'Зачем первым блоком внутри «если» стоит «ждать 1 секунд»?', a: ['Чтобы рука успела убраться', 'Чтобы датчик остыл', 'Чтобы мотор набрал скорость'], ok: 0,
      why: 'Датчик видит предмет сразу, а рука ещё над платформой. Пауза даёт руке убраться, и платформа её не задевает.' },
    { q: 'На платформе красная батарейка. Что покажет экран хаба?', a: ['Улыбку', 'Грустную рожицу', 'Ничего'], ok: 1,
      why: 'Батарейка — опасный мусор. Программа показывает грустную рожицу и наклоняет платформу вперёд.' },
    { q: 'Платформа пустая. Что делает программа?', a: ['Останавливается', 'Наклоняет платформу назад', 'Снова и снова спрашивает датчик'], ok: 2,
      why: 'Все три условия получают ответ «нет», и цикл тут же спрашивает датчик снова. Так он ждёт, пока на платформе появится предмет.' },
  ];
  const VERDICT = ['Вернись к уроку и попробуй ещё раз.', 'Вернись к уроку и попробуй ещё раз.', 'Неплохо. Вернись к разделам, где были ошибки, и попробуй ещё раз.', 'Хорошо. Осталось чуть-чуть.', 'Отлично, почти всё верно.', 'Отлично, всё верно.'];

  function initQuiz(root) {
    const box = $('#les-quiz-box', root), pins = $('#les-quiz-pins', root), lastLine = $('#les-quiz-last', root);
    let i = 0, marks = [];
    const paintPins = () => {
      pins.innerHTML = QUIZ.map((q, k) => `<i class="${k in marks ? (marks[k] ? 'is-right' : 'is-wrong') : k === i ? 'is-now' : ''}"></i>`).join('');
      pins.setAttribute('aria-label', `Верных ответов: ${marks.filter(Boolean).length} из ${QUIZ.length}`);
    };
    const paintLast = () => {
      const past = RA.store.get('lessonQuiz', null);
      lastLine.textContent = past && past.total === QUIZ.length && Number.isInteger(past.score) && VERDICT[past.score] ? `Прошлый результат: ${past.score} из ${past.total}` : '';
    };
    const ask = () => {
      const q = QUIZ[i];
      box.innerHTML = `<div class="les-quiz__ask"><p class="les-quiz__q">${q.q}</p><p class="les-quiz__why" aria-live="polite"></p><div class="les-quiz__foot"></div></div>
        <div class="les-opts">${q.a.map((a, k) => `<button type="button" class="les-opt" data-a="${k}">${a}</button>`).join('')}</div>`;
      paintLast();
      paintPins();
    };
    const answer = (k) => {
      const q = QUIZ[i], right = k === q.ok;
      marks[i] = right;
      $$('.les-opt', box).forEach((b, n) => {
        b.disabled = true;
        if (n === q.ok) b.classList.add('is-right');
        else if (n === k) b.classList.add('is-wrong');
      });
      $('.les-quiz__why', box).innerHTML = `<b>${right ? 'Верно.' : 'Не совсем.'}</b> ${q.why}`;
      $('.les-quiz__foot', box).innerHTML = `<button type="button" class="btn" data-next>${i < QUIZ.length - 1 ? 'Следующий вопрос' : 'Узнать результат'}</button>`;
      $('[data-next]', box).focus({ preventScroll: true });
      paintPins();
    };
    const finish = () => {
      const score = marks.filter(Boolean).length;
      RA.store.set('lessonQuiz', { score, total: QUIZ.length });
      RA.progress.mark('lesson');
      lastLine.textContent = '';
      box.innerHTML = `<div class="les-quiz__end"><p class="les-quiz__score">${score} из ${QUIZ.length}</p><p class="les-quiz__q">${VERDICT[score]}</p>
        <div class="les-quiz__foot"><a class="btn" href="#examples">Дальше: в жизни</a><button type="button" class="btn" data-again>Пройти ещё раз</button></div></div>`;
      paintPins();
    };
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.a) answer(+b.dataset.a);
      else if ('next' in b.dataset) { i += 1; if (i < QUIZ.length) ask(); else finish(); }
      else if ('again' in b.dataset) { i = 0; marks = []; ask(); }
    });
    ask();
  }

  /* ---------- View ---------- */
  let active = false;
  const syncs = [];

  // Builds its part on first sight of el, then runs it only while el is both on screen and in the current view.
  function watch(el, make) {
    let stage = null, seen = false;
    const sync = () => {
      if (seen && active && !stage) stage = make();
      if (!stage) return;
      if (seen && active) stage.start();
      else stage.stop();
    };
    // The top bar covers the first 64px, and a box that merely touches the edge still counts: hence 65.
    new IntersectionObserver((list) => { seen = list[list.length - 1].isIntersecting; sync(); }, { rootMargin: '-65px 0px 0px' }).observe(el);
    syncs.push(sync);
  }

  RA.view('lesson', {
    init(root) {
      $('#les-code-prog', root).innerHTML = PROGRAM;
      initSort(root);
      initPos(root);
      initFace(root);
      initIf(root);
      initQuiz(root);
      const sel = initBot(root);
      watch($('#les-bot-stage', root), () => makeBot(root, sel));
      watch($('#les-build-stage', root), () => makeBuild(root));
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-to]');
        if (b) $('#' + b.dataset.to).scrollIntoView({ behavior: live ? 'smooth' : 'auto' });
      });
    },
    enter() { active = true; syncs.forEach((s) => s()); },
    leave() { active = false; syncs.forEach((s) => s()); },
  });
})();
