'use strict';

// Static portion of the phase-1 P1 matrix. Each emitted manifest is for one engine and DPR.
// Compare cells only after the default browser capture has passed its sensitivity control.
const { parseArgs } = require('node:util');
const { createHash } = require('node:crypto');
const { values: args } = parseArgs({ options: {
  suite: { type: 'string' }, tier: { type: 'string', default: 'refined' },
  arm: { type: 'string', default: 'B0' }, phase: { type: 'string', default: 'gibbous' },
  repeats: { type: 'string', default: '20' }, 'pair-context': { type: 'boolean' },
  'list-scenes': { type: 'boolean' },
} });

const phases = [.01, .04, .08, .15, .314, .5, .75, .85, .99];
const relevantPhases = [.08, .314, .5, .85, .99];
const altitudes = [-30, -6, -4, -3, -2.05, -2, -1.95, -1.5, -1, -.5, 0, 1, 2, 3, 4, 6, 10];
const weather = [
  ['clear', {}],
  ['partly', { code: 2, cover: 50 }],
  ['overcast', { code: 3, cover: 100 }],
  ['fog', { code: 45 }],
  ['haze', { visibility: 5000, humidity: 90 }],
  ['twilight', {}, '2026-11-15T11:05:00Z'],
];
const capture = (id, spec = {}) => ({ id, tier: args.tier, arm: args.arm, ...spec });
const code = n => String(n).replace('-', 'm').replace('.', 'p');
const arms = ['B0', 'B0-T', 'B1c', 'B1c-T', 'B4', 'B4-T', 'B6', 'B6-T'];
const partly = { f: .85, wax: false, weather: { code: 2, cover: 50 } };
const strapText = 'Fixture long weather text for 128 px header strap';
const noFilter = '.h .e,.h .wt {backdrop-filter:none !important; -webkit-backdrop-filter:none !important}';
const wideNoFilter = { ...partly, weatherText: strapText, style: noFilter, noStrapFilter: true, mechanismOnly: true };

function pair(id, spec) {
  const scene = { ...spec, contextGroup: spec.contextGroup ?? id };
  return [
    capture(id, scene),
    capture(id + '-repeat', scene),
    capture(id + '-reference', { ...scene, tier: 'refined', arm: 'B0', reference: true }),
  ];
}

function matched(id, spec) {
  const scene = { ...spec, contextGroup: id };
  return [
    ...arms.map(arm => capture(id + '-' + arm.toLowerCase(), {
      ...scene, arm, owners: arm === 'B0', samePageRepeat: arm === 'B0',
    })),
    capture(id + '-b0-repeat', { ...scene, arm: 'B0' }),
    capture(id + '-reference', { ...scene, tier: 'refined', arm: 'B0', reference: true }),
    capture(id + '-offset', { ...scene, f: .01, arm: 'B0' }),
    capture(id + '-physical', { ...scene, alt: 20, arm: 'B0', twilight: false }),
    ...(!scene.mechanismOnly ? [capture(id + '-sky-only', { ...scene, arm: 'B0', skyOnly: true })] : []),
  ];
}

const matrixScenes = Object.fromEntries([
  ...phases.flatMap(f => [true, false].map(wax => ['clear-f' + code(f) + (wax ? 'x' : 'n'), { f, wax }])),
  ['owner', { owner: true }],
  ...weather.flatMap(([name, fixture, instant]) => [.314, .85, .99].map(f => [
    'weather-' + name + '-f' + code(f), { weather: fixture, f, wax: f !== .85, instant, twilight: name === 'twilight' },
  ])),
  ...relevantPhases.flatMap(f => altitudes.map(alt => [
    'transition-f' + code(f) + '-a' + code(alt), { f, alt, wax: f !== .5 && f !== .85 },
  ])),
]);

