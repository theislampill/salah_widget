import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { physicalSkyState } from '../real-sky/core/src/sky-state.mjs';
import { projectPerspective } from '../real-sky/core/src/projection.mjs';
import { skyProjection } from '../real-sky/core/src/physical-sky-renderer.mjs';
import { createHash } from 'node:crypto';
import { compareGeometry, correspondenceReceipt, nativeSampler, requireCompleteReceipt,
  requireCorrespondence, sceneAt, sites, sourceTextDigest, views } from '../tools/qa/r003c_s3_geometry.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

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

test('R003C S3-03 camera census, documented analytic geometry and wrong-camera control', t => {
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
  const bottomAltitudes = [0, width / 2, width].map(x => viewMappings.default.unproject(x, height).altDeg);
  assert.ok(bottomAltitudes.every(alt => Math.abs(alt) < 1e-12));

  // Document arithmetic only. The browser independently measures used CSS geometry.
  const border = 1, fanSize = 560, gradientPeakAlpha = 0.12;
  const naturalOpacity = 0.20, forcedOpacity = 0.64;
  const opaqueRadius = 0.06, middleRadius = 0.30, middleAlpha = 0.40, clearRadius = 0.60;
  const paddingHeight = height - 2 * border;
  const paddingWidth = width - 2 * border;
  const runtimeSunMetrics = new Function('sunAltAt', source.match(/function sunMetrics\(M\)\{[^]*?\n\}/)[0] + ';return sunMetrics;')(() => 40);
  assert.match(source, /antiX: 100-sm\.x/);
  // This is the geometry estimate. The gate recipe checks the actual paint write.
  const fanXPercent = +(100 - runtimeSunMetrics({ noon: 720, nowAbs: 18 * 60 + 55 }).x).toFixed(1);
  function fanGeometry(topPercent) {
    const fanY = paddingHeight * topPercent / 100;
    const farthestCorner = Math.hypot(fanSize / 2, fanSize / 2);
    const edgeRadius = (fanY - paddingHeight) / farthestCorner;
    assert.ok(edgeRadius >= opaqueRadius && edgeRadius < middleRadius,
      'bottom edge must be inside the modelled mask interval');
    const alphaAtEdge = 1 - (1 - middleAlpha) * (edgeRadius - opaqueRadius) / (middleRadius - opaqueRadius);
    return {
      coordinates: 'card padding box, illustrative 12:00 timetable noon / 18:55 clock',
      xPercent: fanXPercent, x: paddingWidth * fanXPercent / 100,
      y: fanY, belowPaddingBottom: fanY - paddingHeight, belowOuterBorder: fanY + border - height,
      maskTop: fanY - farthestCorner * clearRadius, bottomMaskAlpha: alphaAtEdge,
      peakUnblurredAlpha: { natural: naturalOpacity * gradientPeakAlpha * alphaAtEdge,
        forced: forcedOpacity * gradientPeakAlpha * alphaAtEdge }
    };
  }
  const fan = fanGeometry(122);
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
  const inverseBound = contract.match(/In-frame samples inverted through `skyProjection` within (0\.\d+)°/);
  assert.ok(inverseBound, 'describe the measured inverse residual using an explicit upper bound');
  assert.ok(maximumInverseResidualDeg < Number(inverseBound[1]), 'measured inverse residual must be below the documented bound');
  const table = [...contract.matchAll(/^\| (Madinah|London|Sydney|Total) \| ([\d,]+) \| (\d+) \| (\d+) \| (\d+) \| (\d+) \|$/gm)]
    .map(([, site, ...counts]) => [site, ...counts.map(count => Number(count.replaceAll(',', '')))]);
  assert.deepEqual(census, table, 'fresh projection census must match the contract');
  assertPublishedFanBounds(contract, { fan, paddingHeight });
  const movedFan = fanGeometry(118);
  assert.notEqual(movedFan.y, fan.y, 'the analytic top-percent control must change the apex');
  assert.throws(() => assertPublishedFanBounds(contract, { fan: movedFan, paddingHeight }),
    /fresh fan geometry and alpha bounds must match the contract/);
  t.diagnostic(JSON.stringify({
    cssPresentation: 'UNMEASURED — engine required',
    views, rows, totals, bottomAltitudes, maximumProjectionResidualPx, maximumInverseResidualDeg,
    witness: projectPerspective(witness, views.northLow), nullDifferences: 0,
    seededWrongCameraRejected: true, fan, oppositeCorner
  }));
});

