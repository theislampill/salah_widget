'use strict';
const { cssTokens, declarations, signature } = require('./r003c-fan-syntax.cjs');

const maskImage = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';
const headerKey = tokens => JSON.stringify(tokens.map(({ type, value }) => [type, value]));
const fanSelector = headerKey(cssTokens('.atmo .anticrep'));

function authoredMaskMismatches(styles) {
  const fanRules = [];
  for (const css of styles) {
    let header = [];
    for (const token of cssTokens(css)) {
      if (token.type !== '{' && token.type !== ';') {
        if (token.type !== 'space' || (header.length && header.at(-1).type !== 'space')) header.push(token);
        continue;
      }
      if (header.at(-1)?.type === 'space') header.pop();
      if (token.type === '{' && headerKey(header) === fanSelector) {
        const rules = declarations(token.items);
        if (rules.some(({ property, value }) => property === 'background' &&
          value.some(item => item.type === 'function' && item.value.toLowerCase() === 'repeating-conic-gradient'))) {
          fanRules.push(rules);
        }
      }
      header = [];
    }
  }
  const expected = signature(cssTokens(maskImage));
  return ['-webkit-mask-image', 'mask-image'].flatMap(lane => {
    const matches = fanRules.length === 1 ? fanRules[0].filter(({ property }) => property === lane) : [];
    if (!matches.length) return [{ label: 'authored compatibility lane ' + lane }];
    if (matches.length !== 1 || signature(matches[0].value) !== expected) {
      return [{ label: 'authored mask lane ' + lane, detail: 'expected one declared ' + maskImage }];
    }
    return [];
  });
}

