// "В жизни": one shared stage, four stories from RA.SCENES swapped inside it, a caption timeline read from the same phase table.
// The stories: machines that sort, each by another property: bar code and shape, address, kind of plastic, steel or not.
(function () {
  const RA = window.RA, $ = RA.$;
  const FADE = 0.35; // shortcut: a dip to the background hides the reset at the loop point, make each loop seamless if the dip ever distracts
  const LEVELS = ['Ручное', 'Программа', 'Автономия'];
  const ease = (x) => x * x * x * (x * (6 * x - 15) + 10);
  const at = (list, t) => { // last entry that has started by time t
    let i = list.length - 1;
    while (i && t < list[i].t0) i--;
    return i;
  };
  // The verified facts of each story, merged into RA.SCENES (motion and captions, scenes.js) by id. Sources above each story.
  // `how` is shown as «Признак», `sensors` as «Чем видит», `tag` beside the title in the list, `grip` on the stage.
  const FACTS = {
    // Near-infrared sorter of a recycling plant.
    // https://www.recoup.org/wp-content/uploads/2024/03/MRF-Processes-Case-Study-1.3.pdf (RECOUP, 2024) : collected packaging goes to a materials recovery
    //   facility; the infrared unit sits above the belt, the light a pack reflects is a signature of its material (PE, PP, PET, paper…); a unit is set
    //   to one polymer and the pack it finds is thrown out by air jets; it cannot tell colours, and it cannot detect dark or black plastic
    // https://www.fraunhofer.de/en/press/research-news/2016/June/sorting-black-plastics-according-to-type.html : the soot in black plastic absorbs the signal
    plastic: {
      title: 'Пластик', tag: 'инфракрасный свет', grip: 'По материалу',
      where: 'Мусоросортировочный завод. Сюда привозят упаковку, собранную для переработки.',
      does: 'Отделяет один вид пластика от остальных: нужную упаковку сдувает струя воздуха.',
      how: 'Материал: из какого пластика сделана вещь. Цвета такой датчик не различает.',
      sensors: 'Инфракрасный датчик над лентой. Он светит на упаковку и ловит отражённый свет: каждый пластик отражает по-своему. Чёрный пластик свет почти не отражает, и датчик его не видит.',
      level: 2, auto: 'Люди задают, какой пластик искать. Дальше машина сама находит его на ленте и сдувает.',
      common: 'Наш датчик цвета тоже светит на предмет и ловит отражённый свет. Он узнаёт цвет, а этот датчик узнаёт материал. И потоков тоже два: нужный мусор в одну сторону, остальное в другую.',
    },
    // Tilt-tray sorter of a parcel centre.
    // https://www.mmh.com/article/equipment_101_sortation_equipment/Equipment_Report (Modern Materials Handling, 2011) : a looped track with carriages; each
    //   holds a tray that tilts so that gravity takes the item onto a chute; a fixed bar code scanner identifies every item; up to 27 000 cartons an hour
    // https://en.wikipedia.org/wiki/Tilt_tray_sorter : one item per tray, the tray is tilted to slide it into the chute of its destination
    // https://en.wikipedia.org/wiki/Cross_belt_sorter : such loop sorters work in e-commerce and postal services and sort thousands of items an hour;
    //   the item is identified (bar code and others) to find its discharge point
    parcels: {
      title: 'Посылки', tag: 'сканер', grip: 'По адресу',
      where: 'Сортировочный центр почты или службы доставки.',
      does: 'Развозит посылки по желобам: у каждого направления свой. У нужного жёлоба лоток с посылкой наклоняется, и она съезжает.',
      how: 'Адрес: куда посылке ехать. Машина узнаёт это по штрихкоду на наклейке.',
      sensors: 'Сканер штрихкода. Он читает код, и компьютер выбирает жёлоб.',
      level: 2, auto: 'Прочитать код, выбрать жёлоб и наклонить лоток машина успевает сама. Так она раскладывает тысячи посылок в час.',
      common: 'Тот же приём, что у нашей платформы: лоток наклоняется, и предмет съезжает в свой жёлоб. Только наш робот смотрит на цвет, а эта машина читает штрихкод.',
    },
    // Reverse vending machine.
    // https://tomra.com/reverse-vending/media-center/feature-articles/reverse-vending-101-a-beginners-guide : you put a container in and get the deposit
    //   back; the machine identifies it by its bar code, shape and material; bottles and cans are compacted and kept by type
    // https://www.tomra.com/reverse-vending/media-center/feature-articles/inside-reverse-vending-machines : cameras read the code and the shape; bins for
    //   each material; only containers of the local deposit system are accepted
    // https://en.wikipedia.org/wiki/Reverse_vending_machine : one container at a time; it turns and is scanned; approved ones are crushed and sorted by material
    // https://ru.wikipedia.org/wiki/Фандомат : the Russian word; a container of the wrong material goes back to the user
    bottles: {
      title: 'Бутылки и банки', tag: 'камеры', grip: 'Штрихкод, форма, материал',
      where: 'Автомат в магазине, его называют фандоматом. Он стоит там, где за пустую бутылку или банку возвращают деньги.',
      does: 'Принимает бутылки и банки по одной. Подходящие сжимает и раскладывает по материалам, чужую упаковку отдаёт обратно.',
      how: 'Сразу три: штрихкод, форма и материал.',
      sensors: 'Камеры. Бутылка поворачивается, а они читают штрихкод и видят её форму.',
      level: 2, auto: 'Бутылки по одной подаёт человек. А принять бутылку или вернуть и в какой бак положить, автомат решает сам.',
      common: 'Как наш сортировщик, получает предметы по одному из рук человека: узнаёт каждый и отправляет в свой бак. Но признаков здесь три, а у нас один: цвет.',
    },
    // Overhead magnet of a recycling plant.
    // https://en.wikipedia.org/wiki/Materials_recovery_facility : metal is separated from plastics and glass first with electromagnets, which remove
    //   ferrous metals; non-ferrous metals like aluminium are then removed with eddy current separators
    // https://en.wikipedia.org/wiki/Magnetic_separation : overhead magnets, magnetic pulleys and magnetic drums are the methods of the recycling industry
    // `level: -1` lights no rung of the ladder: a magnet has neither a sensor nor a program.
    magnet: {
      title: 'Железо', tag: 'магнит', grip: 'Сталь или нет',
      where: 'Мусоросортировочный завод. Магнит стоит в начале линии: металл отделяют от пластика и стекла первым.',
      does: 'Снимает с ленты стальные банки и другие железные вещи. Алюминиевые банки к магниту не притягиваются: их отделяет дальше другая машина.',
      how: 'Притягивается вещь к магниту или нет. Сталь и железо притягиваются, а пластик, стекло, бумага и алюминий нет.',
      sensors: 'Ничем. Над лентой висит большой электромагнит, он сам притягивает железо.',
      level: -1, auto: 'Решать тут нечему: железо притягивается само, без датчика и программы. Зато и выбора у магнита нет: он берёт всё железное подряд.',
      common: 'Задача та же: отделить один вид мусора от остального. Но цвет магнитом не узнаешь, поэтому нашему роботу нужны датчик цвета и программа с условиями.',
    },
  };
  const pose = {};
  let stage, box, ui, cur = null, time = 0, playing = false, step = -1;
  // Ids of stories that no longer exist are dropped, so they cannot count towards the three seen.
  const seen = new Set([].concat(RA.store.get('examples.seen', [])).filter((id) => RA.SCENES.some((s) => s.id === id)));

  // Turns a scene's table into running times, whole poses and caption steps.
  function prepare(sc) {
    sc.poses = [sc.start];
    sc.total = 0;
    sc.steps = [];
    sc.phases.forEach((row, i) => {
      const { s, text, linear, ...to } = row;
      sc.poses.push(Object.assign({}, sc.poses[i], to));
      if (text) sc.steps.push({ text, t0: sc.total, s: 0 });
      sc.steps[sc.steps.length - 1].s += s;
      row.t0 = sc.total;
      sc.total += s;
    });
  }

  function sample(sc, t) {
    const i = at(sc.phases, t), r = sc.phases[i], raw = Math.min(1, (t - r.t0) / r.s), k = r.linear ? raw : ease(raw), a = sc.poses[i], b = sc.poses[i + 1];
    for (const key in b) pose[key] = a[key] + (b[key] - a[key]) * k;
  }

  function paintStep(t) {
    const i = at(cur.steps, t);
    if (i !== step) {
      step = i;
      ui.now.textContent = cur.steps[i].text;
      ui.steps.forEach((el, n) => {
        el.classList.toggle('is-now', n === i);
        el.classList.toggle('is-past', n < i);
        if (n === i) el.setAttribute('aria-current', 'step');
        else el.removeAttribute('aria-current');
      });
    }
    ui.steps[i].style.setProperty('--p', Math.min(1, (t - cur.steps[i].t0) / cur.steps[i].s));
  }

  function draw() {
    const t = time % cur.total;
    sample(cur, t);
    cur.apply(pose, time, t / cur.total);
    paintStep(t);
    if (stage.renderer) stage.renderer.domElement.style.opacity = playing ? Math.min(1, t / FADE, (cur.total - t) / FADE) : 1;
  }

  function paintToggle() {
    ui.toggle.setAttribute('aria-label', playing ? 'Пауза' : 'Смотреть');
    ui.toggle.dataset.state = playing ? 'playing' : 'paused';
    ui.toggle.classList.toggle('is-waiting', !playing && RA.reducedMotion);
  }

  function frameCamera() {
    if (!cur) return;
    // Pull back on narrow canvases so the whole story stays in the frame.
    const fit = Math.max(1, 1.42 / (stage.size.w / stage.size.h));
    const eye = new THREE.Vector3(...cur.camera), target = new THREE.Vector3(...cur.target);
    stage.camera.position.copy(target).addScaledVector(eye.sub(target), fit);
    stage.target.copy(target);
    if (stage.controls) {
      stage.controls.target.copy(target);
      stage.controls.update();
    }
  }

  function fill(sc) {
    ui.grip.textContent = sc.grip;
    $('#ex-where').textContent = sc.where;
    $('#ex-does').textContent = sc.does;
    $('#ex-how').textContent = sc.how;
    $('#ex-sensors').textContent = sc.sensors;
    $('#ex-auto').textContent = sc.auto;
    $('#ex-common').textContent = sc.common;
    RA.$$('#ex-levels span').forEach((el, i) => el.classList.toggle('is-on', i === sc.level));
    ui.stepList.replaceChildren(...sc.steps.map((st) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex__step';
      b.innerHTML = '<i class="ex__hole"></i><span></span>';
      b.lastChild.textContent = st.text;
      b.addEventListener('click', () => seek(st.t0));
      li.append(b);
      return li;
    }));
    ui.steps = RA.$$('.ex__step', ui.stepList);
    step = -1;
    RA.$$('.ex__item').forEach((el) => {
      const on = el.dataset.id === sc.id;
      el.classList.toggle('is-current', on);
      el.classList.toggle('is-seen', seen.has(el.dataset.id));
      if (on) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    });
  }

  function show(id) {
    const sc = RA.SCENES.find((s) => s.id === id) || RA.SCENES[0];
    if (sc === cur) return;
    if (cur && cur.root) cur.root.visible = false;
    if (RA.webgl && !sc.root) {
      sc.root = new THREE.Group();
      stage.scene.add(sc.root);
      sc.apply = sc.build(sc.root, stage);
    }
    if (!sc.apply) sc.apply = () => {};
    if (sc.root) sc.root.visible = true;
    cur = sc;
    box.style.background = sc.bg;
    if (stage.renderer) stage.renderer.domElement.setAttribute('aria-label', sc.title + '. ' + sc.does);
    seen.add(sc.id);
    RA.store.set('examples.seen', [...seen]);
    if (seen.size >= 3) RA.progress.mark('examples');
    fill(sc);
    frameCamera();
    playing = !RA.reducedMotion;
    time = playing ? FADE : sc.poster; // a reduced-motion viewer gets a telling still and waits for the button
    paintToggle();
    draw();
  }

  function seek(t) {
    time = t;
    draw();
  }

  function init(view) {
    box = $('#ex-stage', view);
    ui = { now: $('#ex-now', view), stepList: $('#ex-steps', view), toggle: $('#ex-toggle', view), grip: $('#ex-grip', view), steps: [] };
    RA.SCENES.forEach((sc) => prepare(Object.assign(sc, FACTS[sc.id])));
    $('#ex-levels', view).innerHTML = LEVELS.map((l) => '<span>' + l + '</span>').join('');
    $('#ex-list', view).innerHTML = RA.SCENES.map((s) => '<li><button type="button" class="ex__item" data-id="' + s.id + '"><i class="ex__hole"></i>' +
      '<b>' + s.title + '</b><em>' + s.tag + '</em></button></li>').join('');
    $('#ex-list', view).addEventListener('click', (e) => {
      const b = e.target.closest('.ex__item');
      if (b) show(b.dataset.id);
    });
    ui.toggle.addEventListener('click', () => {
      playing = !playing;
      paintToggle();
    });
    stage = RA.stage(box, { fov: 24, near: 4, far: 1400, shadowBox: 76, maxDpr: 1.5, camera: [0, 30, 100], target: [0, 8, 0] });
    if (!stage.renderer) ui.toggle.remove();      // nothing to play without the 3D picture
    if (stage.renderer) {
      stage.key.position.set(-34, 90, 60);
      stage.key.intensity = 1.25; // the scenes bring saturated toy colours, the stage defaults would burn them out
      stage.key.shadow.camera.far = 260;
      stage.key.shadow.camera.updateProjectionMatrix();
      stage.controls.minDistance = 30;
      stage.controls.maxDistance = 240;
      stage.renderer.domElement.style.touchAction = 'pan-y'; // a phone can still scroll the page across the canvas
      stage.renderer.domElement.setAttribute('role', 'img');
    }
    stage.frame((dt) => {
      if (!cur) return;
      if (playing) time += dt;
      draw();
    });
    new ResizeObserver(frameCamera).observe(box);
    show(RA.SCENES[0].id);
  }

  RA.view('examples', {
    init,
    enter() { stage.start(); },
    leave() { stage.stop(); },
  });

  RA.examples = { show, seek, get stage() { return stage; } }; // the QA script drives the stills through this
})();
