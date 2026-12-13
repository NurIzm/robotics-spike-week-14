# «Сортировщик мусора»: what is true and how the site is built (week 14)

This file records what the site rests on. Where it and the code disagree, the code is right.

The site is for a school robotics lesson for ages ~10-14 (6th grade) with a LEGO SPIKE Prime set. All on-screen text is
Russian. The teacher projects it in class, and students use it on school PCs with weak integrated graphics, sometimes with no
WebGL at all. No row of the teacher's plan came with this lesson: week 14 and the unit «Манипуляторы и автономия» are
assumptions. The lesson is one hour, building and disassembly.

The site started as a copy of week 13 («Сортировщик», `../week 13`). It keeps the same platform, the same look and the same four
views: start, lesson, examples and program. `../week 12/src/SPEC.md` describes the platform.

## 0. Paths and process

- The site is the folder's root.
- View fragments live in `src/views/{start,lesson,examples,program}.html`. After changing one, run `node src/build.js`: it
  stitches them into `index.html`. Do not edit `index.html` by hand.
- `ref/` is git-ignored and never published. It holds the building instruction's pages as `ref/steps/p-NN.png` (74 pages:
  73 steps and the program). They are someone else's work. Use the facts, but never copy their pictures or sentences into the
  site.
- The site works from `file://`.
- The storage prefix is `musor.` (`js/core.js`). Every week shares the origin `nurizm.github.io`.

## 1. Facts from the instruction

- The model is «Сортировщик мусора» for SPIKE Prime. It is built from the instruction the teacher hands out (73 steps) and is
  not one of the models inside the SPIKE app.
- Ports: **C** is the medium motor, which tilts the platform; **A** is the colour sensor. B, D, E and F are empty.
- How it is built:
  - a yellow 11 × 19 plate;
  - a black frame standing across the middle, which splits the model into a front bin and a back bin;
  - the motor standing at one end of that wall, with a platform of five yellow beams on its axle;
  - the colour sensor on top of the motor, looking down at the platform;
  - posts and top beams, with room left between them for a hand;
  - a closed back wall;
  - frames at the end;
  - the hub and its cables.
- Eight build stages, in the instruction's order:
  1. Основание (step 1)
  2. Перегородка (2–11)
  3. Мотор и платформа (12–26)
  4. Датчик цвета (27)
  5. Стойки и верхние балки (28–44)
  6. Стенка заднего отсека (45–60)
  7. Рамки на конце (61–70)
  8. Хаб и кабели (71–73)
- Before the platform goes on, motor C must stand at 0, with the marks lined up.
- The model's program, block by block:
  - «когда запускается подпрограмма»;
  - «C перейти самым коротким путём в положение 0»;
  - «повторять всегда» with three «если ‹A цвет …?› то» blocks inside:
    - **жёлтый**: wait 1 s, smile on the screen, C to **270**, C to 0, screen dark;
    - **зелёный**: the same as yellow;
    - **красный**: wait 1 s, sad face, C to **90**, C to 0, screen dark.
- The instruction ends each branch with an empty picture. We use «отключить пиксели», which does the same.

### Our readings: check them on a built model

- **Tilt direction.** 90 tips the platform forward into the front bin and 270 tips it back. We worked this out from the build
  steps.
- **«M1».** The instruction labels the screen block «M1». We read it as the hub's screen.
- **What the colours mean.** The program knows only colours. Yellow is a plastic bottle and green a glass jar; both go back
  with a smile. Red is a battery, which is hazardous waste; it goes forward with a sad face.
- **How items arrive.** Nothing feeds items to the model: a person puts them on the platform one at a time. That is why the
  program waits 1 s before it tilts.

### SPIKE conventions

- A motor's position is an angle from 0 to 359.
- «перейти в положение» turns to an angle, not by an angle.
- The way is «самым коротким путём», «по часовой стрелке» or «против часовой стрелки».
- Going from 0 to 270 clockwise passes through 90, so the platform tips forward first.
- Colour codes: 7 жёлтый, 6 зелёный, 9 красный, −1 нет цвета.

## 2. The model (`js/robot.js`)

`RA.createRobot()` builds the sorter procedurally with the shared kit: beams with holes, frames, the hub with its LED matrix,
the medium motor, the colour sensor and cables. It is our own model, recognisable next to the instruction but not a copy of it.