// Runs in the loaded document. CSSOM resolves the cascade and layout; the
// reference element normalizes CSS serialization in the same engine.
function browserChecks({ phase, forced, maskImage }) {
  const html = document.documentElement;
  const atmo = document.querySelector('.c > .atmo');
  const fan = atmo.querySelector('div.anticrep');
  const card = atmo.parentElement;
  const mismatches = [];
  const check = (ok, label, detail) => { if (!ok) mismatches.push({ label, detail }); };
  const difference = (actual, expected) => 'expected ' + expected + ', got ' + actual;
  const equals = (actual, expected, label) => check(actual === expected, label, difference(actual, expected));
  const near = (actual, expected, label, tolerance = 0.05) =>
    check(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance, label, difference(actual, expected));
  const box = element => element.getBoundingClientRect().toJSON();
  const explicit = phase === 'explicit class';
  equals(html.classList.contains('webfonts'), phase === 'loader applied', 'root font class at entry');
  if (explicit) html.classList.add('webfonts');
  const referenceHost = document.createElement('div');
  const reference = document.createElement('div');
  const expected = {
    visibility: 'visible', opacity: forced ? '0.64' : '0', position: 'absolute', right: 'auto', bottom: 'auto',
    'box-sizing': 'border-box', filter: 'blur(5px)', 'mix-blend-mode': 'screen',
    'overflow-x': 'visible', 'overflow-y': 'visible', 'writing-mode': 'horizontal-tb',
    'min-inline-size': '0px', 'max-inline-size': 'none', 'min-block-size': '0px', 'max-block-size': 'none',
    'background-image': 'repeating-conic-gradient(from 168deg,rgba(255,238,222,0) 0deg,' +
      'rgba(255,238,222,.12) 2.6deg,rgba(255,238,222,0) 6.5deg,rgba(255,238,222,0) 15deg)',
    'background-position': '0% 0%', 'background-size': 'auto', 'background-repeat': 'repeat',
    'background-origin': 'padding-box', 'background-clip': 'border-box', 'background-color': 'transparent',
    'background-attachment': 'scroll', 'transition-property': 'opacity', 'transition-duration': '1.6s',
    'transition-delay': '0s', 'transition-timing-function': 'ease', 'transition-behavior': 'normal',
    'mask-image': maskImage,
    'mask-mode': 'match-source', 'mask-position': '0% 0%', 'mask-size': 'auto', 'mask-repeat': 'repeat',
    'mask-origin': 'border-box', 'mask-clip': 'border-box', 'mask-composite': 'add'
  };
  for (const [name, value] of Object.entries(expected)) reference.style.setProperty(name, value);
  // Mask and background longhands above define one canonical engine-normalized value.
  // Document-level selectors should never change this serialization reference.
  reference.style.display = 'none';
  referenceHost.style.display = 'none';
  referenceHost.attachShadow({ mode: 'closed' }).append(reference);
  document.body.append(referenceHost);
  let group;
  let originalSelector;
  try {
    const style = getComputedStyle(fan);
    const referenceStyle = getComputedStyle(reference);
    const hidden = { box: box(fan), display: style.display, opacity: style.opacity, visibility: style.visibility,
      scalar: style.getPropertyValue('--anticrep').trim(), x: style.getPropertyValue('--antix').trim(),
      transform: style.transform, style: {} };
    equals(hidden.display, 'none', 'B computed display');
    near(hidden.box.width, 0, 'B box width');
    near(hidden.box.height, 0, 'B box height');
    equals(hidden.scalar, card.style.getPropertyValue('--anticrep').trim(), 'resolved scalar comes from card publication');
    check(/^\d+(?:\.\d+)?$/.test(hidden.scalar), 'fresh numeric scalar publication');
    near(Number(hidden.scalar), forced ? 0.64 : 0, 'published --anticrep', 0.00001);
    equals(hidden.x, card.style.getPropertyValue('--antix').trim(), 'resolved x comes from card publication');
    check(/^\d+(?:\.\d+)?%$/.test(hidden.x), 'fresh percentage x publication');
    near(parseFloat(hidden.x), 24.6, 'published --antix', 0.05);
    for (const name of Object.keys(expected)) {
      hidden.style[name] = style.getPropertyValue(name);
      const desired = referenceStyle.getPropertyValue(name);
      // For a hidden position:absolute box auto minimums can serialize as
      // either auto or zero, depending on engine. The exposed box is decisive.
      if (name.startsWith('min-') && hidden.style[name] === 'auto' && desired === '0px') continue;
      equals(hidden.style[name], desired, 'computed ' + name);
    }
    for (const name of Object.keys(expected).filter(name => name.startsWith('mask-') && name !== 'mask-mode')) {
      const alias = '-webkit-' + name;
      hidden.style[alias] = style.getPropertyValue(alias);
      equals(hidden.style[alias], referenceStyle.getPropertyValue(alias), 'computed ' + alias);
    }
    // Offline Moon transport may temporarily append a script to the head.
    const final = [...document.head.querySelectorAll(':scope > style, :scope > link[rel~="stylesheet"]')].at(-1);
    const offline = location.pathname.endsWith('/offline.html');
    const activeEntries = [...document.querySelectorAll('link[rel~="stylesheet"]')];
    equals(activeEntries.length, offline ? 1 : 2, 'stylesheet inventory');
    const bound = offline ? final?.tagName === 'STYLE' :
      final?.tagName === 'LINK' && new URL(final.href).origin === location.origin &&
      new URL(final.href).pathname === '/real-sky/native-sky.css';
    check(bound, 'generated sheet binding');
    check(bound && final.sheet && !final.disabled && !final.sheet.disabled &&
      matchMedia(final.media || 'all').matches, 'generated sheet active on screen');
    group = [...(bound ? final.sheet?.cssRules ?? [] : [])].find(rule =>
      rule.selectorText?.split(',').map(value => value.trim()).includes('.atmo .anticrep') &&
      rule.style.getPropertyValue('display') === 'none' && rule.style.getPropertyPriority('display') === 'important');
    check(!!group, 'active generated hide group');
    if (!group) return { phase, hidden, mismatches };

    // Isolated A1 geometry control. Remove the fan selector only, from the
    // real screen rule, then restore it even if an observation fails.
    originalSelector = group.selectorText;
    group.selectorText = originalSelector.split(',').filter(selector => selector.trim() !== '.atmo .anticrep').join(',');
    const exposed = { box: box(fan), card: box(card), atmo: box(atmo), display: style.display,
      visibility: style.visibility, opacity: style.opacity, transform: style.transform,
      mask: style.maskImage, limits: Object.fromEntries(['min-inline-size', 'max-inline-size', 'min-block-size',
        'max-block-size', 'min-width', 'max-width', 'min-height', 'max-height'].map(name => [name, style.getPropertyValue(name)])) };
    equals(exposed.display, 'block', 'A1 computed display');
    equals(exposed.visibility, 'visible', 'A1 visibility');
    near(Number(exposed.opacity), forced ? 0.64 : 0, 'A1 computed opacity', 0.00001);
    near(exposed.card.width, 325, 'card width');
    near(exposed.card.height, 530, 'card height');
    near(exposed.atmo.x - exposed.card.x, 1, 'atmosphere inset x');
    near(exposed.atmo.y - exposed.card.y, 1, 'atmosphere inset y');
    near(exposed.atmo.width, 323, 'atmosphere padding width');
    near(exposed.atmo.height, 528, 'atmosphere padding height');
    near(exposed.box.width, 560, 'used fan width');
    near(exposed.box.height, 560, 'used fan height');
    const transform = exposed.transform === 'none' ? new DOMMatrix() : new DOMMatrix(exposed.transform);
    check(transform.is2D && transform.a === 1 && transform.b === 0 && transform.c === 0 && transform.d === 1,
      'centering transform must be translation only');
    near(transform.e, -280, 'horizontal centering translation');
    near(transform.f, -280, 'vertical centering translation');
    const centerX = exposed.box.x + exposed.box.width / 2 - exposed.atmo.x;
    const centerY = exposed.box.y + exposed.box.height / 2 - exposed.atmo.y;
    near(centerX, 79.46, 'fan center x');
    near(centerY, 644.16, 'fan center y');
    const stops = [...exposed.mask.matchAll(/(?:^|[^\w])([\d.]+)%/g)].map(match => Number(match[1]));
    check(JSON.stringify(stops) === '[6,30,60]', 'computed radial stops');
    const cutoff = centerY - Math.hypot(exposed.box.width / 2, exposed.box.height / 2) * stops[2] / 100;
    near(cutoff, 406.57, 'unblurred mask cutoff');
    const atmoStyle = getComputedStyle(atmo);
    equals(atmoStyle.overflowX, 'hidden', 'horizontal atmosphere crop');
    equals(atmoStyle.overflowY, 'hidden', 'vertical atmosphere crop');
    return { phase, hidden, exposed, centerX, centerY, cutoff, mismatches };
  } finally {
    if (originalSelector) group.selectorText = originalSelector;
    referenceHost.remove();
    if (explicit) html.classList.remove('webfonts');
  }
}

module.exports = { authoredMaskMismatches, browserChecks, maskImage };