test('S3-03 compares CSS and physical geometry for corresponding daylight inputs', async t => {
  const oldLog = read('docs/real-sky/evidence/R003C/native-harness-repair-20261201/gate-geometry.tap');
  const oldReceipt = JSON.parse(oldLog.split('\n').find(line => line.startsWith('# {"cssPresentation"')).slice(2));
  assert.throws(() => requireCompleteReceipt(oldReceipt), /every census minute needs/,
    'the older single illustrative clock does not supply the corresponding census');
  const actual = await correspondenceReceipt();
  const bytes = read('docs/real-sky/evidence/R003C/s3-correspondence.json');
  assert.deepEqual(actual, JSON.parse(bytes), 'fresh source execution and all corresponding comparisons match the retained receipt');
  const contract = read('docs/state-contracts/R003C-S3.md');
  const binding = contract.match(/\[corresponding-input receipt\]\([^)]*s3-correspondence\.json\)\. SHA-256\s+`([a-f0-9]{64})`/);
  assert.ok(binding, 'the S3 contract binds its corresponding-input evidence');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), binding[1]);
  t.diagnostic(`${actual.sampleCount} corresponding source paints; ${actual.cameraQueries} comparisons; ${actual.groups.length} site/date/camera groups; sample SHA-256 ${actual.sampleDigest.sha256}; native CSS remains UNMEASURED`);
});

test('S3-03 rejects wrong clocks, a constant publisher, wrong antipodes and mixed coordinate frames', async () => {
  const source = read('src/native/index.html'), scene = sceneAt(sites[0], 1, 18 * 60 + 55);
  const sample = await nativeSampler({ source }), reading = sample(scene);
  requireCorrespondence(scene, reading);
  const wrongTime = sample({ ...scene, utcMs: scene.utcMs + 60_000, minute: scene.minute + 1 });
  assert.throws(() => requireCorrespondence(scene, wrongTime), /native and physical UTC must correspond/);
  const publisher = 'A.antiX.toFixed(1)+"%"';
  assert.equal(source.split(publisher).length, 2, 'one actual publication mutation target');
  const constant = await nativeSampler({ source: source.replace(publisher, '"50.0%"') });
  assert.throws(() => requireCorrespondence(scene, constant(scene)), /published --antix must match/);
  // Complete runtime execution also admits equivalent publication syntax.
  const equivalent = await nativeSampler({ source: source.replace(publisher, '(A.antiX).toFixed(1).concat("%")') });
  assert.deepEqual(equivalent(scene), reading);
  const crlfSource = source.replace(/\r?\n/g, '\r\n');
  assert.equal(sourceTextDigest(crlfSource), sourceTextDigest(source), 'valid checkout line endings retain text identity');
  assert.notEqual(sourceTextDigest(source.replace(publisher, '"50.0%"')), sourceTextDigest(source),
    'changed source text does not inherit the identity');
  const crlf = await nativeSampler({ source: crlfSource });
  assert.deepEqual(crlf(scene), reading, 'complete authored runtime admits equivalent CRLF source');
  assert.throws(() => compareGeometry(scene, reading, views.northLow, {
    altDeg: scene.sun.altDeg, azDeg: (scene.sun.azDeg + 180) % 360
  }), /antisolar altitude must negate/);

  const witness = { ...scene, sun: { altDeg: 10, azDeg: 180 } };
  const result = compareGeometry(witness, sample(witness), views.northLow);
  const requirePaddingFrame = result => {
    assert.ok(Math.abs(result.physicalPadding.x - 161.5) < 1e-9, 'physical x belongs to the same padding frame as CSS');
    assert.ok(Math.abs(result.physicalPadding.y - (264 + 264 * Math.tan(20 * Math.PI / 180))) < 1e-9,
      'physical y belongs to the same padding frame as CSS');
  };
  requirePaddingFrame(result);
  assert.throws(() => requirePaddingFrame({ ...result, physicalPadding: result.physicalNominal }), /same padding frame/);
  assert.deepEqual(result.oppositeCorner, { x: 303, y: 356 });
  assert.deepEqual(result.cssApex, { x: 79.458, y: 644.16 });
});
