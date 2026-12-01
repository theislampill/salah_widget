'use strict';
const assert = require('node:assert/strict');
const { replaceOnce } = require('./r003c-fan-mutation-inputs.cjs');

// Exercise the suppressed and diagnostic states on both real entries.
const fanRule = /\.atmo \.anticrep\{position:absolute;[^{}]+\}/g;
function fan(name, rewrite) {
  return { name, apply({ html, sheet }) {
    const matches = html.match(fanRule);
    assert.equal(matches?.length, 1, name + ' must address one authored fan rule');
    const changed = rewrite(matches[0]);
    assert.notEqual(changed, matches[0], name + ' must change its rule');
    return { html: replaceOnce(html, matches[0], changed), sheet };
  } };
}
function token(name, before, after) {
  return fan(name, rule => replaceOnce(rule, before, after));
}
function maskStop(name, color) {
  return fan(name, rule => {
    const stop = '#000 6%';
    assert.equal(rule.split(stop).length, 3, 'address both authored mask lanes');
    return rule.replaceAll(stop, color + ' 6%');
  });
}
const mask = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';
const generatedHide = '.atmo .airglow,.atmo .aurora,.atmo .scatter,.atmo .belt,.atmo .anticrep,.atmo>.sun{display:none!important}';

function generated(name, hide) {
  return { name, apply({ entry, html, sheet }) {
    const changed = replaceOnce(sheet, generatedHide, hide);
    return { html: entry === 'offline.html' ? replaceOnce(html, sheet, changed) : html, sheet: changed };
  } };
}
function wrapper(name, style) {
  return { name, apply({ html, sheet }) {
    const card = '<div class="c sky-pending sky-initializing">';
    const beforeScripts = '\n</div>\n\n<script';
    const wrapped = replaceOnce(html, card, '<div style="' + style + '">' + card);
    return { html: replaceOnce(wrapped, beforeScripts, '\n</div></div>\n\n<script'), sheet };
  } };
}

const equivalents = [
  maskStop('mask-six-digit-black', '#000000'),
  maskStop('mask-opaque-rgba-black', 'rgba(0,0,0,1)'),
  fan('media-all-wrapper', rule => '@media all{' + rule + '}'),
  fan('supports-wrapper', rule => '@supports (display: block){' + rule + '}'),
  token('fan-selector-list', '.atmo .anticrep{', '.atmo .anticrep,.r003c-absent{'),
  token('background-image-longhand', 'background:', 'background-image:'),
  { name: 'atmosphere-zero-px-inset', apply({ html, sheet }) {
    return { html: replaceOnce(html, '.atmo{position:absolute;inset:0;', '.atmo{position:absolute;inset:0px;'), sheet };
  } },
  token('transition-reordered', 'transition:opacity 1.6s', 'transition:1.6s opacity'),
  token('transition-explicit-defaults', 'transition:opacity 1.6s', 'transition:opacity 1.6s ease 0s'),
  token('dimensions-in-points', 'width:560px;height:560px;', 'width:420pt;height:420pt;'),

  fan('unrelated-supports-rule', rule => rule + '@supports (display:grid){.r003c-absent{display:grid}}'),
  token('dimensions-in-picas', 'width:560px;height:560px;', 'width:35pc;height:35pc;'),
  token('width-calculation', 'width:560px;', 'width:calc(500px + 60px);'),
  token('height-custom-property', 'height:560px;', '--fan-height:560px;height:var(--fan-height);'),
  token('filter-points', 'blur(5px)', 'blur(3.75pt)'),
  token('transition-milliseconds', 'opacity 1.6s', 'opacity 1600ms'),
  token('top-decimal-percent', 'top:122%;', 'top:122.00%;'),
  token('property-case', 'position:absolute;', 'POSITION:absolute;'),
  token('blend-mode-case', 'mix-blend-mode:screen;', 'mix-blend-mode:SCREEN;'),
  token('escaped-selector', '.atmo .anticrep{', '.atmo .\\61 nticrep{'),
  token('selector-child', '.atmo .anticrep{', '.atmo > .anticrep{'),
  token('background-transparent-stop', 'rgba(255,238,222,0) 0deg', 'rgba(255,238,222,0%) 0deg'),
  token('opacity-fallback-decimal', 'var(--anticrep,0)', 'var(--anticrep,0.00)'),
  fan('both-mask-shorthands', rule => rule.replaceAll('mask-image:', 'mask:')),
  fan('inherited-mask-variable', rule => {
    assert.equal(rule.split(mask).length, 3, 'both lanes use the inherited gradient');
    return '.atmo{--r003c-gradient:' + mask + '}' + rule.replaceAll(mask, 'var(--r003c-gradient)');
  }),
  generated('nested-active-generated-hide', '@supports (display:block){@media all{' + generatedHide + '}}'),
  generated('generated-hide-functional-selector-list',
    generatedHide.replace('.atmo .anticrep', '.atmo :is(.anticrep,.r003c-absent)')),
  token('individual-translate', 'transform:translate(-50%,-50%)', 'translate:-50% -50%'),
  fan('computed-publication-indirection', rule => '.atmo{--r003c-scalar:var(--anticrep);--r003c-x:var(--antix)}' +
    replaceOnce(rule, '{position:absolute;', '{--anticrep:calc(var(--r003c-scalar));--antix:calc(var(--r003c-x));position:absolute;')),
  wrapper('boxless-card-wrapper', 'display:contents'),
  wrapper('zero-size-visible-overflow-wrapper', 'width:0;height:0;overflow:visible')
];

module.exports = { equivalents };
