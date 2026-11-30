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
const authored = rule => html => html.replace('</style>', rule + '</style>');
const fanInline = declaration => html => replaceOnce(html, fanTag, '<div class="anticrep" style="' + declaration + '">');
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
const later = rule => html => replaceOnce(html, '</body>', '<style>' + rule + '</style></body>');
const namedMutation = property => property.startsWith('--') ? property : property.toUpperCase();

function generatedVariants(property, value) {
  const selector = '.c .atmo .anticrep';
  const declaration = property + ':' + value;
  const escaped = cssEscape(property[0]) + property.slice(1);
  return [
    authored(selector + '{' + declaration + '!important}'),
    authored(selector + '{' + escaped + ':' + value + '!important}'),
    authored(selector + '{' + namedMutation(property) + ':' + value + '!IMPORTANT}'),
    authored(selector + '{\n\t' + property + '\t : \n' + value + ' \t! important \n}'),
    authored(selector + '{' + property + '/**/:/**/' + value + '/**/!/**/important}'),
    later('.atmo .anticrep{' + declaration + '!important}'),
    authored('DIV.c > DIV.atmo[aria-hidden="true"] > DIV.anticrep{' + declaration + '!important}'),
    fanInline(declaration + '!important'),
    fanInline(htmlEscape(property[0]) + property.slice(1) + '&colon;' + value + '&excl;important'),
    fanInline(escaped + '&#58;initial; ' + declaration + '!important'),
    authored(selector + '{' + property + ':initial;' + declaration + '!important}')
  ];
}

module.exports = { replaceOnce, fanTag, fanNode, atmoTag, style, authored, fanInline, atmoInline,
  changedValues, cssEscape, generatedVariants };
