import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { physicalSkyState } from '../real-sky/core/src/sky-state.mjs';
import { projectPerspective } from '../real-sky/core/src/projection.mjs';
import { skyProjection } from '../real-sky/core/src/physical-sky-renderer.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

const fanMask = 'radial-gradient(circle,#000 6%,rgba(0,0,0,.4) 30%,transparent 60%)';

function readFanRule(source) {
  return source.match(/\.atmo \.anticrep\{[^}]+\}/)[0];
}

function assertFanPresentation(rule) {
  const declarations = rule.slice(rule.indexOf('{') + 1, -1).split(';').map(declaration => declaration.trim());
  for (const [property, expected] of [
    ['mask-image', fanMask], ['-webkit-mask-image', fanMask], ['opacity', 'var(--anticrep,0)']
  ]) {
    const prefix = new RegExp(`^${property}\\s*:`, 'i');
    const values = declarations.filter(declaration => prefix.test(declaration))
      .map(declaration => declaration.replace(prefix, '').trim());
    assert.deepEqual(values, [expected], `fan bounds require exactly one ${property} declaration with the modelled value`);
  }
}

for (const [property, value, replacement, error] of [
  ['mask-image', fanMask, 'none', /mask-image/],
  ['-webkit-mask-image', fanMask, 'none', /-webkit-mask-image/],
  ['opacity', 'var(--anticrep,0)', '1', /opacity/]
]) {
  test(`the geometry check rejects a changed fan ${property} declaration`, () => {
    const rule = readFanRule(read('src/native/index.html'));
    const declaration = new RegExp(`([;{]\\s*)${property}:${value.replace(/[()]/g, '\\$&')}`);
    assert.match(rule, declaration, 'one-declaration control must target the authored rule');
    const mutant = rule.replace(declaration, `$1${property}:${replacement}`);
    assert.throws(() => assertFanPresentation(mutant), error);
  });
}

function assertPublishedFanBounds(contract, { fan, paddingHeight }) {
  const apex = contract.match(/CSS apex is at y = (\d+\.\d+) px in the (\d+) px padding box, (\d+\.\d+) px below its bottom\s+\((\d+\.\d+) px below the outer border\)/);
  const position = contract.match(/yield x = (\d+\.\d+)% \((\d+\.\d+) px in the padding box\)/);
  const alpha = contract.match(/radial mask reaches into the card from y ≈(\d+\.\d+) px\. An upper bound of about (\d+\.\d+) for\s+the mask inside the padding box gives alpha bounds of about (\d+\.\d+) natural and (\d+\.\d+) forced/);
  assert.ok(apex && position && alpha, 'identify the documented fan coordinates and pre-blur alpha bounds');
  const actual = [
    fan.y, paddingHeight, fan.belowPaddingBottom, fan.belowOuterBorder, fan.xPercent, fan.x,
    fan.maskTop, fan.bottomMaskAlpha, fan.peakUnblurredAlpha.natural, fan.peakUnblurredAlpha.forced
  ];
  const published = [...apex.slice(1), ...position.slice(1), ...alpha.slice(1)];
  const rounded = actual.map((value, index) => value.toFixed(published[index].split('.')[1]?.length ?? 0));
  assert.deepEqual(rounded, published, 'fresh fan geometry and alpha bounds must match the contract at its stated precision');
}

