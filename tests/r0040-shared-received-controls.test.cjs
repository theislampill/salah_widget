'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {score, outputMode} = require('../tools/qa/r0040/shared-instrument.cjs');
const {analyseCadence} = require('../tools/qa/r0040/capture.cjs');

// Synthetic marker and readback records exercise the real cadence owner and scorer.
function fixture64Hz(duration = 3000, tickOrigin = 0) {
  const pageClock = {preRollMs: 2500, armedAt: 0, targetStart: 2500, start: 2500,
    deadline: 2500 + duration, end: 2500 + duration};
  const startMarker = 160;
  const endMarker = startMarker + duration * 64 / 1000;
  const markerHistory = Array.from({length: endMarker + 3}, (_, id) => {
    const pageRafMs = id * 15.625;
    return [id, pageRafMs, 1700000000000 + pageRafMs];
  });
  const timeSeries = markerHistory.map(([marker, pageRafMs]) => {
    const ticks = tickOrigin + marker * 15625;
    return {marker, pageRafMs, pts: ticks / 1e6, ptsTicks: String(ticks)};
  });
  return {duration, startMarker, endMarker, capture: {pageClock, markerHistory},
    timing: {timeBase: ['1', '1000000'], timeSeries}};
}

function evaluate({duration, capture, timing}) {
  return score(analyseCadence, timing, capture, duration);
}

function shiftNativeTicks(sample, offset) {
  const ticks = Number(sample.ptsTicks) + offset;
  sample.pts = ticks / 1e6;
  sample.ptsTicks = String(ticks);
}

for (const [duration, count, endMarker] of [[3000, 192, 352], [15000, 960, 1120]]) {
  test(`cadence accepts the ${duration} ms ordered 64 Hz interval and excludes its brackets`, () => {
    const result = evaluate(fixture64Hz(duration));
    assert.equal(result.eligible, true);
    assert.equal(result.bracketed, true);
    assert.equal(result.application.fps, 64);
    assert.equal(result.displayFps, 64);
    assert.equal(result.preMarker, 159);
    assert.equal(result.postMarker, endMarker);
    assert.equal(result.evaluationMarkers.length, count);
    assert.equal(result.evaluationMarkers[0], 160);
    assert.equal(result.evaluationMarkers.at(-1), endMarker - 1);
  });
}

test('cadence requires a native pre-start sample even with complete in-window coverage', () => {
  const input = fixture64Hz();
  input.timing.timeSeries = input.timing.timeSeries.filter(sample => sample.marker >= input.startMarker);
  const result = evaluate(input);
  assert.equal(result.application.eligible, true);
  assert.equal(result.preMarker, undefined);
  assert.equal(result.postMarker, 352);
  assert.equal(result.bracketed, false);
  assert.equal(result.eligible, false);
});

test('cadence requires a native post-window sample even with complete in-window coverage', () => {
  const input = fixture64Hz();
  input.timing.timeSeries = input.timing.timeSeries.filter(sample => sample.marker < input.endMarker);
  const result = evaluate(input);
  assert.equal(result.application.eligible, true);
  assert.equal(result.preMarker, 159);
  assert.equal(result.postMarker, undefined);
  assert.equal(result.bracketed, false);
  assert.equal(result.eligible, false);
});

test('cadence requires the declared end marker even if the next native sample is close enough', () => {
  const input = fixture64Hz();
  const series = input.timing.timeSeries;
  // The next marker is only 21.25 ms after the final in-window native sample.
  shiftNativeTicks(series[input.endMarker + 1], -10000);
  series.splice(input.endMarker, 1);
  const result = evaluate(input);
  assert.equal(result.application.eligible, true);
  assert.equal(result.postMarker, 353);
  assert.equal(result.bracketed, false);
  assert.equal(result.eligible, false);
});

for (const [side, marker, direction] of [['pre-start', 159, -1], ['post-window', 352, 1]]) {
  for (const [gapUs, expected] of [[25000, true], [25001, false]]) {
    test(`cadence ${expected ? 'admits' : 'rejects'} a ${gapUs} µs ${side} native bracket`, () => {
      // The large PTS origin makes the exact pre-start boundary round over 25 ms
      // if elapsed time is calculated by subtracting the numeric milliseconds.
      const input = fixture64Hz(3000, 999997526233);
      shiftNativeTicks(input.timing.timeSeries[marker], direction * (gapUs - 15625));
      const result = evaluate(input);
      assert.equal(result.application.eligible, true);
      assert.equal(result.clockTimeBasis, 'native-pts-ticks');
      assert.equal(result.displayFps, 64);
      assert.equal(result.displayMaxGapMs, 15.625);
      assert.equal(result.bracketed, expected);
      assert.equal(result.eligible, expected);
    });
  }
}

for (const [side, marker, shift] of [['pre-start', 159, 15625], ['post-window', 352, -15625]]) {
  test(`cadence rejects a ${side} native sample with zero PTS separation`, () => {
    const input = fixture64Hz();
    shiftNativeTicks(input.timing.timeSeries[marker], shift);
    assert.throws(() => evaluate(input), /window PTS must increase/);
  });
}

// Move marker associations while keeping native timestamps in strict order.
function reassignMarker(series, destination, source) {
  const {marker, pageRafMs} = series[source];
  Object.assign(series[destination], {marker, pageRafMs});
}

for (const [name, reassignments] of [
  ['pre-start', [[354, 159]]],
  ['post-window', [[158, 352]]],
  ['both', [[158, 352], [354, 159]]],
]) {
  test(`cadence rejects reversed ${name} marker associations despite increasing native PTS`, () => {
    const input = fixture64Hz();
    for (const [destination, source] of reassignments) {
      reassignMarker(input.timing.timeSeries, destination, source);
    }
    assert.throws(() => evaluate(input), /native markers may not run backwards/);
  });
}

