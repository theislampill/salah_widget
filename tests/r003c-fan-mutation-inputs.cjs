'use strict';
const assert = require('node:assert/strict');

function replaceOnce(source, from, to) {
  const position = source.indexOf(from);
  assert.ok(position !== -1 && source.indexOf(from, position + from.length) === -1, 'one mutation anchor: ' + from);
  return source.slice(0, position) + to + source.slice(position + from.length);
}

const fanTag = '<div class="anticrep">';
const fanNode = fanTag + '</div>';
const atmoTag = '<div class="atmo" aria-hidden="true">';
const style = rule => html => replaceOnce(html, '</title>', '</title><style>' + rule + '</style>');
function withMarker(rule,seed) {
  if (!seed) return rule;
  assert.match(seed.id,/^[a-z0-9-]+$/);
  const end = rule.lastIndexOf('}');
  assert.ok(end >= 0,'seeded rule has a declaration block');
  return rule.slice(0,end) + ';--r003c-seed:' + seed.id + rule.slice(end);
}
function authored(rule,seed) {
  const change = html => {
    // This is bounded fixture construction, never a CSS acceptance decision.
    const matches = [...html.matchAll(/\.atmo \.anticrep\{position:absolute;[^{}]*\}/g)];
    assert.equal(matches.length,1,'one governing fan rule mutation anchor');
    const end = matches[0].index + matches[0][0].length;
    return html.slice(0,end) + withMarker(rule,seed) + html.slice(end);
  };
  return Object.assign(change,{seed});
}
function fanInline(declaration,seed) {
  return Object.assign(html => replaceOnce(html,fanTag,'<div class="anticrep" style="' + declaration +
    (seed ? ';--r003c-seed:' + seed.id : '') + '">'),{seed});
}
const atmoInline = declaration => html => replaceOnce(html, atmoTag,
  '<div class="atmo" aria-hidden="true" style="' + declaration + '">');

const maskChanges = {
  image: 'none', mode: 'luminance', position: '10px', size: '10px', repeat: 'no-repeat',
  origin: 'content-box', clip: 'no-clip', composite: 'subtract'
};
const changedValues = {
  display: 'block', visibility: 'collapse', opacity: '.37', '--anticrep': '1', '--antix': '75%',
  mask: 'none', '-webkit-mask': 'none',
  ...Object.fromEntries(Object.entries(maskChanges).map(([key, value]) => ['mask-' + key, value])),
  ...Object.fromEntries(Object.entries(maskChanges).filter(([key]) => key !== 'mode').map(([key, value]) =>
    ['-webkit-mask-' + key, key === 'composite' ? 'source-in' : key === 'clip' ? 'content-box' : value])),
  position: 'fixed', top: '118%', right: '8px', bottom: '8px', left: '10px', width: '600px', height: '600px',
  'box-sizing': 'content-box', transform: 'none', filter: 'none', 'mix-blend-mode': 'normal',
  'overflow-x': 'hidden', 'overflow-y': 'hidden',
  background: 'none', 'background-image': 'none', 'background-position': 'top', 'background-size': '10px',
  'background-repeat': 'no-repeat', 'background-origin': 'content-box', 'background-clip': 'content-box',
  'background-color': 'red', 'background-attachment': 'fixed',
  transition: 'none', 'transition-property': 'none', 'transition-duration': '2s',
  'transition-delay': '1s', 'transition-timing-function': 'linear', 'transition-behavior': 'allow-discrete'
};

const cssEscape = char => '\\' + char.codePointAt(0).toString(16) + ' ';
const htmlEscape = char => '&#x' + char.codePointAt(0).toString(16) + ';';
const later = (rule,seed) => Object.assign(html => replaceOnce(html,'</body>','<style>' + withMarker(rule,seed) + '</style></body>'),{seed});
const namedMutation = property => property.startsWith('--') ? property : property.toUpperCase();

function generatedVariants(property,value) {
  const selector = '.c .atmo .anticrep';
  const declaration = property + ':' + value;
  const escaped = cssEscape(property[0]) + property.slice(1);
  let sequence = 0;
  const seed = () => ({kind:'property',id:'family-' + property.replace(/^-+/,'') + '-' + (++sequence),
    property,value,target:'fan',stage:property === 'display' ? 'hidden' : 'exposed'});
  return [
    authored(selector + '{' + declaration + '!important}',seed()),
    authored(selector + '{' + escaped + ':' + value + '!important}',seed()),
    authored(selector + '{' + namedMutation(property) + ':' + value + '!IMPORTANT}',seed()),
    authored(selector + '{\n\t' + property + '\t : \n' + value + ' \t! important \n}',seed()),
    authored(selector + '{' + property + '/**/:/**/' + value + '/**/!/**/important}',seed()),
    later('.atmo .anticrep{' + declaration + '!important}',seed()),
    authored('DIV.c > DIV.atmo[aria-hidden="true"] > DIV.anticrep{' + declaration + '!important}',seed()),
    fanInline(declaration + '!important',seed()),
    fanInline(htmlEscape(property[0]) + property.slice(1) + '&colon;' + value + '&excl;important',seed()),
    fanInline(escaped + '&#58;initial; ' + declaration + '!important',seed()),
    authored(selector + '{' + property + ':initial;' + declaration + '!important}',seed())
  ];
}

module.exports = { replaceOnce, fanTag, fanNode, atmoTag, style, authored, fanInline, atmoInline,
  changedValues, cssEscape, generatedVariants, withMarker };