test('R003C S3-03 camera census, CSS geometry and wrong-camera control', t => {
  const source = read('src/native/index.html');
  const firstPaint = read('real-sky/native-first-paint.mjs');
  const host = read('real-sky/native-host-hooks.js');
  const cameraParams = /camera:\{azDeg:(?:cameraNumber|number)\('skyAz',(\d+)\),altDeg:(?:cameraNumber|number)\('skyAlt',(\d+)\),fovYDeg:(?:cameraNumber|number)\('skyFov',(\d+)\),rollDeg:(?:cameraNumber|number)\('skyRoll',(\d+)\)\}/;
  const [, azDeg, altDeg, fovYDeg, rollDeg] = firstPaint.match(cameraParams).map(Number);
  assert.deepEqual(host.match(cameraParams).slice(1).map(Number), [azDeg, altDeg, fovYDeg, rollDeg]);
  const [, width, height] = read('real-sky/native-contract.mjs')
    .match(/view:\{type:'camera',width:(\d+),height:(\d+),\.\.\.s\.camera\}/).map(Number);
  const camera = { azDeg, altDeg, fovYDeg, rollDeg, width, height, type: 'camera' };
  assert.equal(rollDeg, 0, 'independent forward projection models zero roll');
  const rad = Math.PI / 180;

  function forward(point, view) {
    const a = (point.azDeg - view.azDeg) * rad;
    const h = point.altDeg * rad;
    const p = view.altDeg * rad;
    const front = Math.cos(h) * Math.cos(a);
    const up = Math.sin(h);
    const depth = front * Math.cos(p) + up * Math.sin(p);
    if (depth <= 0) return null;
    const f = height / (2 * Math.tan(view.fovYDeg * rad / 2));
    const x = width / 2 + f * Math.cos(h) * Math.sin(a) / depth;
    const y = height / 2 - f * (up * Math.cos(p) - front * Math.sin(p)) / depth;
    return { x, y, inFrame: x >= 0 && x <= width && y >= 0 && y <= height };
  }

  const views = {
    default: camera,
    low: { ...camera, altDeg: 10 },
    north: { ...camera, azDeg: 0 },
    northLow: { ...camera, azDeg: 0, altDeg: 10 }
  };
  const viewMappings = Object.fromEntries(Object.entries(views).map(([key, view]) =>
    [key, skyProjection(view)]));
  const antipode = sun => ({ altDeg: -sun.altDeg, azDeg: (sun.azDeg + 180) % 360 });
  const witness = antipode({ altDeg: 10, azDeg: 180 });
  function requireInFrame(view) {
    assert.equal(projectPerspective(witness, view)?.inFrame, true, 'north/low witness must be in frame');
  }
  requireInFrame(views.northLow);
  // Seed a camera-selection defect. The same witness must then fail.
  assert.throws(() => requireInFrame(camera), /north\/low witness must be in frame/);

  const rows = [];
  let maximumProjectionResidualPx = 0;
  let maximumInverseResidualDeg = 0;
  const sites = [
    ['Madinah', 24.47, 39.61, 3],
    ['London', 51.5074, -0.1278, null],
    ['Sydney', -33.8688, 151.2093, null]
  ];
  const days = [
    ['2026-03-20', 0, 11], ['2026-06-21', 1, 10],
    ['2026-09-23', 1, 10], ['2026-12-21', 0, 11]
  ];
  for (const [site, latDeg, lonDeg, madinahOffset] of sites) {
    for (const [date, londonOffset, sydneyOffset] of days) {
      const utcOffsetHours = madinahOffset ?? (site === 'London' ? londonOffset : sydneyOffset);
      const midnight = Date.parse(date + 'T00:00:00Z') - utcOffsetHours * 3_600_000;
      const counts = { default: 0, low: 0, north: 0, northLow: 0 };
      let daylight = 0;
      for (let minute = 0; minute < 1440; minute++) {
        const { sun } = physicalSkyState({ utcMs: midnight + minute * 60_000, latDeg, lonDeg, heightM: 0 });
        if (!(sun.altDeg > 0)) continue;
        daylight++;
        const anti = antipode(sun);
        for (const [name, view] of Object.entries(views)) {
          const actual = projectPerspective(anti, view);
          assert.deepEqual(projectPerspective(anti, view), actual, 'reference against itself');
          const predicted = forward(anti, view);
          assert.equal(actual?.inFrame, predicted?.inFrame, name + ' frame classification');
          if (!actual) continue;
          maximumProjectionResidualPx = Math.max(maximumProjectionResidualPx,
            Math.abs(actual.x - predicted.x), Math.abs(actual.y - predicted.y));
          if (!actual.inFrame) continue;
          counts[name]++;
          const mapping = viewMappings[name];
          assert.equal(mapping.above(actual.x, actual.y), false, 'geometric membership is separate from sky eligibility');
          const inverse = mapping.unproject(actual.x, actual.y);
          const azError = Math.abs((inverse.azDeg - anti.azDeg + 540) % 360 - 180);
          maximumInverseResidualDeg = Math.max(maximumInverseResidualDeg, azError, Math.abs(inverse.altDeg - anti.altDeg));
        }
      }
      assert.equal(counts.default, 0, 'default daylight antisolar point is below frame or behind camera');
      rows.push({ site, latDeg, lonDeg, date, utcOffsetHours, daylight, ...counts });
    }
  }
  assert.ok(maximumProjectionResidualPx < 1e-4);
  assert.ok(maximumInverseResidualDeg < 1e-9);
  const bottomAltitudes = [0, width / 2, width].map(x => viewMappings.default.unproject(x, height).altDeg);
  assert.ok(bottomAltitudes.every(alt => Math.abs(alt) < 1e-12));

  const [, border] = source.match(/width:325px;height:530px;[^}]+border:(\d+)px solid/).map(Number);
  const fanRule = readFanRule(source);
  assertFanPresentation(fanRule);
  assert.match(fanRule, /background:repeating-conic-gradient\([^;]*?rgba\(255,238,222,\.12\)/);
  const gradient = fanRule.match(/background:repeating-conic-gradient\(from \d+deg,([^;]+)\);/);
  assert.ok(gradient, 'identify the authored fan gradient');
  const gradientStops = Array.from(gradient[1].matchAll(/(?:^|,)rgba\(\d+,\d+,\d+,(\d*\.?\d+)\) \d+(?:\.\d+)?deg/g));
  assert.equal(gradientStops.map(stop => stop[0]).join(''), gradient[1], 'account for every fan gradient stop');
  const gradientPeakAlpha = Math.max(...gradientStops.map(stop => Number(stop[1])));
  const paddingHeight = height - 2 * border;
  const paddingWidth = width - 2 * border;
  const runtimeSunMetrics = new Function('sunAltAt', source.match(/function sunMetrics\(M\)\{[^]*?\n\}/)[0] + ';return sunMetrics;')(() => 40);
  assert.match(source, /antiX: 100-sm\.x/);
  // This is the geometry estimate. The gate recipe checks the actual paint write.
  const fanXPercent = +(100 - runtimeSunMetrics({ noon: 720, nowAbs: 18 * 60 + 55 }).x).toFixed(1);
  function fanGeometry(rule) {
    const [, topPercent, fanWidth, fanHeight] = rule
      .match(/\.atmo \.anticrep\{position:absolute;left:var\(--antix,50%\);top:(\d+)%;width:(\d+)px;height:(\d+)px;transform:translate\(-50%,-50%\)/).map(Number);
    const fanY = paddingHeight * topPercent / 100;
    const farthestCorner = Math.hypot(fanWidth / 2, fanHeight / 2);
    const edgeRadius = (fanY - paddingHeight) / farthestCorner;
    // At the bottom edge the mask is still in its 6–30% interval.
    assert.ok(edgeRadius >= 0.06 && edgeRadius < 0.30, 'bottom edge must be inside the modelled mask interval');
    const alphaAtEdge = 1 - 0.6 * (edgeRadius - 0.06) / (0.30 - 0.06);
    return {
      coordinates: 'card padding box, illustrative 12:00 timetable noon / 18:55 clock',
      xPercent: fanXPercent, x: paddingWidth * fanXPercent / 100,
      y: fanY, belowPaddingBottom: fanY - paddingHeight, belowOuterBorder: fanY + border - height,
      maskTop: fanY - farthestCorner * 0.6, bottomMaskAlpha: alphaAtEdge,
      peakUnblurredAlpha: { natural: 0.20 * gradientPeakAlpha * alphaAtEdge, forced: 0.64 * gradientPeakAlpha * alphaAtEdge }
    };
  }
  const fan = fanGeometry(fanRule);
  const oppositeCorner = { x: width - 20, y: height - 40 };
  assert.notEqual(fan.x, oppositeCorner.x);
  assert.ok(fan.y > height);
  const keys = ['daylight', ...Object.keys(views)];
  const totals = Object.fromEntries(keys.map(key => [key, rows.reduce((sum, row) => sum + row[key], 0)]));
  const census = [...sites.map(([site]) => [site, ...keys.map(key =>
    rows.filter(row => row.site === site).reduce((sum, row) => sum + row[key], 0))]),
  ['Total', ...keys.map(key => totals[key])]];
  const contract = read('docs/state-contracts/R003C-S3.md');
  const residualBound = contract.match(/maximum coordinate residual below (0\.\d+) px\./);
  assert.ok(residualBound, 'describe the measured coordinate residual using an explicit upper bound');
  assert.ok(maximumProjectionResidualPx < Number(residualBound[1]), 'measured residual must be below the documented bound');
  const table = [...contract.matchAll(/^\| (Madinah|London|Sydney|Total) \| ([\d,]+) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|$/gm)]
    .map(([, site, ...counts]) => [site, ...counts.map(count => Number(count.replaceAll(',', '')))]);
  assert.deepEqual(census, table, 'fresh projection census must match the contract');
  assertPublishedFanBounds(contract, { fan, paddingHeight });
  const movedFan = fanGeometry(fanRule.replace('top:122%', 'top:118%'));
  assert.notEqual(movedFan.y, fan.y, 'the seeded CSS move must change the apex');
  assert.throws(() => assertPublishedFanBounds(contract, { fan: movedFan, paddingHeight }),
    /fresh fan geometry and alpha bounds must match the contract/);
  t.diagnostic(JSON.stringify({
    views, rows, totals, bottomAltitudes, maximumProjectionResidualPx, maximumInverseResidualDeg,
    witness: projectPerspective(witness, views.northLow), nullDifferences: 0,
    seededWrongCameraRejected: true, fan, oppositeCorner
  }));
});
