// The task programs of the program view: RA.PROGRAMS[n] = {starter, solution}, Blockly XML, in the order of the six tasks.
(function () {
  const { FACES } = window.RA;
  const BACK = 270, FRONT = 90;                       // motor C's positions that tip the platform backward and forward

  const NOTES = [
    'На платформе лежит красная батарейка. Добавь блоки, чтобы платформа наклонилась вперёд и батарейка упала в передний отсек, а потом платформа снова легла ровно.',
    'Жёлтая бутылка должна упасть в задний отсек, а падает в передний. Найди, что в программе не так, и исправь.',
    'Программа сбрасывает одну банку, а рука принесёт ещё две. Сделай так, чтобы сортировщик ждал каждую банку и сбрасывал её, не задев руку.',
    'Жёлтые бутылки программа уже сбрасывает. Добавь зелёные банки и улыбку на экране, пока предмет падает. После наклона выключи экран.',
    'Бутылки сортируются с улыбкой. Добавь батарейки: вперёд, с грустной рожицей на экране.',
    'Собери программу сортировщика целиком: бутылки и банки назад с улыбкой, батарейки вперёд с грустной рожицей.',
  ];

  const block = (type, inside = '') => `<block type="${type}">${inside}</block>`;
  // An input with its shadow; `over` is a reporter lying on top of the shadow.
  const shadow = (name, type, field, v, over = '') => `<value name="${name}"><shadow type="${type}"><field name="${field}">${v}</field></shadow>${over}</value>`;
  const num = (name, v, over) => shadow(name, 'math_number', 'NUM', v, over);
  // A round menu of js/blocks.js: its type and its field are named after the block's category and the menu.
  const menu = (name, key, v, over) => shadow(name, `flipper${key}-selector`, `field_flipper${key}-selector`, v, over);
  // Each piece is one block; chain() nests every next one into the <next> of the one before.
  const chain = (...xs) => xs.reduceRight((next, x) => (next ? x.replace(/<\/block>$/, `<next>${next}</next></block>`) : x), '');
  const mouth = (name, xs) => (xs.length ? `<statement name="${name}">${chain(...xs)}</statement>` : '');
  const cond = (c) => `<value name="CONDITION">${c}</value>`;
  const at = (x, y, xml) => xml.replace('<block', `<block x="${x}" y="${y}"`);
  const xml = (...tops) => `<xml>${tops.join('')}</xml>`;

  // A stack under the start hat. A starter carries its task as a pinned note above the hat, narrow enough for the 345 px
  // that js/program.js (setSplit) keeps beside the palette: at the workspace's scale of 0.675 the note ends at 344 px.
  // The hat then sits where blocks.js's clean-up puts it.
  const stack = (text, ...blocks) => at(48, text ? 128 : 48, chain(block('flipperevents_whenProgramStarts',
    text && `<comment pinned="true" w="460" h="96" x="48" y="10" minimized="false">${text}</comment>`), ...blocks));
  const goTo = (pos, way = 'shortest') => block('flippermotor_motorGoDirectionToPosition', menu('PORT', 'motor_multiple-port', 'C') + `<field name="DIRECTION">${way}</field>` + num('POSITION', pos));
  const wait = (sec) => block('control_wait', shadow('DURATION', 'math_positive_number', 'NUM', sec));
  const forever = (xs) => block('control_forever', mouth('SUBSTACK', xs));
  // «A цвет … ?»
  const sees = (code) => block('flippersensors_isColor', menu('PORT', 'sensing_port', 'A') + menu('VALUE', 'sensing_color', code));
  const when = (code, xs) => block('control_if', cond(sees(code)) + mouth('SUBSTACK', xs));
  const face = (bits) => block('flipperlight_lightDisplayImageOn', shadow('MATRIX', 'matrix', 'MATRIX', bits));
  const off = () => block('flipperlight_lightDisplayOff');
  // One item's turn, as the instruction's program does it: wait for the hand, show the face, tip, come back, clear the screen.
  const sort = (code, pos, bits) => when(code, [wait(1), ...(bits ? [face(bits)] : []), goTo(pos), goTo(0), ...(bits ? [off()] : [])]);
  const sorter = (text, ...ifs) => xml(stack(text, goTo(0), forever(ifs)));

  window.RA.PROGRAMS = [
    { starter: xml(stack(NOTES[0], goTo(0))), solution: xml(stack('', goTo(0), goTo(FRONT), goTo(0))) },
    { starter: xml(stack(NOTES[1], goTo(0), goTo(BACK, 'clockwise'), goTo(0))), solution: xml(stack('', goTo(0), goTo(BACK), goTo(0))) },
    { starter: xml(stack(NOTES[2], goTo(0), when(6, [goTo(BACK), goTo(0)]))), solution: sorter('', sort(6, BACK)) },
    { starter: sorter(NOTES[3], sort(7, BACK)), solution: sorter('', sort(7, BACK, FACES.smile), sort(6, BACK, FACES.smile)) },
    { starter: sorter(NOTES[4], sort(7, BACK, FACES.smile)), solution: sorter('', sort(7, BACK, FACES.smile), sort(9, FRONT, FACES.sad)) },
    // The instruction's own program: yellow, green, red, in this order.
    { starter: sorter(NOTES[5]), solution: sorter('', sort(7, BACK, FACES.smile), sort(6, BACK, FACES.smile), sort(9, FRONT, FACES.sad)) },
  ];
})();
