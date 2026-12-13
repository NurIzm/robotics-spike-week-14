// The program view: blocks on the left, the sorter on the right, the six tasks on top.
(function () {
  const RA = window.RA;
  const { $, $$ } = RA;
  const { ITEMS, FACES } = RA.createRobot;

  /* ---------- Numbers the checks use ---------- */
  const HOME = 5;          // ° either side of position 0 that count as «платформа лежит ровно»
  const STUCK = 6;         // s an item may stand on the level platform before the check says the program does not see it
  const QUIET = 15;        // s without anything landing before the check stops the run and says why
  const AFTER = 3;         // s the check waits after the last item: then a program that never ends («повторять всегда») is stopped
  const comma = (v, d = 1) => v.toFixed(d).replace('.', ',');
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const THING = { 7: 'бутылка', 6: 'банка', 9: 'батарейка' };
  const NAMED = { 7: 'жёлтая бутылка', 6: 'зелёная банка', 9: 'красная батарейка' };
  const pieces = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'предмет' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? 'предмета' : 'предметов'}`;
  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; }
    return a;
  };
  // Task 6: six to eight items, at least two of each kind.
  const deal = () => shuffle([7, 7, 6, 6, 9, 9, ...shuffle([7, 6, 9]).slice(0, Math.floor(Math.random() * 3))]);

  // `items` before every run: the first stands on the platform, the hand brings the rest. `faces`: the task checks the screen.
  const TASKS = [
    { title: 'Наклон', items: () => [9],
      goal: 'На платформе лежит красная батарейка, её место в переднем отсеке. Наклони платформу вперёд, чтобы батарейка упала, и верни платформу ровно.',
      hint: 'Вперёд платформу наклоняет положение 90. Возьми в «Моторах» блок «C перейти самым коротким путём в положение …» и поставь 90, а после него такой же блок с 0.',
      ready: 'Нажми запуск и смотри на платформу.',
      done: 'Батарейка в переднем отсеке, платформа снова лежит ровно. Положение 90 наклоняет платформу вперёд, положение 0 возвращает её.' },
    { title: 'Короткий путь', items: () => [7],
      goal: 'Жёлтая бутылка — пластик, её место в заднем отсеке. Назад платформу наклоняет положение 270. Почему же бутылка падает вперёд? Исправь программу.',
      hint: 'Посмотри на направление во втором блоке мотора. По часовой стрелке мотор едет от 0 к 270 через 90, то есть сначала наклоняет платформу вперёд. Выбери «самым коротким путём»: тогда мотор повернёт назад, всего на четверть оборота.',
      ready: 'Нажми запуск и смотри, куда наклонится платформа.',
      done: 'Бутылка в заднем отсеке. Самым коротким путём мотор едет от 0 к 270 назад, на четверть оборота, а не на три четверти через «вперёд».' },
    { title: 'Подожди руку', items: () => [6, 6, 6],
      goal: 'Рука кладёт на платформу зелёные банки, по одной. Каждую нужно сбросить в задний отсек, но только когда банка уже лежит на платформе, а рука успела убраться.',
      hint: '«Если» проверяет датчик один раз. Чтобы сортировщик проверял снова и снова, положи «если» внутрь «повторять всегда» из «Управления». А чтобы платформа не задела руку, первым блоком внутри «если» поставь «ждать 1 секунд».',
      ready: 'Нажми запуск. Первая банка уже лежит на платформе, ещё две принесёт рука.',
      done: 'Все банки в заднем отсеке, и рука цела. «Повторять всегда» снова и снова спрашивает датчик, а пауза в 1 секунду даёт руке убраться.' },
    { title: 'Улыбка', items: () => shuffle([7, 7, 6, 6]), faces: true,
      goal: 'Теперь рука приносит жёлтые бутылки и зелёные банки, их место в заднем отсеке. Пока предмет падает, на экране хаба должна гореть улыбка, а потом экран гаснет.',
      hint: 'Для банок нужно второе «если» с условием «A цвет зелёный?». В каждом «если» после паузы поставь «включить» с улыбкой из раздела «Подсветка», а в конце, после возврата платформы, «отключить пиксели». Готовое «если» можно скопировать: правая кнопка мыши, «Дублировать».',
      ready: 'Нажми запуск. Предметы каждый раз приходят в новом порядке.',
      done: 'Бутылки и банки в заднем отсеке, и каждая падала с улыбкой. Экран показывает, что решила программа.' },
    { title: 'Батарейки', items: () => shuffle([7, 9, 7, 9]), faces: true,
      goal: 'Рука приносит жёлтые бутылки и красные батарейки. Батарейки — опасный мусор, их собирают отдельно: в передний отсек, а на экране грустная рожица. Бутылки, как и раньше, назад с улыбкой.',
      hint: 'Добавь «если» с условием «A цвет красный?»: внутри пауза, «включить» с грустной рожицей, наклон в положение 90, возврат в 0 и «отключить пиксели». Чтобы нарисовать рожицу, нажми на картинку в блоке «включить» и щёлкай по клеткам: рот должен смотреть уголками вниз.',
      ready: 'Нажми запуск. Предметы каждый раз приходят в новом порядке.',
      done: 'Бутылки сзади с улыбкой, батарейки спереди с грустной рожицей. Два условия ведут предметы в разные отсеки.' },
    { title: 'Сортировщик мусора', items: deal, faces: true,
      goal: 'Последняя проверка: рука приносит всё вперемешку — бутылки, банки и батарейки. Собери программу сортировщика целиком: каждому цвету свой отсек и своя рожица.',
      hint: 'Внутри «повторять всегда» нужны три «если»: для жёлтого, зелёного и красного. Жёлтый и зелёный: пауза 1 секунда, улыбка, положение 270, положение 0, экран выключить. Красный: то же, но с грустной рожицей и положением 90.',
      ready: 'Нажми запуск. Рука принесёт от 6 до 8 предметов.',
      done: 'Весь мусор разложен по отсекам. Это программа из инструкции к модели: «повторять всегда», три условия и рожица на экране для каждого цвета.' },
  ];
  const program = (i, kind) => ((RA.PROGRAMS || [])[i] || {})[kind] || '<xml></xml>';
  const key = (i) => 'program.xml.' + i;

  let root, sim, bl, vm, split;
  let task = 0, watch = {};

  const show = (sel, v) => {
    const el = $(sel), text = String(v).replace('-', '−');
    if (el.textContent !== text) el.textContent = text;
  };
  const say = (text, kind) => {
    const s = $('#task-status');
    s.textContent = text;
    s.dataset.kind = kind || '';
  };
  const warn = (text) => { say(text, 'warn'); RA.toast(text, 'warn'); };

  const paintTabs = () => {
    const done = RA.store.get('program.tasks', {});
    $$('.tasks__tab').forEach((b, i) => {
      b.setAttribute('aria-pressed', i === task);
      b.classList.toggle('is-done', !!done[i]);
    });
  };
  const solved = (i, text) => {
    say(text, 'ok');
    RA.toast(text, 'ok');
    const done = RA.store.get('program.tasks', {});
    if (done[i]) return;
    done[i] = true;
    RA.store.set('program.tasks', done);
    paintTabs();
    if (TASKS.every((t, n) => done[n])) RA.progress.mark('program');
  };

  /* ---------- The check: every task watches one run from its start ---------- */
  const load = () => sim.load(TASKS[task].items());
  const newRound = () => {
    watch = { ran: false };
    say(TASKS[task].ready);
  };
  const end = (text) => { watch.done = true; vm.stop(); warn(text); };
  const asks = (code) => bl.save().includes(`sensing_color-selector">${code}<`);
  // Why an item lies in the wrong bin.
  const slip = (b) => {
    const want = ITEMS[b.c].bin, round = want === 'back' && bl.save().includes('<field name="DIRECTION">clockwise</field>');
    return `${cap(NAMED[b.c])} упала в ${b.bin === 'front' ? 'передний' : 'задний'} отсек, а её место в ${want === 'front' ? 'переднем' : 'заднем'}. `
      + (round ? 'По часовой стрелке мотор едет к 270 через 90 и сначала наклоняет платформу вперёд: выбери «самым коротким путём».'
        : want === 'front' ? 'Вперёд платформу наклоняет положение 90.' : 'Назад платформу наклоняет положение 270.');
  };
  // What the screen should have shown while the item fell, or null when it did.
  const wrongFace = (b) => {
    const lit = b.face.includes('1'), what = cap(THING[b.c]);
    if (ITEMS[b.c].face === 'smile') {
      if (b.face === FACES.smile) return null;
      return lit ? `${what} упала, а на экране была не улыбка. Для бутылок и банок нужна улыбка: эта картинка стоит в блоке «включить» с самого начала.`
        : `${what} упала, а экран был пустым. Перед наклоном включи улыбку: блок «включить» в разделе «Подсветка».`;
    }
    if (lit && b.face !== FACES.smile) return null;
    return lit ? 'Батарейка упала с улыбкой на экране. Для батареек нарисуй грустную рожицу: нажми на картинку в блоке «включить» и щёлкай по клеткам.'
      : 'Батарейка упала, а экран был пустым. Перед наклоном включи грустную рожицу.';
  };
  // Every item lies in its bin. The platform must lie level and, where faces count, the screen must be dark again.
  const finish = () => {
    watch.done = true;
    const lit = sim.screen.includes('1'), level = Math.abs(sim.tilt) <= HOME;
    if (vm.running) vm.stop();
    if (!level) return warn(`Все предметы на месте, но платформа не вернулась ровно: мотор стоит в положении ${sim.hw.motors.C.position}. После наклона поставь «C перейти самым коротким путём в положение 0».`);
    if (TASKS[task].faces && lit) return warn('Все предметы на месте, но на экране осталась рожица. После возврата платформы выключи экран блоком «отключить пиксели».');
    solved(task, TASKS[task].done);
  };
  const check = (r) => {
    const n = r.landed.length, t = TASKS[task];
    // The platform hit the hand: the run ends at once.
    if (r.bumps) return end(r.reach ? 'Платформа наклонилась, когда рука несла предмет. Наклоняй платформу, только когда датчик видит предмет на ней.'
      : 'Платформа задела руку: она наклонилась, пока рука ещё не убралась. Когда датчик увидел предмет, подожди 1 секунду и только потом наклоняй.');
    // An item in the wrong bin, or with the wrong face on the screen, ends the run too.
    if (n > (watch.n || 0)) {
      watch.n = n;
      watch.at = r.time;
      const bad = r.landed.find((b) => ITEMS[b.c].bin !== b.bin);
      if (bad) return end(slip(bad));
      const face = t.faces && r.landed.map(wrongFace).find(Boolean);
      if (face) return end(face);
    }
    if (t.faces && r.stale) return end('Рука положила новый предмет, а на экране ещё старая рожица. Когда платформа вернулась в 0, выключи экран блоком «отключить пиксели».');
    if (r.empty > 1) return end('Платформа наклоняется, хотя на ней ничего нет. Наклоняй её, только когда датчик видит предмет: положи блоки мотора внутрь «если».');
    const all = n === r.total;
    if (vm.running || !sim.still) {
      const since = r.time - (watch.at || 0);
      if (all && since > AFTER) return finish();
      if (all) return;
      // An item stands on the level platform, still, and the program does nothing about it.
      const c = sim.sensor.color;
      watch.seen = c >= 0 && !r.busy && sim.still ? watch.seen || r.time : 0;
      if (watch.seen && r.time - watch.seen > STUCK) {
        return end(`${cap(NAMED[c])} стоит на платформе уже ${STUCK} секунд, а сортировщик её не сбрасывает. ` + (asks(c)
          ? `Условие «A цвет ${ITEMS[c].name}?» в программе есть: проверь, что оно стоит внутри «повторять всегда» и что внутри него есть наклон платформы.`
          : `В программе нет условия «A цвет ${ITEMS[c].name}?».`));
      }
      if (since > QUIET && !vm.busy) return vm.stop();     // only a «когда …» hat still waits: the lines below say what is missing
      if (since > QUIET) {
        return end(Math.abs(sim.tilt) > HOME ? 'Платформа не вернулась ровно, и рука не может положить следующий предмет. После наклона верни платформу в положение 0.'
          : `Уже ${QUIET} секунд ничего не падает. Проверь, что блоки мотора стоят внутри условий, а в условиях выбран порт A.`);
      }
      return;
    }
    if (all) return finish();
    watch.done = true;
    if (!r.top.C) return warn('Программа закончилась, а платформа не двигалась. Проверь: блоки прицеплены к блоку «когда запускается подпрограмма», в блоках мотора выбран порт C.');
    if (!n) return warn(`Программа закончилась, а ${NAMED[r.landedNot] || 'предмет'} осталась на платформе: ` + (r.peak < 1 ? 'платформа не наклонялась.'
      : `платформа наклонилась только на ${Math.round(r.peak)}°, а предмет соскальзывает, когда наклон больше ${sim.TIP}°.`) + ' Вперёд платформу наклоняет положение 90, назад 270.');
    warn(`Программа закончилась, а рука несёт ещё ${pieces(r.left)}. «Если» проверяет датчик один раз, когда до него дошла очередь. Чтобы сортировщик ждал каждый предмет, положи условия внутрь «повторять всегда».`);
  };

  /* ---------- Every frame: the readouts and the check ---------- */
  let lastCss = null;
  const tick = () => {
    const m = sim.hw.motors.C;
    show('#read-C-angle', m.position);
    show('#read-C-speed', m.speedPct);
    const s = sim.sensor, r = sim.run;
    show('#lens-color', s.name);
    if (s.css !== lastCss) { lastCss = s.css; $('#lens-swatch').style.background = s.css; }
    // Once every item is down the panel names the same time as the verdict: the last landing.
    show('#run-time', comma(r.total && r.landed.length === r.total ? r.landed[r.total - 1].time : r.time));
    show('#run-left', r.left);
    show('#run-right', r.right);
    show('#run-wrong', r.wrong);
    if (watch.ran && !watch.done) check(r);
  };

  /* ---------- Running ---------- */
  // Every run starts afresh: the platform level at 0, the first item on it, the hand ready with the rest.
  const play = () => {
    sim.hw.sound.unlock();
    vm.stop();
    load();
    sim.beginRun();
    say('Программа работает.');     // not the last run's verdict, and not «Нажми запуск» over a program that already runs
    vm.start();
  };
  // Stopped by hand, the program did not come to its own end, so the check gives no verdict. One exception: every item already
  // lies in its bin; then the check goes on and judges the run.
  const cut = () => {
    const r = sim.run;
    if (vm.running && !watch.done && r.landed.length < r.total) { watch.done = true; say('Программа остановлена. Нажми запуск, чтобы начать сначала.'); }
    vm.stop();
  };
  const startStop = () => { if (vm.running) cut(); else play(); };
  const onRun = (running) => {
    root.classList.toggle('is-running', running);
    if (running) watch = { ran: true };
    else sim.endRun();
  };

  const leds = [];
  const onHw = (e) => {
    vm.dispatch(e);
    if (e.type === 'center') startStop();
    if (e.type === 'display') e.px.forEach((v, i) => { leds[i].style.opacity = v / 100; });
    if (e.type === 'light') $('#hub-center').style.setProperty('--light', e.css);
    if (e.type === 'button') $('#hub-' + e.side).classList.toggle('is-pressed', e.state === 'pressed');
  };

  /* ---------- Tasks: each has its own program ---------- */
  const loadProgram = (i) => {
    const starter = program(i, 'starter'), kept = RA.store.get(key(i), null);
    try { bl.load(typeof kept === 'string' && kept ? kept : starter); } catch (e) { bl.load(starter); }
  };
  const select = (i, first) => {
    if (!first) RA.store.set(key(task), bl.save());
    vm.stop();
    task = i;
    RA.store.set('program.task', i);
    const t = TASKS[i];
    $('#task-goal').textContent = t.goal;
    $('#task-hint').textContent = t.hint;
    $('#task-hint').hidden = true;
    $('#task-hint-btn').setAttribute('aria-expanded', 'false');
    paintTabs();
    load();
    loadProgram(i);
    newRound();
  };

  const setSplit = (pct) => {
    // The left panel keeps room beside the palette for the tools and the run buttons.
    const w = root.clientWidth, min = ((bl.workspace.getMetrics().absoluteLeft + 345) / w) * 100, max = 100 - (320 / w) * 100;
    pct = Math.min(max, Math.max(min, pct));
    root.style.setProperty('--split', pct + '%');
    // A window narrowed after loading keeps its wide palette, and both limits cannot hold: the tools then move above the run buttons.
    root.classList.toggle('is-tight', min > max);
    return pct;
  };
  const fitSplit = () => setSplit(RA.store.get('program.split', 0) || 58);      // 58 is the stylesheet's own value

  const build = () => {
    const tabs = $('#task-tabs');
    TASKS.forEach((t, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tasks__tab';
      b.innerHTML = '<span class="tasks__pin" aria-hidden="true"></span><span class="tasks__name"></span>';
      b.lastChild.textContent = t.title;
      b.onclick = () => { if (i !== task) select(i); };
      tabs.append(b);
    });
    const box = $('#hub-leds');
    for (let i = 0; i < 25; i++) leds.push(box.appendChild(document.createElement('i')));
  };

  const wire = () => {
    $('#task-hint-btn').onclick = (e) => {
      const hint = $('#task-hint');
      hint.hidden = !hint.hidden;
      e.currentTarget.setAttribute('aria-expanded', !hint.hidden);
    };
    $('#task-solution').onclick = () => {
      Blockly.confirm('Заменить твою программу готовым решением? Твои блоки пропадут.', (ok) => {
        if (!ok) return;
        cut();
        bl.load(program(task, 'solution'));
        say('Решение загружено. Нажми запуск и проверь.');
      });
    };
    $('#task-restart').onclick = () => {
      Blockly.confirm('Начать заново? Вернутся стартовые программы всех заданий. Отметки и результат теста сотрутся.', (ok) => {
        if (!ok) return;
        RA.store.remove(['done', 'program.tasks', 'program.task', 'lessonQuiz', 'examples.seen', ...TASKS.map((t, i) => key(i))]);
        location.reload();
      });
    };

    $('#prog-play').onclick = play;
    $('#prog-stop').onclick = cut;
    $('#hub-center').onclick = startStop;
    $('#prog-home').onclick = () => { vm.stop(); load(); newRound(); };

    $('#prog-tools').onclick = (e) => {
      const b = e.target.closest('[data-tool]'), ws = bl.workspace;
      if (!b) return;
      ({ fit: () => { ws.zoomToFit(); ws.setScale(ws.scale * 0.75); ws.scrollCenter(); }, out: () => ws.zoomCenter(-1), in: () => ws.zoomCenter(1), undo: () => ws.undo(false), redo: () => ws.undo(true) })[b.dataset.tool]();
    };
    ['left', 'right'].forEach((side) => {
      const b = $('#hub-' + side);
      b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); sim.press(side, true); });
      // blur: a key held down while the focus moves away gets no keyup here, and the button would stay pressed for the program
      ['pointerup', 'pointercancel', 'blur'].forEach((n) => b.addEventListener(n, () => sim.press(side, false)));
      b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) sim.press(side, true); });
      b.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') sim.press(side, false); });
    });

    split = $('#prog-split');
    split.addEventListener('pointerdown', (e) => {
      split.setPointerCapture(e.pointerId);
      split.classList.add('is-moving');
    });
    split.addEventListener('pointermove', (e) => {
      if (!split.classList.contains('is-moving')) return;
      const r = root.getBoundingClientRect();
      RA.store.set('program.split', setSplit(((e.clientX - r.left) / r.width) * 100));
    });
    ['pointerup', 'pointercancel'].forEach((n) => split.addEventListener(n, () => split.classList.remove('is-moving')));
    split.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const now = parseFloat(root.style.getPropertyValue('--split')) || 58;
      RA.store.set('program.split', setSplit(now + (e.key === 'ArrowLeft' ? -2 : 2)));
    });
  };

  RA.view('program', {
    init(el) {
      root = $('#prog', el);
      sim = RA.createSim($('#prog-stage'));
      build();
      const saved = RA.store.get('program.split', 0);
      if (saved) root.style.setProperty('--split', saved + '%');
      const host = $('#prog-blockly');
      bl = RA.createBlocks(host, { onChange: () => RA.store.set(key(task), bl.save()) });
      root.style.setProperty('--palette', bl.workspace.getMetrics().absoluteLeft + 'px');
      new ResizeObserver(() => { if (RA.current === 'program') Blockly.svgResize(bl.workspace); }).observe(host);
      vm = RA.createVM(bl.workspace, sim.hw, { onState: onRun });
      sim.hw.onEvent(onHw);
      sim.onTick = tick;
      wire();
      // Blockly's own resize handler ran first and sized the workspace to the panel as it was before the split was fitted.
      addEventListener('resize', () => { if (RA.current === 'program') { fitSplit(); Blockly.svgResize(bl.workspace); } });
      const at = RA.store.get('program.task', 0);
      select(Number.isInteger(at) && at >= 0 ? Math.min(at, TASKS.length - 1) : 0, true);
      // QA and the console reach the live objects here.
      RA.program = { sim, bl, vm, select, play, TASKS, get task() { return task; }, get watch() { return watch; } };
    },
    enter() {
      fitSplit();
      Blockly.svgResize(bl.workspace);
      sim.start();
    },
    leave() {
      cut();
      sim.stop();
      Blockly.hideChaff();
      Blockly.DropDownDiv.hideWithoutAnimation();
      // Delete on another view must not eat the block that was last selected here.
      if (Blockly.selected) Blockly.selected.unselect();
    },
  });
})();
