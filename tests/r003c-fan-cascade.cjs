'use strict';
const { createHash } = require('node:crypto');
const { parseDocument } = require('./r003c-fan-syntax.cjs');

const generatedSheet = 'real-sky/native-sky.css';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const normalizeLines = text => text.replace(/\r\n?/g, '\n');

// The digest belongs to the original input, never to the smaller synthetic
// fixture used by the Node tests. No CSS is evaluated here.
function prepareEntry(entry, html, sheet, pins = {}) {
  const facts = Object.entries({ entrySha256: html, sheetSha256: sheet }).map(([name, bytes]) => {
    const actual = digest(bytes);
    const expected = pins[name];
    return expected === undefined || expected === actual
      ? { name, status: 'ESTABLISHED', actual }
      : { name, status: 'FAIL', actual, expected };
  });
  let fixture;
  let detail;
  let located = false;
  try {
    const document = parseDocument(html.toString());
    fixture = document.fixture;
    const final = document.head.children.at(-1);
    if (entry === 'index.html') {
      located = final?.tag === 'link' && final.attrs.get('href') === generatedSheet &&
        final.attrs.get('rel')?.trim().toLowerCase() === 'stylesheet';
      detail = 'final direct head child links to ' + generatedSheet;
    } else if (entry === 'offline.html') {
      located = final?.tag === 'style' && normalizeLines(final.css) === normalizeLines(sheet.toString());
      detail = 'final direct head style contains the generated sheet (line endings normalized)';
    }
    if (!located) detail = 'generated sheet binding outside the recognized entry form';
  } catch (error) {
    detail = 'entry outside bounded HTML reader: ' + error.message.split('\n')[0];
  }
  facts.push({ name: 'generatedSheetBinding', status: located ? 'ESTABLISHED' : 'NEEDS-ENGINE', detail });
  return {
    status: facts.some(fact => fact.status === 'FAIL') ? 'FAIL' : 'NEEDS-ENGINE',
    presentation: 'UNMEASURED',
    facts,
    fixture
  };
}

module.exports = { prepareEntry };
