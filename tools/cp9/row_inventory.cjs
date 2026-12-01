'use strict';

// Use the parser bundled with the same Node distribution that runs the tests.
// Keep source as data. Parsing separates regex and template text from executable
// expressions, including template substitutions, without evaluating the instrument.
const fs = require('node:fs');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');

const wrappers = new Set(['test', 'later']);
const rowPrefix = /^([A-Z][A-Z0-9]*-D[0-9]+) /u;

function unwrap(node) {
  while (node.type === 'ParenthesizedExpression' || node.type === 'ChainExpression') {
    node = node.expression;
  }
  return node;
}

function wrapperRoot(node) {
  node = unwrap(node);
  while (node.type === 'MemberExpression') node = unwrap(node.object);
  return node.type === 'Identifier' && wrappers.has(node.name);
}

function registrations(source) {
  const program = acorn.parse(source, {
    ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true,
    locations: true, preserveParens: true,
  });
  const standalone = new Set(program.body.filter(node => node.type === 'ExpressionStatement')
    .map(node => node.expression));
  const rows = [];
  const pending = [program];

  while (pending.length) {
    const node = pending.pop();
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) {
        for (let i = value.length - 1; i >= 0; i--) {
          if (value[i]?.type) pending.push(value[i]);
        }
      } else if (value?.type) {
        pending.push(value);
      }
    }
    if (node.type !== 'CallExpression' && node.type !== 'NewExpression') continue;

    const {callee, arguments: [first]} = node;
    const literal = first && unwrap(first);
    const title = literal?.type === 'Literal' && typeof literal.value === 'string' ? literal.value : '';
    const match = rowPrefix.exec(title);
    const row = match?.[1];
    const directWrapper = callee.type === 'Identifier' && wrappers.has(callee.name);
    if (row && !directWrapper) {
      throw new Error(`unrecognised row wrapper ${source.slice(callee.start, callee.end)} for ${row}`);
    }
    if (!row && !wrapperRoot(callee)) continue;
    if (!row || title.length === match[0].length || !directWrapper || node.type !== 'CallExpression' ||
        node.optional || first !== literal || !standalone.has(node) || callee.loc.start.column !== 0 ||
        source.slice(callee.start, callee.end) !== callee.name || /[\r\n\u2028\u2029]/u.test(title)) {
      throw new Error(`expected a literal row registration at line ${node.loc.start.line}`);
    }
    // The reporter writes UTF-8, which replaces lone UTF-16 surrogates.
    rows.push([title.toWellFormed(), row]);
  }
  return rows;
}

try {
  process.stdout.write(JSON.stringify(registrations(fs.readFileSync(0, 'utf8'))));
} catch (error) {
  const detail = error instanceof SyntaxError ? `cannot parse row inventory source: ${error.message}` : error.message;
  process.stderr.write(detail + '\n');
  process.exitCode = 1;
}
