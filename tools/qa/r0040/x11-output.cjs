'use strict';

// Received shared instrument function; see R0040-shared-instrument.md for exact source.
const assert = require('node:assert/strict');

function outputMode(xrandr, name) {
  let bounds;
  let rate;
  let selected = false;
  for (const rawLine of xrandr.split('\n')) {
    const line = rawLine.replace(/\r$/, '');
    const output = /^(\S+) (dis)?connected\b(.*)$/.exec(line);
    if (output) {
      selected = output[1] === name && !output[2];
      if (selected) {
        const geometry = /\b(\d+)x(\d+)([+-]\d+)([+-]\d+)\b/.exec(output[3]);
        assert(geometry, 'receiving output must have an active desktop rectangle');
        const [width, height, x, y] = geometry.slice(1).map(Number);
        bounds = [x, y, width, height];
      }
    } else if (selected) {
      const active = [...(line + ' ').matchAll(/\s(\d+(?:\.\d+)?)\*[+]?(?=\s)/g)];
      if (active.length) {
        assert(active.length === 1 && rate === undefined, 'receiving output has ambiguous active modes');
        rate = Number(active[0][1]);
      }
    }
  }
  assert(bounds && rate > 60, 'receiving output must advertise one active mode above 60 Hz');
  return {name, bounds, rate};
}

module.exports = {outputMode};
