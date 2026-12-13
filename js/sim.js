// The simulator: the waste sorter on a table, behind sim.hw, which is all the VM ever touches.
// Time is simulated: fixed steps, one per browser task, and the program gets its turn once after each, so the same blocks
// sort the same way on a fast and on a slow computer.
(function () {
  const RA = window.RA;
  const T = THREE;
  const clamp = T.MathUtils.clamp;
  const DEG = Math.PI / 180;
  const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;
  const turns = (deg) => ((Math.round(deg) % 360) + 360) % 360;      // a position as the hub reads it: 0…359

  /* ---------- Numbers to tune ---------- */
  const STEP = 0.01;                  // s of simulated time per physics step; the real sensor also measures 100 times a second
  const MAX_LAG = 0.1;                // s of real time: a page further behind than this slows the clock down instead of jumping
  const SPEED_100 = { C: 1110 };      // °/s at 100 %: the medium motor (SPIKE's Python reference)
  // shortcut: every number from here to SCROLL is ours, nobody timed the real model; film it with a phone and replace them.
  const MOTOR_DELAY = 0.03;           // s from a command to the motor's answer
  const ACCEL = { C: 4000 };          // °/s²: the platform is light
  const LEVEL = 5;                    // ° of motor C either side of 0: the platform lies level
  const SEE = 10;                     // °: up to this tilt the item still stands in front of the sensor's window
  const BUMP = 8;                     // °: a tilt past this while the hand is at the platform hits the hand
  const TIP = 30;                     // °: past this the item slides off on the low side
  const FALL = 0.5;                   // s to slide off and land in the bin
  const CALM = 0.5;                   // s the platform lies level, still and empty before the hand brings the next item
  const HAND_DOWN = 0.8, HAND_UP = 1, FLINCH = 0.3;   // s: the hand lowers an item, leaves, jerks back
  const NEAR = 0.5;                   // share of the hand's way: nearer than this to the platform a tilt hits it
  const STILL = 0.3;                  // s without movement before the model counts as standing
  const SCROLL = 0.09;                // s per column of scrolling text on the hub
  const AIM = [1, 7, 0], REACH = 14;  // modules: where the camera looks and how far the model reaches from there
  const VIEW = [Math.sin(0.55) * Math.cos(0.42), Math.sin(0.42), Math.cos(0.55) * Math.cos(0.42)];   // the camera's side: front right, from above
  const SIDE = [-7.2, -1, 7.2, 16.4]; // modules shown on the side view: z0, y0, z1, y1

  const rgb = (css) => [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16));
  const luma = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  function createSound(onBeep, wait) {
    let ctx = null, main = null, panner = null, volume = 100, tone = null;
    const effects = { pitch: 0, pan: 0 };
    const voices = new Set();
    // Synthesised: the kit's recordings are not ours to ship. Parts are [wave, from Hz, to Hz, seconds]; no wave is a pause.
    const SOUNDS = {
      'Cat Meow 1': [['sawtooth', 430, 800, 0.22], ['sawtooth', 800, 380, 0.4]],
      'Dog Bark 1': [['square', 340, 160, 0.13], [null, 0, 0, 0.07], ['square', 320, 150, 0.17]],
      Laser: [['square', 1800, 180, 0.4]],
      Hello: [['triangle', 300, 430, 0.17], ['triangle', 430, 260, 0.3]],
      Applause: [['noise', 0, 0, 1.2]],
    };
    const apply = () => {
      if (!ctx) return;
      main.gain.value = (volume / 100) * 0.25;
      panner.pan.value = clamp(effects.pan, -100, 100) / 100;
    };
    const rate = () => 2 ** (clamp(effects.pitch, -360, 360) / 120);     // 10 is one semitone, as in Scratch
    const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
    const fade = (at, dur) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(1, at + 0.01);
      g.gain.setValueAtTime(1, at + Math.max(0.01, dur - 0.03));
      g.gain.linearRampToValueAtTime(0, at + dur);
      g.connect(main);
      return g;
    };
    const voice = (node, out) => {
      voices.add(node);
      node.onended = () => voices.delete(node);
      node.connect(out);
    };
    const noise = (at, dur) => {
      const n = ctx.createBufferSource();
      n.buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      n.buffer.getChannelData(0).forEach((v, i, a) => { a[i] = (Math.random() - 0.5) * 0.7; });
      voice(n, fade(at, dur));
      n.start(at);
    };
    const osc = (type, f0, f1, at, dur) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f0 * rate(), at);
      o.frequency.exponentialRampToValueAtTime(f1 * rate(), at + dur);
      voice(o, fade(at, dur));
      o.start(at);
      o.stop(at + dur);
    };
    const play = (parts) => {
      if (!ctx) return;
      let at = ctx.currentTime;
      parts.forEach(([wave, f0, f1, dur]) => {
        if (wave === 'noise') noise(at, dur);
        else if (wave) osc(wave, f0, f1, at, dur);
        at += dur;
      });
    };
    const silence = () => { voices.forEach((v) => v.stop()); voices.clear(); tone = null; };
    return {
      // Browsers only open audio from a user gesture: Play and the hub's buttons call this.
      unlock() {
        if (!ctx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          ctx = new Ctx();
          main = ctx.createGain();
          panner = ctx.createStereoPanner();
          main.connect(panner).connect(ctx.destination);
          apply();
        }
        ctx.resume();
      },
      // The program waits on the simulated clock; the sound itself plays in real time.
      beep(midi, sec) {
        onBeep();
        play([['square', hz(midi), hz(midi), Math.max(0.05, sec)]]);
        return wait(sec);
      },
      beepStart(midi) {
        onBeep();
        if (tone) tone.stop();
        if (!ctx) return;
        tone = ctx.createOscillator();
        tone.type = 'square';
        tone.frequency.value = hz(midi) * rate();
        voice(tone, main);
        tone.start();
      },
      stop: silence,
      play(name, untilDone) {
        const parts = SOUNDS[name] || SOUNDS.Laser;
        play(parts);
        return untilDone ? wait(parts.reduce((sum, p) => sum + p[3], 0)) : Promise.resolve();
      },
      get volume() { return volume; },
      set volume(v) { volume = clamp(v, 0, 100); apply(); },
      setEffect(name, val) { effects[name] = val; apply(); },
      changeEffect(name, delta) { effects[name] += delta; apply(); },
      clearEffects() { effects.pitch = effects.pan = 0; apply(); },
    };
  }

  // Any alphabet, no font table: the browser draws each letter and its columns are read back for the 5×5 screen.
  function textColumns(text) {
    const SIZE = 12, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), cols = [];
    c.width = SIZE;
    c.height = 7;
    g.font = '7px Arial, sans-serif';
    for (const letter of text) {
      g.clearRect(0, 0, SIZE, 7);
      g.fillText(letter, 1, 6);
      const data = g.getImageData(0, 0, SIZE, 7).data, glyph = [];
      for (let x = 0; x < SIZE; x++) {
        const col = [1, 2, 3, 4, 5].map((y) => data[(y * SIZE + x) * 4 + 3] > 70);
        if (col.some(Boolean)) glyph.push(col);
      }
      cols.push(...(glyph.length ? glyph : [[], []]), []);
    }
    return cols;
  }

  RA.createSim = (container) => {
    const r = RA.createRobot();
    const { ITEMS, AXIS, SEAT, H, WALL_TOP, SLOTS, ROW_Z } = RA.createRobot;
    const colorOf = (code) => ITEMS[code];
    r.setLabels(true);
    const stage = RA.stage(container, { fov: 26, shadowBox: 22, camera: AIM.map((v, i) => v + VIEW[i] * 100), target: AIM });
    const { scene, camera } = stage, gl = !!stage.renderer;
    container.classList.toggle('is-flat', !gl);

    let listener = null, ticks = 0, speed = 1;
    const buttons = { left: false, right: false };
    const emit = (e) => { if (listener) listener(e); };

    /* ---------- The run: what happened since the program started ---------- */
    const fresh = () => ({ on: false, begin: ticks, end: ticks, landed: [], bumps: 0, reach: 0, stale: 0, empty: 0, peak: 0, top: { C: 0 } });
    let run = fresh(), stillFor = STILL;

    /* ---------- Motor C: the platform ---------- */
    const LAG = Math.round(MOTOR_DELAY / STEP);
    const createMotor = (port) => {
      const MAX = SPEED_100[port], ACC = ACCEL[port];
      const degS = (pct) => (clamp(+pct || 0, -100, 100) * MAX) / 100;
      const M = { pos: 0, vel: 0, def: 75, queue: [], cur: null, last: null };
      // A new command ends the promise of the one before at once, and reaches the motor LAG steps later.
      const order = (cmd, waits) => {
        if (M.last) M.last.done();
        M.last = null;
        M.queue.push([ticks + LAG, cmd]);
        return waits ? new Promise((res) => { cmd.done = res; M.last = cmd; }) : undefined;
      };
      const over = () => {
        const c = M.cur;
        M.cur = null;
        if (c && c.done) c.done();
      };
      // The way to a position from where the motor stands, by the block's choice of direction.
      const way = (deg, mode) => {
        const d = wrap(deg - M.pos);
        return mode === 'clockwise' ? (d + 360) % 360 : mode === 'counterclockwise' ? -((360 - d) % 360) : d;
      };
      M.step = () => {
        while (M.queue.length && M.queue[0][0] < ticks) {
          const c = (M.cur = M.queue.shift()[1]);
          if (c.to !== undefined) c.by = way(c.to, c.mode);
          if (c.by !== undefined) c.goal = M.pos + c.by;
          if (c.sec !== undefined) c.until = ticks + Math.round(c.sec / STEP);
        }
        const c = M.cur;
        let want = 0;
        if (c && c.goal !== undefined) {
          const left = c.goal - M.pos;
          if (Math.abs(left) < 0.5 && Math.abs(M.vel) <= 2 * ACC * STEP) { M.pos = c.goal; M.vel = 0; over(); }
          else want = Math.sign(left) * Math.min(c.speed, Math.sqrt(2 * ACC * Math.abs(left)));
        } else if (c && c.until !== undefined && ticks >= c.until) over();
        else if (c) want = c.speed;
        M.vel += clamp(want - M.vel, -ACC * STEP, ACC * STEP);
        M.pos += M.vel * STEP;
        // The platform turns all the way round: nothing stops it, its corners pass over the wall.
        if (Math.abs(M.pos) > 3600) M.pos = wrap(M.pos);
      };
      M.halt = () => {
        if (M.last) M.last.done();
        Object.assign(M, { pos: 0, vel: 0, queue: [], cur: null, last: null });
      };
      M.api = {
        run(pct, dir = 1) { order({ speed: degS(pct) * dir }); },
        stop() { order({ speed: 0 }); },
        runFor(deg, pct) {
          if (!pct) return Promise.resolve();
          return order({ by: (+deg || 0) * Math.sign(pct), speed: Math.abs(degS(pct)) }, true);
        },
        runForSeconds(sec, pct, dir = 1) { return order({ speed: degS(pct) * dir, sec: Math.max(0, +sec || 0) }, true); },
        goTo(deg, mode, pct) { return pct ? order({ to: wrap(+deg) || 0, mode, speed: Math.abs(degS(pct)) }, true) : Promise.resolve(); },
        get position() { return turns(M.pos); },
        get speedPct() { return Math.round((M.vel / MAX) * 100); },
        get defaultSpeed() { return M.def; },
        set defaultSpeed(v) { M.def = clamp(v, -100, 100); },
      };
      return M;
    };
    const motor = createMotor('C');

    /* ---------- The hub's screen, kept here so the items know what it showed ---------- */
    const screen = new Array(25).fill(0);
    const shown = () => screen.map((v) => (v > 0 ? 1 : 0)).join('');

    /* ---------- The items and the hand ---------- */
    // `queue` waits beside the model; `carry` is in the hand; `held` stands on the platform; `falling` are in the air; `down` have landed.
    let loaded = [], queue = [], carry = null, held = null, falling = [], down = [], hand = 0, phase = '', calm = 0, sight = -1, wasUp = false;
    const items = () => {
      const tilt = wrap(motor.pos);
      // The hand brings the next item once the platform has lain level, still and empty for a while, and only while a program runs.
      calm = run.on && !phase && !held && !falling.length && Math.abs(tilt) <= LEVEL && !motor.vel ? calm + STEP : 0;
      if (calm >= CALM && queue.length) { phase = 'down'; carry = { c: queue.shift() }; calm = 0; }
      if (phase === 'down') {
        hand = Math.min(1, hand + STEP / HAND_DOWN);
        if (hand >= 1) {
          held = { c: carry.c, bumped: false };
          carry = null;
          phase = 'up';
          if (shown().includes('1')) run.stale++;        // the last item's face is still on the screen
        }
      } else if (phase) {
        hand = Math.max(0, hand - STEP / (phase === 'back' ? FLINCH : HAND_UP));
        if (!hand) phase = '';
      }
      // The platform swings while the hand is still at it: the hand jerks back, with its item if it had not let go yet.
      if ((phase === 'down' || phase === 'up') && hand > NEAR && Math.abs(tilt) > BUMP) {
        if (!run.bumps++) RA.toast('Платформа задела руку! Рука не успела убраться. Перед наклоном подожди, пока она уйдёт.', 'warn');
        if (carry) { queue.unshift(carry.c); carry = null; run.reach++; }
        if (held) held.bumped = true;
        phase = 'back';
      }
      run.peak = Math.max(run.peak, Math.abs(tilt));
      // shortcut: the sensor sees an item only while it stands on the level platform; an empty platform reads «нет цвета».
      // The real sensor then looks over the platform at the frame far away and may name it; check on the model.
      sight = held && Math.abs(tilt) <= SEE ? held.c : -1;
      // Tipped far enough, the item slides off on the low side and falls into the bin there.
      if (held && Math.abs(tilt) > TIP) {
        const bin = RA.createRobot.binAt(tilt), n = down.filter((d) => d.bin === bin).length + falling.filter((f) => f.bin === bin).length;
        falling.push({ c: held.c, bin, tilt, t: 0, face: shown(), bumped: held.bumped, to: { c: held.c, at: 'bin', bin, n } });
        held = null;
      }
      // A platform that tips over with nothing on it: the program tilts without looking.
      const up = Math.abs(tilt) > TIP;
      if (up && !wasUp && !held && !falling.some((f) => f.t < 0.2)) run.empty++;
      wasUp = up;
      falling.forEach((f) => { f.t += STEP / FALL; });
      while (falling.length && falling[0].t >= 1) {
        const f = falling.shift();
        down.push(f);
        run.landed.push({ c: f.c, bin: f.bin, face: f.face, bumped: f.bumped, time: (ticks - run.begin) * STEP });
      }
    };
    // What the model shows now, for js/robot.js.
    const picture = () => [
      ...(held ? [{ c: held.c, at: 'tray' }] : []),
      ...(carry ? [{ c: carry.c, at: 'hand', t: hand }] : []),
      ...falling.map((f) => ({ c: f.c, at: 'slide', tilt: f.tilt, t: f.t, to: f.to })),
      ...down.map((f) => f.to),
    ];

    /* ---------- The clock ---------- */
    let tickDone = null, tickPromise = null, sleepers = [];
    const step = () => {
      ticks++;
      motor.step();
      items();
      // The fastest speed a block asked the motor for, in %.
      const c = motor.cur;
      if (c && c.speed) run.top.C = Math.max(run.top.C, Math.round((Math.abs(c.speed) / SPEED_100.C) * 100));
      stillFor = Math.abs(motor.vel) < 1 && !falling.length && !phase ? stillFor + STEP : 0;

      // Wake the program: its code runs right after this task and before the next step, once per step.
      if (sleepers.length) {
        const due = sleepers.filter((s) => s[0] <= ticks);
        sleepers = sleepers.filter((s) => s[0] > ticks);
        due.forEach((s) => s[1]());
      }
      const done = tickDone;
      tickDone = tickPromise = null;
      if (done) done();
    };
    // Steps follow real time × speed, never two in one browser task. rAF would stop in a hidden tab and tie the pace to the screen.
    let clock = 0, starts = 0, owed = 0, lastReal = 0, timer = 0;
    const chan = new MessageChannel();
    const pump = () => {
      const now = performance.now();
      owed = Math.min(owed + ((now - lastReal) / 1000) * speed, MAX_LAG * Math.max(speed, 1));
      lastReal = now;
      if (owed >= STEP) {
        owed -= STEP;
        step();
        chan.port2.postMessage(clock);
      } else timer = setTimeout(pump, ((STEP - owed) / speed) * 1000);
    };
    chan.port1.onmessage = (e) => { if (e.data === clock) pump(); };     // a message from before a stop is stale

    /* ---------- Hub ---------- */
    const ORIENT = { upright: 0, right: 1, upsidedown: 2, left: 3 };
    let turned = 0, bright = 100, scrolling = 0;
    const paint = () => {
      const px = new Array(25);
      for (let row = 0; row < 5; row++) for (let c = 0; c < 5; c++) {
        const [y, x] = [[row, c], [c, 4 - row], [4 - row, 4 - c], [4 - c, row]][turned];
        px[y * 5 + x] = (screen[row * 5 + c] * bright) / 100;
      }
      r.setMatrix(px);
      emit({ type: 'display', px });
    };
    const sleep = (sec) => new Promise((res) => sleepers.push([ticks + Math.max(1, Math.round(sec / STEP)), res]));
    const sound = createSound(() => emit({ type: 'beep' }), sleep);
    const display = {
      setImage(arr) { scrolling++; arr.forEach((v, i) => { screen[i] = v; }); paint(); },
      clear() { scrolling++; screen.fill(0); paint(); },
      setPixel(x, y, pct) {
        if (x < 1 || x > 5 || y < 1 || y > 5) return;
        scrolling++;
        screen[(Math.round(y) - 1) * 5 + Math.round(x) - 1] = clamp(pct, 0, 100);
        paint();
      },
      setBrightness(pct) { bright = clamp(pct, 0, 100); paint(); },
      rotate(dir) { turned = (turned + dir + 4) % 4; paint(); },
      setOrientation(name) { turned = ORIENT[name] || 0; paint(); },
      async scroll(text) {
        const mine = ++scrolling, cols = textColumns(text.toUpperCase());
        for (let at = -5; at <= cols.length && mine === scrolling; at++) {
          for (let row = 0; row < 5; row++) for (let c = 0; c < 5; c++) screen[row * 5 + c] = cols[at + c] && cols[at + c][row] ? 100 : 0;
          paint();
          await sleep(SCROLL);
        }
      },
    };

    const hw = {
      ports: { A: 'color', C: 'motor' },
      motors: { C: motor.api },
      display,
      // shortcut: a number is an item's colour code, so «A цвет» in the block's slot lights the item's colour as on the hub;
      // the other codes turn the light off here. Add them if a lesson needs them.
      centerLight(css) { const c = colorOf(css); css = c ? c.css : typeof css === 'number' ? null : css; r.setCenterLight(css); emit({ type: 'light', css }); },
      sound,
      sensors: {
        color: () => sight,
        // shortcut: an item's brightness in the picture stands in for its reflected light; nothing in the lesson uses the number.
        reflected: () => (sight < 0 ? 0 : Math.round(luma(rgb(colorOf(sight).css)) * 100)),
        // The hub stands still on the plate.
        angle: () => 0,
        resetYaw() {},
        // shortcut: the hub stands on its end here; which of SPIKE's six names that is was not checked on a real hub, so the block always answers no.
        orientationUp: () => false,
        button: (side) => buttons[side],
        tilted: () => false,
        gesture: () => false,
        force: () => 0,                                       // not on this model: the blocks stay in the palette
        distance: () => null,
      },
      now: () => ticks * STEP,
      tick: () => tickPromise || (tickPromise = new Promise((res) => { tickDone = res; })),
      sleep,
      onEvent(fn) { listener = fn; },
      reset() {
        Object.values(hw.motors).forEach((m) => m.stop());
        bright = 100;
        turned = 0;
        display.clear();
        hw.centerLight(null);
        sound.stop();
        sound.clearEffects();
        sound.volume = 100;
      },
    };

    /* ---------- By hand ---------- */
    const press = (side, on) => {
      if (buttons[side] === on) return;
      buttons[side] = on;
      if (on) sound.unlock();
      emit({ type: 'button', side, state: on ? 'pressed' : 'released' });
    };
    // Back to the start: the platform level at 0, the first item already standing on it, the hand away with the others.
    const reset = () => {
      motor.halt();
      held = loaded.length ? { c: loaded[0], bumped: false } : null;
      queue = loaded.slice(1);
      carry = null;
      falling = [];
      down = [];
      hand = calm = 0;
      phase = '';
      wasUp = false;
      sight = -1;
      stillFor = STILL;
      run = fresh();
      r.setSensorLight(false);
      r.setHand(0);
    };

    /* ---------- The side view: the platform as seen from the motor's end, the front on the right ---------- */
    const map = document.createElement('div');
    map.className = 'sim-map';
    map.setAttribute('role', 'img');
    map.setAttribute('aria-label', 'Сортировщик сбоку, со стороны мотора. Положение 90 наклоняет платформу вперёд, к переднему отсеку, положение 270 назад, к заднему.');
    const g = map.appendChild(document.createElement('canvas')).getContext('2d');
    container.append(map);
    let mapW = 0, mapKey = '';
    // An item as a box standing on its foot: x across, y up, in the frame it is drawn in.
    const box = (c, w = 1.8) => {
      g.fillStyle = colorOf(c).css;
      g.strokeStyle = 'rgba(16, 32, 42, 0.55)';
      g.lineWidth = 0.15;
      g.beginPath();
      g.rect(-w / 2, -H, w, H);
      g.fill();
      g.stroke();
    };
    const label = (text, x, y, size, align) => {
      g.font = `700 ${size}px Arial, sans-serif`;
      g.textAlign = align || 'center';
      g.lineWidth = 0.7;
      g.strokeStyle = '#ffffff';
      g.strokeText(text, x, y);
      g.fillStyle = '#10202a';
      g.fillText(text, x, y);
    };
    const paintMap = () => {
      const w = map.clientWidth;
      if (!w) return;
      const key = [w, motor.pos.toFixed(1), held && held.c, carry && carry.c, hand.toFixed(2), falling.map((f) => f.t.toFixed(2)).join(), down.length].join();
      if (key === mapKey) return;
      mapKey = key;
      const [z0, y0, z1, y1] = SIDE;
      if (w !== mapW) {
        mapW = w;
        const d = Math.min(devicePixelRatio || 1, 2);
        g.canvas.width = Math.round(w * d);
        g.canvas.height = Math.round((w * d * (y1 - y0)) / (z1 - z0));
      }
      const k = g.canvas.width / (z1 - z0);
      g.setTransform(k, 0, 0, -k, -z0 * k, y1 * k);         // z to the right, y up
      g.clearRect(z0, y0, z1 - z0, y1 - y0);
      // The bins' floors in the colours they take, the plate, the divider wall and the back wall.
      g.globalAlpha = 0.3;
      g.fillStyle = ITEMS[9].css;
      g.fillRect(0.5, 1, 5, 0.5);
      g.fillStyle = ITEMS[7].css;
      g.fillRect(-4.5, 1, 2, 0.5);
      g.fillStyle = ITEMS[6].css;
      g.fillRect(-2.5, 1, 2, 0.5);
      g.globalAlpha = 1;
      g.fillStyle = '#fed920';
      g.fillRect(-5.5, 0, 11, 1);
      g.fillStyle = '#16151a';
      g.fillRect(-0.5, 1, 1, WALL_TOP - 1);
      g.fillStyle = '#c92e85';
      g.fillRect(-5.5, 1, 1, 9);
      // Items that landed lie on their sides: from here only their round ends show, row behind row as in js/robot.js.
      const spot = (f) => [ROW_Z[f.bin][SLOTS[f.to.n % SLOTS.length][1]], 1.9 + Math.floor(f.to.n / SLOTS.length) * 1.8];
      const end = (c, z, y) => {
        g.fillStyle = colorOf(c).css;
        g.strokeStyle = 'rgba(16, 32, 42, 0.55)';
        g.lineWidth = 0.15;
        g.beginPath();
        g.arc(z, y, 0.9, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      };
      down.forEach((f) => end(f.c, ...spot(f)));
      // The dial: motor C's positions around the axle, clockwise as SPIKE counts them, seen from this side.
      const [, ay] = AXIS, R = 3.1;
      g.strokeStyle = 'rgba(16, 32, 42, 0.35)';
      g.lineWidth = 0.12;
      g.beginPath();
      g.arc(0, ay, R, 0, Math.PI * 2);
      g.stroke();
      for (let a = 0; a < 360; a += 45) {
        const s = Math.sin(a * DEG), c = Math.cos(a * DEG), long = a % 90 === 0;
        g.beginPath();
        g.moveTo(s * (R - (long ? 0.6 : 0.35)), ay + c * (R - (long ? 0.6 : 0.35)));
        g.lineTo(s * R, ay + c * R);
        g.stroke();
      }
      // The platform and what stands on it, turned as the motor stands.
      g.save();
      g.translate(0, ay);
      g.rotate(-wrap(motor.pos) * DEG);
      g.fillStyle = '#fed920';
      g.strokeStyle = '#a87d05';
      g.lineWidth = 0.15;
      g.fillRect(-1.5, -0.5, 3, 1);
      g.strokeRect(-1.5, -0.5, 3, 1);
      g.strokeStyle = '#c92e85';                              // the pointer: up when the platform lies level
      g.lineWidth = 0.35;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, R - 0.2);
      g.stroke();
      if (held) { g.save(); g.translate(0, SEAT[1]); g.scale(1, -1); box(held.c); g.restore(); }
      g.restore();
      g.fillStyle = '#10202a';
      g.beginPath();
      g.arc(0, ay, 0.35, 0, Math.PI * 2);
      g.fill();
      // Items in the air, from the platform as it stood when they let go down to their place: slow at first, as things fall.
      falling.forEach((f) => {
        const t = f.t, a = f.tilt * DEG, lift = SEAT[1] + 0.9, [z, y] = spot(f);
        end(f.c, lift * Math.sin(a) + (z - lift * Math.sin(a)) * Math.sqrt(t), ay + lift * Math.cos(a) + (y - ay - lift * Math.cos(a)) * t * t);
      });
      // The hand and its item, coming down from above.
      if (phase) {
        const y = ay + SEAT[1] + 8.5 * (1 - hand);
        if (carry) { g.save(); g.translate(0, y); g.scale(1, -1); box(carry.c); g.restore(); }
        g.fillStyle = '#3f78d1';
        g.beginPath();
        g.roundRect ? g.roundRect(-1.3, y + H + 0.2, 2.6, 1.1, 0.4) : g.rect(-1.3, y + H + 0.2, 2.6, 1.1);
        g.fill();
        g.fillRect(-1.45, y + H - 1, 0.4, 1.5);
        g.fillRect(1.05, y + H - 1, 0.4, 1.5);
      }
      // Words last, upright: the canvas is flipped, so they are drawn in a frame of their own.
      g.save();
      g.scale(1, -1);
      // Two lines at the edges: on one line the two labels met over the dial's 0.
      label('НАЗАД', z0 + 0.3, -(WALL_TOP + 6.6), 1.15, 'left');
      label('270', z0 + 0.3, -(WALL_TOP + 5.2), 1.15, 'left');
      label('ВПЕРЁД', z1 - 0.3, -(WALL_TOP + 6.6), 1.15, 'right');
      label('90', z1 - 0.3, -(WALL_TOP + 5.2), 1.15, 'right');
      label('0', 0, -(ay + R + 0.45), 1.1);
      label(String(turns(motor.pos)), z1 - 0.4, -(y1 - 1.6), 1.6, 'right');
      g.restore();
    };

    /* ---------- The 3D picture ---------- */
    let sized = null;
    if (gl) {
      // The table is the page itself: only the model's shadow lies on it.
      const table = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.16 }));
      table.receiveShadow = true;
      scene.add(table, r.group);
    }
    const draw = (dt) => {
      if (gl) {
        r.setTilt(motor.pos);
        r.setItems(picture());
        r.setHand(phase ? hand : 0);
        r.update(dt);
        // A new size: the same side of the model, as far as it now takes to show all of it, however narrow the panel is.
        if (stage.size !== sized) {
          sized = stage.size;
          const c = stage.controls, d = REACH / Math.sin(Math.atan(Math.tan((camera.fov * DEG) / 2) * Math.min(1, camera.aspect)));
          camera.position.sub(c.target).setLength(d).add(c.target);
          c.minDistance = d * 0.4;
          c.maxDistance = d * 1.8;
        }
      }
      paintMap();
      if (sim.onTick) sim.onTick();
    };
    stage.frame(draw);
    // A resize wipes the canvas; drawing at once keeps the splitter drag from flickering.
    if (gl) new ResizeObserver(() => { if (clock) stage.renderer.render(scene, camera); }).observe(container);

    /* ---------- Pointer on the 3D view: the hub's buttons; anything else orbits ---------- */
    const el = gl && stage.renderer.domElement;
    if (el) {
      const ray = new T.Raycaster(), ndc = new T.Vector2();
      const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
      const within = (o, root) => { for (; o; o = o.parent) if (o === root) return true; return false; };
      let pressed = null;
      const end = () => {
        if (pressed) press(pressed, false);
        pressed = null;
        stage.controls.enabled = true;
      };
      // Capture phase: this has to decide before OrbitControls starts an orbit.
      container.addEventListener('pointerdown', (e) => {
        if (e.target !== el || e.button !== 0) return;
        const b = el.getBoundingClientRect(), hub = r.hubButtons;
        ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        // Raycasting sees hidden meshes too: the first visible hit counts.
        const first = ray.intersectObject(r.group, true).filter((x) => shown(x.object))[0];
        const side = first && ['center', 'left', 'right'].find((n) => within(first.object, hub[n]));
        if (!side) return;
        if (side === 'center') emit({ type: 'center' });
        else press((pressed = side), true);
        stage.controls.enabled = false;
        el.setPointerCapture(e.pointerId);
      }, true);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    }

    let ticker = 0;
    const sim = {
      hw, stage, robot: r, STEP, TIP, SEE, LEVEL, press, reset, onTick: null,
      // One physics step at once, for tests that drive hw from plain JS; a running page steps by itself.
      step,
      // These items (colour codes) are the task's: the first stands on the platform, the hand brings the rest one by one.
      load(codes) { loaded = codes.slice(); reset(); },
      // The program starts: the run's numbers begin again from here and the sensor's light goes on.
      beginRun() {
        run = Object.assign(fresh(), { on: true });
        r.setSensorLight(true);
      },
      endRun() {
        if (!run.on) return;
        Object.assign(run, { on: false, end: ticks });
        r.setSensorLight(false);
      },
      get time() { return ticks * STEP; },
      get speed() { return speed; },
      set speed(v) { speed = Math.max(0.01, +v || 1); },
      // What the colour sensor names now; -1 is «нет цвета».
      get sensor() { const c = colorOf(sight); return { color: sight, name: c ? c.name : 'нет цвета', css: c ? c.css : '' }; },
      get still() { return stillFor >= STILL; },
      // Motor C's position as a signed angle: 0 level, 90 forward, -90 backward.
      get tilt() { return wrap(motor.pos); },
      // What the hub's screen shows: 25 characters, 1 for a lit pixel.
      get screen() { return shown(); },
      get run() {
        const right = run.landed.filter((b) => ITEMS[b.c].bin === b.bin).length;
        return { on: run.on, time: ((run.on ? ticks : run.end) - run.begin) * STEP, total: loaded.length,
          left: queue.length + (carry ? 1 : 0) + (held ? 1 : 0), landed: run.landed, right, wrong: run.landed.length - right,
          bumps: run.bumps, reach: run.reach, stale: run.stale, empty: run.empty, peak: run.peak, top: run.top, busy: !!phase || !!falling.length,
          landedNot: held ? held.c : undefined };
      },
      start() {
        if (clock) return;
        clock = ++starts;
        lastReal = performance.now();
        owed = 0;
        pump();
        stage.start();
        if (!gl) ticker = setInterval(() => draw(0.05), 50);       // no WebGL: the side view, the blocks and the 2D hub still work
      },
      stop() {
        clock = 0;
        clearTimeout(timer);
        stage.stop();
        clearInterval(ticker);
      },
    };
    reset();
    return sim;
  };
})();
