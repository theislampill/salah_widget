'use strict';
// Offline coverage and controls. The readback tool checks the corresponding public records.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const readFile = file => fs.readFileSync(path.join(root, file), 'utf8');
const indexText = readFile('docs/state-contracts/CLOSURE_INDEX.md');
const WITNESSES = 'Proposed G-14 certificate scope witnesses';
const DISPOSITIONS = 'Proposed G-14 contract line dispositions';
const DELIVERIES = 'Merged delivery of the FINAL-DELIVERED certificates';
const falseField = /\bwholeContractComplete\b["'`*_\s]*(?::|=|\bis\b|\bremains\b)["'`*_\s]*false\b/gi;

function rows(text, title) {
  const heading = '\n## ' + title + '\n';
  const start = text.indexOf(heading);
  assert.ok(start >= 0, 'missing index section ' + title);
  const end = text.indexOf('\n## ', start + heading.length);
  const section = text.slice(start, end < 0 ? undefined : end);
  const [header, ...body] = section.split('\n').filter(line => line.startsWith('| '));
  const cells = line => line.slice(2, -2).split(' | ').map(value => value.trim());
  const keys = cells(header);
  return body.map(line => {
    const values = line.slice(2, -2).split(' | ');
    // Exact source quotations may themselves be Markdown table rows.
    const quoted = keys.findIndex(key => key === 'Quoted line' || key === 'Certificate excerpt');
    if (quoted >= 0 && values.length > keys.length) {
      const count = 1 + values.length - keys.length;
      values.splice(quoted, count, values.slice(quoted, quoted + count).join(' | '));
    }
    assert.equal(values.length, keys.length, 'table row shape: ' + line);
    return Object.fromEntries(keys.map((key, i) => [key, values[i]]));
  });
}

function quote(cell) {
  assert.match(cell, /^`` [\s\S]* ``$/, 'expected exact quoted text');
  return cell.slice(3, -3);
}

// These immutable comment IDs distinguish a boundary the certificate actually accepted
// from an index author choosing to label an arbitrary line "retained".
const retainedLimits = new Map([
  ['6889716103', 'A1-07 and A1-16: partly'], ['6889975516', 'No pixel identity is claimed.'],
  ['6892806875', 'it was not observed in a natural scene.'], ['7119252340', '`wholeContractComplete` is not asserted.'],
  ['7119129445', '`wholeContractComplete` is not asserted.'],
  ['7350017954', 'The R0028 record retains `wholeContractComplete: false`.'],
]);
const historicalStatements = new Set(['6844814360', '6844979120', '6845125534', '6859282902',
  '6860164878', '6860166513', '6861511641', '6862449283']);

// Record the physical span of each declaration in the complete document. The field,
// separator and value may occupy different lines in prose, Markdown or JSON.
function completionSpans(finals, read) {
  const spans = new Map();
  for (const {Contract} of finals.values()) {
    const source = read(Contract).replace(/\r\n?/g, '\n');
    const lines = source.split('\n');
    let offset = 0;
    let line = 1;
    for (const match of source.matchAll(falseField)) {
      const start = line + source.slice(offset, match.index).split('\n').length - 1;
      line = start + match[0].split('\n').length - 1;
      offset = match.index + match[0].length;
      const locator = start === line ? String(start) : start + '-' + line;
      spans.set(Contract + ':' + locator, lines.slice(start - 1, line));
    }
  }
  return spans;
}

function check(text, read = readFile) {
  const finals = new Map();
  for (const row of rows(text, 'Certificates')) {
    assert.match(row.WO, /^R[0-9A-F]{4}$/);
    assert.match(row.Comment, /^\d{8,}$/);
    assert.equal(row.Contract, 'docs/state-contracts/' + row.WO + '.md');
    assert.ok(['CLOSE', 'FINAL', 'FINAL-DELIVERED'].includes(row.Kind), 'unrecognized certificate kind');
    if (row.Kind === 'CLOSE') {
      assert.ok(!row.Marker.includes('FINAL-CERTIFICATE'), 'final marker labelled CLOSE');
      continue;
    }
    const marker = row.Kind === 'FINAL' ? ':' : ' -->';
    assert.equal(row.Marker, '`<!-- ' + row.WO + '-FINAL-CERTIFICATE' + marker + '`');
    if (row.Kind === 'FINAL') assert.match(row['Bound commit'], /^[0-9a-f]{40}$/);
    else assert.equal(row['Bound commit'], '-');
    assert.ok(!finals.has(row.WO), 'duplicate final for ' + row.WO);
    finals.set(row.WO, row);
  }
  const delivered = new Set([...finals.values()].filter(r => r.Kind === 'FINAL-DELIVERED').map(r => r.WO));
  assert.deepEqual(new Set(rows(text, DELIVERIES).map(row => row.WO)), delivered, 'delivery coverage');
  const witnesses = new Map();
  for (const row of rows(text, WITNESSES)) {
    const cert = finals.get(row.WO);
    assert.ok(cert && cert.Comment === row['Final comment'], 'scope witness certificate');
    const key = row.WO + ':' + row.Disposition;
    assert.ok(!witnesses.has(key), 'duplicate scope witness');
    assert.ok(['SUPERSEDED', 'RETAINED-BOUNDED'].includes(row.Disposition), 'invalid scope disposition');
    assert.ok(quote(row['Certificate excerpt']).length > 0, 'empty certificate excerpt');
    if (retainedLimits.has(cert.Comment)) {
      assert.equal(row.Disposition, 'RETAINED-BOUNDED', row.WO + ' evidence ceiling');
      assert.equal(quote(row['Certificate excerpt']), retainedLimits.get(cert.Comment), 'certificate limit quotation');
    }
    if (historicalStatements.has(cert.Comment)) {
      assert.equal(row.Disposition, 'SUPERSEDED', row.WO + ' historical candidate statement');
    }
    witnesses.set(key, row);
  }
  const witnessedOrders = new Set([...witnesses.values()].map(row => row.WO));
  for (const wo of delivered) assert.ok(witnessedOrders.has(wo), 'missing scope witness ' + wo);

  const spans = completionSpans(finals, read);
  const covered = new Set();
  function checkLine(row, legacy) {
    const wo = path.basename(row.Contract, '.md');
    const cert = finals.get(wo);
    assert.ok(cert && row.Contract === cert.Contract, 'unknown final contract ' + row.Contract);
    assert.match(row.Line, /^[1-9]\d*(?:-[1-9]\d*)?$/);
    const key = row.Contract + ':' + row.Line;
    const lines = spans.get(key);
    assert.ok(lines, key + ' is not an exact false-completion span');
    const quoted = quote(row['Quoted line']);
    if (lines.length === 1) {
      assert.equal(lines[0], quoted, key + ' quoted line must still match');
    } else {
      assert.deepEqual(JSON.parse(quoted), lines, key + ' quoted lines must still match');
    }
    assert.ok(!covered.has(key), key + ' duplicate disposition');
    if (legacy) {
      assert.equal(cert.Kind, 'FINAL');
      assert.ok(row['Superseded by'].startsWith(wo + ' FINAL ' + cert.Comment + ' (' +
        cert['Bound commit'].slice(0, 8) + '):'), key + ' legacy final binding');
    } else {
      assert.equal(row['Final comment'], cert.Comment, key + ' final binding');
      assert.ok(witnesses.has(wo + ':' + row.Disposition), key + ' certificate scope disposition');
    }
    covered.add(key);
  }
  for (const row of rows(text, 'Superseded contract lines')) checkLine(row, true);
  for (const row of rows(text, DISPOSITIONS)) checkLine(row, false);
  for (const key of spans.keys()) assert.ok(covered.has(key), key + ' has no disposition');
  return {covered, finals, witnesses};
}

test('every false completion line of every final format has one certificate-bound disposition', () => {
  const result = check(indexText);
  assert.ok(result.finals.size >= 25 && result.covered.size >= 25);
  const commentIds = new Set([...result.finals.values()].map(row => row.Comment));
  for (const id of [...retainedLimits.keys(), ...historicalStatements]) {
    assert.ok(commentIds.has(id), 'missing historical final ' + id);
  }
});

function modifyRow(wo, line, edit) {
  const prefix = '| docs/state-contracts/' + wo + '.md | ' + line + ' |';
  const original = indexText.split('\n').find(row => row.startsWith(prefix));
  assert.ok(original, prefix);
  return indexText.replace(original, edit(original));
}

test('missing, duplicate and stale rows and spurious scope claims are rejected', () => {
  for (const [wo, line] of [
    ['R0015', 450], ['R0037', 5], ['R0033', 40],
    ...[8, 293, 368, 453].map(line => ['R0028', line]),
  ]) {
    assert.throws(() => check(modifyRow(wo, line, () => '')), /has no disposition/);
    assert.throws(() => check(modifyRow(wo, line, row => row + '\n' + row)), /duplicate disposition/);
    assert.throws(() => check(modifyRow(wo, line, row => row.replace('wholeContractComplete', 'otherField'))), /quoted line must still match/);
  }
  for (const [wo, line, oldValue, replacement] of [
    ['R0033', 40, 'RETAINED-BOUNDED', 'SUPERSEDED'], ['R0038', 6, 'RETAINED-BOUNDED', 'WAIVED'],
    ['R0037', 5, 'SUPERSEDED', 'RETAINED-BOUNDED'], ['R0034', 14, '6889716103', '7119252340'],
  ]) assert.throws(() => check(modifyRow(wo, line, row => row.replace(oldValue, replacement))), /final binding|scope disposition/);
  for (const [id, mode, changed, reason] of [
    ['7119252340', 'RETAINED-BOUNDED', 'SUPERSEDED', /evidence ceiling/],
    ['7350017954', 'RETAINED-BOUNDED', 'SUPERSEDED', /R0028 evidence ceiling/],
    ['6844814360', 'SUPERSEDED', 'RETAINED-BOUNDED', /historical candidate statement/],
  ]) {
    const coordinated = indexText.split('\n').map(line => line.includes(id) ? line.replace(mode, changed) : line).join('\n');
    assert.throws(() => check(coordinated), reason);
  }
  assert.throws(() => check(indexText.replace('| FINAL-DELIVERED |', '| CLOSE |')), /final marker labelled CLOSE/);
  assert.throws(() => check(indexText.replace('| FINAL-DELIVERED |', '| FINAL-UNKNOWN |')), /unrecognized certificate kind/);
});

test('new false lines in both final formats are rejected, including quoted JSON syntax', () => {
  for (const wo of ['R0015', 'R0037', 'R0033']) {
    const target = 'docs/state-contracts/' + wo + '.md';
    for (const line of ['`wholeContractComplete` remains false.', '{"wholeContractComplete": false}']) {
      assert.throws(() => check(indexText, file => readFile(file) + (file === target ? '\n' + line : '')), /has no disposition/);
    }
  }
});

test('wrapped false declarations require their exact inclusive span and every quoted physical line', () => {
  const contract = 'docs/state-contracts/R0037.md';
  const original = readFile(contract).trimEnd();
  const first = original.split(/\r?\n/).length + 1;
  const fixtures = [
    {lines: ['Earlier: `wholeContractComplete`', 'remains', '  **false**.'], from: 0, to: 2},
    {lines: ['{', '  "wholeContractComplete":', '  false', '}'], from: 1, to: 2},
  ];
  for (const {lines, from, to} of fixtures) {
    const start = first + from;
    const end = first + to;
    const quoteLines = lines.slice(from, to + 1);
    const row = (span, quotation, mode = 'SUPERSEDED') =>
      '| ' + contract + ' | ' + span + ' | `` ' + JSON.stringify(quotation) + ' `` | ' + mode + ' | 6844814360 |';
    const span = start + '-' + end;
    const record = row(span, quoteLines);
    const indexed = candidate => indexText.trimEnd() + '\n' + candidate + '\n';
    for (const newline of ['\n', '\r\n']) {
      const body = [original, ...lines].join('\n').replace(/\r?\n/g, newline);
      const read = file => file === contract ? body : readFile(file);
      assert.throws(() => check(indexText, read), error => error.message.includes(contract + ':' + span + ' has no disposition'));
      assert.ok(check(indexed(record), read).covered.has(contract + ':' + span));
      for (const invalid of [row(start, quoteLines), row(start + '-' + (end + 1), quoteLines),
        row((start + 1) + '-' + end, quoteLines.slice(1))]) {
        assert.throws(() => check(indexed(invalid), read), /not an exact false-completion span/);
      }
      assert.throws(() => check(indexed(row(span, quoteLines.map(line => line.trim()))), read), /quoted lines must still match/);
      assert.throws(() => check(indexed(row(span, quoteLines, 'RETAINED-BOUNDED')), read), /scope disposition/);
      assert.throws(() => check(indexed(record + '\n' + record), read), /duplicate disposition/);
      // Preserve every real historical declaration while changing only the appended one.
      const positive = file => file === contract ? [original, ...lines.map(line => line.replace('false', 'true'))].join(newline) : readFile(file);
      check(indexText, positive);
      assert.throws(() => check(indexed(record), positive), /not an exact false-completion span/);
    }
  }

  // Both legacy supersessions and explicitly retained bounded fields admit the same span syntax.
  for (const wo of ['R0015', 'R0033']) {
    const target = 'docs/state-contracts/' + wo + '.md';
    const base = readFile(target).trimEnd();
    const start = base.split(/\r?\n/).length + 1;
    const lines = ['`wholeContractComplete`', 'remains false.'];
    const span = start + '-' + (start + 1);
    const anchor = '| ' + target + ' | ' + span + ' | `` ' + JSON.stringify(lines) + ' `` | ';
    const read = file => file === target ? [base, ...lines].join('\n') : readFile(file);
    const indexed = wo === 'R0015'
      ? indexText.replace('\n## Acceptance bases that', '\n' + anchor +
        'R0015 FINAL 6828391831 (363c3e53): historical candidate status |\n\n## Acceptance bases that')
      : indexText.trimEnd() + '\n' + anchor + 'RETAINED-BOUNDED | 7119252340 |\n';
    assert.throws(() => check(indexText, read), error => error.message.includes(target + ':' + span + ' has no disposition'));
    assert.ok(check(indexed, read).covered.has(target + ':' + span));
  }
});

test('an exact contract quotation can contain Markdown table delimiters', () => {
  const contract = 'docs/state-contracts/R0037.md';
  const original = readFile(contract).trimEnd();
  const line = '| branch | `wholeContractComplete: false` | historical status |';
  const number = original.split(/\r?\n/).length + 1;
  const record = '| ' + contract + ' | ' + number + ' | `` ' + line + ' `` | SUPERSEDED | 6844814360 |';
  const modified = indexText.trimEnd() + '\n' + record + '\n';
  check(modified, file => file === contract ? original + '\n' + line + '\n' : readFile(file));
});

test('R0007 retains the owner-approved cross-run reuse basis', () => {
  const row = rows(indexText, 'Acceptance bases that are not fresh observations').find(entry => entry.WO === 'R0007');
  assert.ok(row && /reuse/.test(row.Basis) && /6787290418/.test(row.Locator) && /42953929662/.test(row.Rows));
});

test('certificate Source and Git readback controls', () => {
  const python = process.env.SALAH_PYTHON || process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const run = spawnSync(python, ['-B', '-m', 'unittest', 'discover', '-s', 'tools/qa', '-p', 'test_r0028_closure_readback.py'],
    {cwd: root, encoding: 'utf8'});
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stdout + run.stderr);
});