const suites = {
  'p1-baseline': () => {
    if (args['list-scenes']) return Object.keys(matrixScenes);
    if (!Object.hasOwn(matrixScenes, args.phase)) throw Error('Unknown P1 matrix scene; use --list-scenes');
    const id = args.phase;
    const scene = { ...matrixScenes[id], contextGroup: id, arm: 'B0' };
    return [
      ...pair(id, scene),
      capture(id + '-offset', { ...scene, f: .01 }),
      capture(id + '-physical', { ...scene, alt: 20, twilight: false }),
      capture(id + '-sky-only', { ...scene, skyOnly: true }),
    ];
  },
  'p1-matrix': () => {
    if (args['list-scenes']) return Object.keys(matrixScenes);
    if (!Object.hasOwn(matrixScenes, args.phase)) throw Error('Unknown P1 matrix scene; use --list-scenes');
    return matched(args.phase, matrixScenes[args.phase]);
  },
  'leg-clear': () => phases.flatMap(f => [true, false].flatMap(wax =>
    pair('f' + code(f) + (wax ? 'x' : 'n'), { f, wax }))),
  'leg-owner': () => [
    ...pair('owner', { owner: true }),
    capture('owner-control-up', { owner: true, alt: 20 }),
    capture('owner-offset', { owner: true, f: .01 }),
  ],
  'leg-weather': () => weather.flatMap(([name, fixture, instant]) => {
    const cell = { weather: fixture, instant, twilight: name === 'twilight' };
    return [
      capture(name + '-offset', { ...cell, f: .01 }),
      ...[.314, .85, .99].flatMap(f => pair(name + '-f' + code(f), { ...cell, f, wax: f !== .85 })),
    ];
  }),
  'transition-static': () => relevantPhases.flatMap(f => altitudes.flatMap(alt => pair(
    'f' + code(f) + '-a' + code(alt), { f, alt, wax: f !== .5 && f !== .85 }
  ))),
  'transition-motion': () => [
    [.314, '2026-11-03T05:42:00Z'],
    [.99, '2026-11-26T23:56:00Z'],
  ].flatMap(([f, instant]) => [false, true].map(reducedMotion => capture(
    'motion-f' + code(f) + (reducedMotion ? '-reduced' : '-full'),
    { owner: true, f, wax: false, instant, motion: true, reducedMotion }
  ))),
  'twilight-literal-control': () => pair('twilight-literal-f0p85', {
    f: .85, wax: false, instant: '2026-11-15T11:05:00Z', twilight: true,
  }),
  'surf-worker-mutant': () => {
    const scene = { f: .85, wax: false, contextGroup: 'surf-worker-mutant' };
    return [
      ...['initial', 'refined'].flatMap(tier => [
        capture(`surf-${tier}-b0`, { ...scene, tier, arm: 'B0', samePageRepeat: true }),
        capture(`surf-${tier}-mutant`, { ...scene, tier, arm: 'B4-worker-only' }),
        capture(`surf-${tier}-offset`, { ...scene, tier, arm: 'B0', f: .01 }),
      ]),
      capture('surf-reference', { ...scene, tier: 'refined', arm: 'B0', reference: true }),
    ];
  },
  'opacity-coverage-mutant': () => {
    const scene = { f: .85, wax: false, contextGroup: 'opacity-coverage-mutant' };
    const seedStar = { x: 304, y: 55 };
    return [
      capture('opacity-b0', { ...scene, tier: 'initial', arm: 'B0', samePageRepeat: true }),
      capture('opacity-b0-seeded', { ...scene, tier: 'initial', arm: 'B0', seedStar }),
      capture('opacity-mutant-seeded', { ...scene, tier: 'initial', arm: 'opacity-mutant', seedStar }),
      capture('opacity-reference', { ...scene, tier: 'refined', arm: 'B0', reference: true }),
      capture('opacity-offset', { ...scene, tier: 'initial', arm: 'B0', f: .01 }),
      capture('opacity-sky-only', { ...scene, tier: 'initial', arm: 'B0', skyOnly: true }),
    ];
  },
  'candidate-focus': () => {
    const moonAway = '.sky .moon,.sky .moon-mask-geometry {translate:0 60px}';
    const scenes = {
      gibbous: { f: .85, wax: false },
      full: { f: .99 },
      partly,
      'partly-wide': { ...partly, weatherText: strapText, mechanismOnly: true },
      'partly-wide-no-filter': wideNoFilter,
      'partly-wide-moon-away': { ...partly, weatherText: strapText, style: moonAway, mechanismOnly: true },
      'partly-no-filter': { ...partly, style: noFilter, noStrapFilter: true, mechanismOnly: true },
      'partly-moon-away': { ...partly, style: moonAway, mechanismOnly: true },
      'partly-hour-left': { ...partly, hour: -180, mechanismOnly: true },
      'partly-hour-right': { ...partly, hour: 180, mechanismOnly: true },
      twilight: { f: .85, wax: false, instant: '2026-11-15T11:05:00Z', twilight: true },
      owner: { owner: true },
    };
    if (!Object.hasOwn(scenes, args.phase)) throw Error('Unknown candidate comparison scene');
    return matched(args.phase, scenes[args.phase]);
  },
  'andon-reciprocal': () => {
    const seed = '140-20261127-reciprocal-v1';
    const orderKey = label => createHash('sha256').update(seed + '/' + label).digest('hex');
    const blocks = Array.from({ length: 6 }, (_, index) => index + 1);
    const shamFirst = new Set([...blocks].sort((a, b) => orderKey('pair/' + a).localeCompare(orderKey('pair/' + b))).slice(0, 3));
    return blocks.sort((a, b) => orderKey(a).localeCompare(orderKey(b))).flatMap(block => {
      const order = block <= 3 ? ['B0', 'B4-T'] : ['B4-T', 'B0'];
      const prefix = 'andon-' + block;
      const pairs = [['sham', ['B0', 'B0']], ['candidate', order]];
      if (!shamFirst.has(block)) pairs.reverse();
      return pairs.flatMap(([kind, pair]) => {
        const group = prefix + '-' + kind;
        return pair.map((arm, index) => capture(group + '-' + 'ab'[index], {
          ...wideNoFilter, tier: 'initial', arm, contextGroup: group,
          seed, block, owners: index === 0, samePageRepeat: true, uiSignature: true,
        }));
      });
    });
  },
  'andon-compositor': () => ['h', 'arc'].flatMap(selector => [1, 2].map(repeat => capture(
    'andon-compositor-' + selector + '-' + repeat, {
      ...wideNoFilter, tier: 'initial', arm: 'B0', compositorNoop: '.' + selector,
      owners: true, samePageRepeat: true, uiSignature: true,
    }
  ))),
  'andon-b0-ordinal': () => Array.from({ length: 20 }, (_, index) => {
    const block = index + 1;
    const contextGroup = 'ordinal-' + String(block).padStart(2, '0');
    return ['a', 'b'].map((suffix, ordinal) => capture(contextGroup + '-' + suffix, {
      ...wideNoFilter, tier: 'initial', arm: 'B0', contextGroup,
      seed: '140-20261127-b0-only-ordinal-v1', block, owners: ordinal === 0, samePageRepeat: true, uiSignature: true,
    }));
  }).flat(),
  'andon-compositor-bracketed': () => [1, 2].flatMap(repeat => ['untreated', 'h', 'arc'].map(selector => capture(
    'andon-compositor-' + selector + '-' + repeat, {
      ...wideNoFilter, tier: 'initial', arm: 'B0', compositorNoop: selector === 'untreated' ? selector : '.' + selector,
      owners: true, uiSignature: true,
    }
  ))),
  'buckle-noop': () => [capture('buckle-noop-gibbous', { f: .85, wax: false, headerNoop: true })],
  'buckle-baseline': () => {
    const matrix = { gibbous: { f: .85, wax: false }, thin: { f: .08 },
      full: { f: .99 }, owner: { owner: true } };
    const scene = matrix[args.phase];
    const repeats = Number(args.repeats);
    if (!Object.hasOwn(matrix, args.phase) || !Number.isInteger(repeats) || repeats < 1 || repeats > 20) {
      throw new Error('Buckle manifest requires a named phase and 1 to 20 repeat pairs of each type');
    }
    // B0 alone requests the deliberately sensitive gain control. Every other
    // arm here is an exact test copy of the corresponding normative rule.
    const candidate = args.arm === 'B0' ? 'control' : args.arm;
    if (candidate !== 'control' && !arms.includes(candidate)) throw new Error('Unknown buckle comparison arm');
    return Array.from({ length: repeats }, (_, i) => {
      const id = 'rim-' + String(i + 1).padStart(2, '0');
      const paired = kind => args['pair-context'] ? { contextGroup: id + '-' + kind, uiSignature: true } : {};
      const a = [
        capture(id + '-same-a', { ...scene, ...paired('same'), arm: 'B0', samePageRepeat: !!args['pair-context'] }),
        capture(id + '-same-b', { ...scene, ...paired('same'), arm: 'B0' }),
      ];
      const order = i % 2 === 0 ? ['B0', candidate] : [candidate, 'B0'];
      const b = order.map((arm, index) => capture(id + '-changed-' + 'ab'[index], {
        ...scene, ...paired('changed'), arm, samePageRepeat: args['pair-context'] && arm === 'B0',
      }));
      return i % 2 === 0 ? [...a, ...b] : [...b, ...a];
    }).flat();
  },
  'out-witness': () => {
    const normal = { f: .85, wax: false, weather: { code: 2, cover: 50 }, owners: true };
    const variants = [
      ['normal', normal],
      ['no-filter', { ...normal, style: '.h .e,.h .wt {backdrop-filter:none !important; -webkit-backdrop-filter:none !important}' }],
      ['moon-away', { ...normal, style: '.sky .moon,.sky .moon-mask-geometry { translate:0 60px }' }],
      ['wide', { ...normal, weatherText: 'Fixture long weather text for 128 px header strap' }],
      ['wide-no-filter', { ...normal, weatherText: 'Fixture long weather text for 128 px header strap',
        style: '.h .e,.h .wt {backdrop-filter:none !important; -webkit-backdrop-filter:none !important}' }],
      ['far-left', { ...normal, hour: -180 }],
      ['far-right', { ...normal, hour: 180 }],
      ['clear-full', { f: .99, owners: true }],
    ];
    return variants.flatMap(([id, spec]) => [
      capture(id + '-b0-a', { ...spec, arm: 'B0' }),
      capture(id + '-control', { ...spec, arm: 'control' }),
      capture(id + '-b0-b', { ...spec, arm: 'B0' }),
    ]);
  },
};

if (!Object.hasOwn(suites, args.suite)) {
  throw new Error('Specify --suite ' + Object.keys(suites).join('|'));
}
console.log(JSON.stringify(suites[args.suite](), null, 2));