```js
const r = RA.createRobot();
r.PARTS, r.PORTS          // {motor: 'C', color: 'A'}
r.BINS                    // front (position 90) and back (position 270)
r.ITEMS                   // {7, 6, 9}: name, css, what, bin, face
r.ORDER                   // [7, 9, 6, 9, 7, 6]: the start screen and the lesson sort these
r.STAGES                  // the eight stages of §1
r.setTilt(deg)            // motor C's position; 90 tips the front (+Z) down, −90 (270) the back
r.setHand(t)              // the hand: 0 away, 1 at the platform
r.setItems(list)          // {c, at: 'tray' | 'hand' | 'slide' | 'bin', …}
r.setMatrix(arr | null), r.setSensorLight(on), r.setLabels(on), r.highlight(id), r.setExplode(t), r.setBuildStage(n, t)
```

The hub's two pictures are in `RA.FACES` (`js/core.js`), shared by the model, the lesson, the tasks and the tests.

## 3. Views

- **Start.** The model sorts `ORDER` on a slow turntable. `RA.cycle` in `js/hero.js` is the scripted loop, and the lesson's
  cycle stepper reuses it.
- **Lesson.** The ten sections of the route are in `src/views/lesson.html`. The program shown in the lesson is the solution
  of task 6.
- **Examples.** Four stories (`js/scenes.js`), with facts and sources in `js/examples.js`:
  - a reverse vending machine;
  - a tilt-tray parcel sorter;
  - a near-infrared plastic sorter;
  - an overhead magnet that takes out steel.
  The section is complete once three stories have been seen.
- **Program.** Blocks on the left and the model on the right. Beside them:
  - the colour sensor (port A);
  - motor C (angle and speed);
  - the time;
  - «Осталось», «В своём отсеке» and «Не туда».

## 4. Blocks and interpreter (`js/blocks.js`, `js/vm.js`, `js/programs.js`)

- These are week 13's blocks and VM.
- Motor blocks default to C, and colour-sensor blocks to A.
- The hints name the sorter's ports. They are fixed texts in `js/vm.js`.
- `RA.PROGRAMS` holds six `{starter, solution}` XML strings, one per task.
- `tests/vm-check.html` runs the six programs against a fake hub whose sensor is in A and motor in C. The other checks keep a
  two-motor fake hub.

## 5. Simulator (`js/sim.js`)

The clock steps 0.01 s at a time. `sim.hw` is all the VM ever touches. `hw.ports = { A: 'color', C: 'motor' }`. Motor C turns
at 1110 °/s at 100 %.

The rules below are ours; nobody timed the real model. Each is marked `shortcut:` in the code.

- **The hand.** It lowers an item in 0.8 s and leaves in 1 s. It brings the next item 0.5 s after the platform lies level,
  still and empty.
- **Hitting the hand.** A tilt past 8° while the hand is near the platform hits the hand.
- **The sensor.** It sees the item only while the platform is level (up to 10°). An empty platform reads «нет цвета».
- **Falling.** Past 30° of tilt the item slides off on the low side and lands in that bin 0.5 s later.

`sim.load(codes)` sets the task's items. `sim.reset()`, `sim.beginRun()` and `sim.endRun()` work as in week 13. `sim.run`
reports what happened since the start:

- left, landed, right, wrong;
- bumps, reach, stale, empty;
- peak tilt, top speed, landedNot.

## 6. Tasks (`js/program.js`)

| # | Task | Items | Faces checked | Starter | Solution |
|---|---|---|---|---|---|
| 1 | «Наклон» | one red | no | only goes to 0 | 90 and back |
| 2 | «Короткий путь» | one yellow | no | goes to 270 clockwise, so the bottle falls forward | goes the shortest way |
| 3 | «Подожди руку» | three green | no | one «если» with no loop and no pause | the loop, the condition and «ждать 1» |
| 4 | «Улыбка» | yellow and green, two of each | yes | yellow only, no picture | yellow and green, each with a smile |
| 5 | «Батарейки» | yellow and red, two of each | yes | yellow with a smile | adds red, forward, with a sad face |
| 6 | «Сортировщик мусора» | two of each colour and up to two more, mixed | yes | an empty loop | the model's program (§1) |

A task ends with a plain message at its first mistake, for example:

- an item lands in the wrong bin;
- the screen shows the wrong picture;
- the platform hits the hand;
- an item lies on the level platform for 6 s;
- nothing happens for 15 s.

A task also fails if, at the end, the platform is not level (±5°) or the screen is still lit.

## 7. Visual identity

As in week 12. The page title is «Сортировщик мусора». The top bar reads «Неделя 14» · «Манипуляторы и автономия».