// Seven samples span exactly 100 ms at 60 Hz. The 110 ms window also
// accommodates the final page and native markers in the near-boundary controls.
function fixture60Hz({lastPageMs = 116, timeBase = ['1', '60']} = {}) {
  const milliseconds = [0, 16, 32, 49, 66, 82, 99, lastPageMs, 132];
  const markerHistory = milliseconds.map((t, id) => [id, t, 1000 + t]);
  const [numerator, denominator] = timeBase.map(Number);
  const timeSeries = milliseconds.map((pageRafMs, marker) => ({
    marker, pageRafMs, pts: marker * numerator / denominator, ptsTicks: String(marker),
  }));
  const pageClock = {preRollMs: 16, armedAt: 0, targetStart: 16, start: 16, deadline: 126, end: 132};
  return {duration: 110, capture: {pageClock, markerHistory}, timing: {timeBase, timeSeries}};
}

test('cadence admits exactly 60 Hz in both application and native clocks', () => {
  const result = evaluate(fixture60Hz());
  assert.equal(result.application.fps, 60);
  assert.equal(result.displayFps, 60);
  assert.equal(result.bracketed, true);
  assert.equal(result.eligible, true);
});

test('cadence rejects native cadence just below 60 Hz when application cadence is eligible', () => {
  const result = evaluate(fixture60Hz({timeBase: ['1001', '60000']}));
  assert.equal(result.application.eligible, true);
  assert.equal(result.bracketed, true);
  assert(result.displayFps > 59.94 && result.displayFps < 60);
  assert.equal(result.eligible, false);
});

test('cadence rejects application cadence just below 60 Hz when native cadence meets the floor', () => {
  const result = evaluate(fixture60Hz({lastPageMs: 116.01}));
  assert(result.application.fps > 59.94 && result.application.fps < 60);
  assert.equal(result.application.coverage, true);
  assert.equal(result.displayFps, 60);
  assert.equal(result.bracketed, true);
  assert.equal(result.eligible, false);
});

const head = 'DP-1 connected 1920x1080+320+40';
const other = 'HDMI-1 connected 1280x720+2240+0';
const row = rates => `   1920x1080 ${rates}`;
const otherRow = rates => `   1280x720 ${rates}`;
const defaultMode = {name: 'DP-1', bounds: [320, 40, 1920, 1080], rate: 75};
const acceptable = [
  ['admits a rate just above 60 Hz', [head, row('60.000001*+ 60.00')].join('\n'),
    {...defaultMode, rate: 60.000001}],
  ['admits full CRLF and preserves a signed origin',
    ['DP-1 connected 1920x1080-1920-40', row('75.00*'), ''].join('\r\n'),
    {...defaultMode, bounds: [-1920, -40, 1920, 1080]}],
  ['ignores ambiguous CRLF neighbor modes after a valid LF target',
    `${head}\n${row('75*+')}\n${other}\r\n${otherRow('144*+ 165*+')}\r\n`, defaultMode],
  ['ignores ambiguous LF neighbor modes before a valid CRLF target',
    `${other}\n${otherRow('144*+ 165*+')}\n${head}\r\n${row('75*+')}\r\n`, defaultMode],
  ['ends the selected section at a disconnected neighbor',
    [head, row('75*+'), 'HDMI-1 disconnected', otherRow('144*+')].join('\n'), defaultMode],
];

for (const [name, input, expected] of acceptable) {
  test(`outputMode ${name}`, () => assert.deepEqual(outputMode(input, 'DP-1'), expected));
}

// The mixed-ending member is the exact R0035 minimal false-association input.
const falseAssociation = `${head}\n${row('75.00+')}\n${other}\r\n${otherRow('144.00*+')}\r\n`;
const rejected = [
  ['rejects the historical mixed-ending cross-output rate', falseAssociation, /above 60/],
  ['rejects the same cross-output rate with LF', falseAssociation.replaceAll('\r\n', '\n'), /above 60/],
  ['rejects a similarly named output as the requested output',
    ['DP-10 connected 1920x1080+0+0', row('144*+')].join('\n'), /above 60/],
  ['rejects adjacent active tokens separated by one space at EOF',
    [head, row('75*+ 144*')].join('\n'), /ambiguous active modes/],
  ['rejects the same active rate marked twice with two spaces',
    [head, row('75*  75*+')].join('\n'), /ambiguous active modes/],
  ['rejects adjacent active tokens separated by a tab with CRLF',
    [head, row('75*\t144*+'), ''].join('\r\n'), /ambiguous active modes/],
  ['rejects adjacent active tokens separated by a nonbreaking space',
    [head, row('75*+\u00a0144*+')].join('\n'), /ambiguous active modes/],
  ['rejects two active mode rows for the same output',
    [head, row('75*+'), otherRow('144*+')].join('\n'), /ambiguous active modes/],
  ['rejects concatenated strings as active tokens', [head, row('75*+144*+')].join('\n'), /above 60/],
  ['rejects exactly 60 Hz', [head, row('60.00*+')].join('\n'), /above 60/],
  ['rejects 59.94 Hz', [head, row('59.94*+')].join('\n'), /above 60/],
  ['rejects a disconnected target', ['DP-1 disconnected', row('144*+')].join('\n'), /above 60/],
  ['requires an active rectangle on the target header', ['DP-1 connected', row('75*+')].join('\n'), /rectangle/],
];

for (const [name, input, error] of rejected) {
  test(`outputMode ${name}`, () => assert.throws(() => outputMode(input, 'DP-1'), error));
}
