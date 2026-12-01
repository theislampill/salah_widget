'use strict';

// Read run logs, ask the verdict module for every verdict, and assemble a same-scale
// private contact sheet. This file decides nothing (docs/state-contracts/R003F.md §6).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseArgs} = require('node:util');
const {sourceDigest, mainStepBlendIdentity} = require('./r003f_browser.cjs');
const {sha, candidates} = require('./r003f_variants.cjs');
const {PLANS} = require('./r003f_scenes.cjs');
const L = require('./r003f_log.cjs');
const V = require('./r003f_verdict.cjs');
const reporterSha256 = sourceDigest(module);

const escape = text => String(text).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const engines = ['chromium', 'firefox', 'webkit'];

// runs: [{dir, records}]. Records keep their own fields; the run index is added beside them.
const tagged = runs => runs.flatMap(({records}, run) => records.map(record => ({...record, run})));

function summarize(runs, identities = {}) {
  const decision = V.decide(V.filed(identities), tagged(runs));
  return {...decision, reporterSha256};
}

// Owner strips: for each scene, engine and DPR, the refined repeat-0 capture of every
// candidate that shares the B0 pairing, REF, and a +20° physical control whose light the
// verdict module accepts. Missing entries keep the strip incomplete.
function ownerStrips(runs) {
  const folded = V.fold(tagged(runs));
  const strips = [];
  const specs = [
    ...PLANS['d-all'].map(scene => ({scene, protocol: 'stills', dprs: [1, 2]})),
    ...PLANS.owner.map(scene => ({scene, protocol: 'stills', dprs: [1, 2]})),
    ...PLANS['leg-weather'].map(scene => ({scene, protocol: 'stills', dprs: [1]})),
    ...PLANS.tr1.map(scene => ({scene, protocol: 'tr1', dprs: [1]}))
  ];
  const stillPlans = {stills: ['d-all', 'owner', 'leg-weather', 'leg-half-full', 'leg-crescent'], tr1: ['tr1']};
  const metricsOf = (cell, arm, engine, dpr, protocol, plans = stillPlans[protocol]) => [...folded.values()]
    .filter(run => run.usable && plans.includes(run.request.plan) && run.scope.engine === engine && run.scope.dpr === dpr &&
      run.scope.tier === 'refined' && !run.request.control && (run.request.style ?? 'shipped') === 'shipped')
    .flatMap(run => run.obs.filter(o => o.predicate === 'metrics' && o.cell === cell && o.arm === arm && o.repeat === 0 && o.admitted)
      .map(o => ({...o, runRecord: run})));
  const seen = new Set();
  for (const {scene, protocol, dprs} of specs) {
    for (const engine of engines) for (const dpr of dprs) {
      const id = JSON.stringify([scene.id, protocol, engine, dpr]);
      if (seen.has(id)) continue;
      seen.add(id);
      const options = candidates.map(arm => metricsOf(scene.id, arm, engine, dpr, protocol));
      const matches = (base, other) => base.run === other.run && base.identities.reference === other.identities.reference &&
        base.identities.mask === other.identities.mask && base.pixelSha256 === other.identities.pairedB0;
      const sets = options[0].map(base => [base, ...options.slice(1).map(list => list.find(o => matches(base, o)))]);
      const best = sets.sort((a, b) => b.filter(Boolean).length - a.filter(Boolean).length)[0] ?? [];
      const base = best[0];
      const run = base?.runRecord;
      const reference = base && [...run.views.values()].find(v => v.cell === scene.id && v.role === 'REF' && v.frameOk &&
        v.pixelSha256 === base.identities.reference);
      const physicalId = scene.owner ? 'owner-alt20' : `physical-${protocol}-${scene.id}`;
      const physical = metricsOf(physicalId, 'B0', engine, dpr, protocol, [scene.owner ? 'owner-physical-control' : 'physical'])
        .filter(o => o.runRecord.scope.version === run?.scope.version);
      const physicalControls = physical.map(o => {
        const light = o.runRecord.obs.find(x => x.predicate === 'light' && x.cell === physicalId && x.arm === 'B0' && x.repeat === 0)?.value ?? {};
        return {run: o.run, cell: physicalId, pixelSha256: o.pixelSha256, mode: light.displayMode ?? null, eligible: light.eligible ?? null,
          moonlightOpacity: light.moonlightOpacity ?? null, cssBeam: light.cssBeam ?? null,
          verdict: V.OUTCOME.physicalControl({mode: light.displayMode, eligible: light.eligible, moonlightOpacity: light.moonlightOpacity},
            scene.owner)};
      });
      const plus20 = physical[physicalControls.findIndex(c => c.verdict === 'PASS')];
      const entry = (label, o) => ({label, sample: o ? {run: o.run, cell: o.cell, file: o.file, pixelSha256: o.pixelSha256,
        version: (o.runRecord ?? run)?.scope.version ?? null} : null});
      const entries = [...candidates.map((arm, i) => entry(arm, best[i])),
        entry('REF', reference ? {run: base.run, cell: scene.id, file: reference.file, pixelSha256: reference.pixelSha256} : null),
        entry('+20° physical', plus20)];
      strips.push({cell: scene.id, phase: scene.f, sense: scene.wax, altitude: scene.alt, engine, dpr,
        missing: entries.filter(e => !e.sample).map(e => e.label), physicalControls, entries});
    }
  }
  return strips;
}

function sheet(runs, strips, out) {
  const images = path.join(out, 'images');
  fs.mkdirSync(images);
  const stored = new Set(), verified = new Map();
  const card = (file, expected, caption) => {
    if (!verified.has(file)) {
      const bytes = fs.readFileSync(file), digest = sha(bytes);
      assert.equal(digest, expected, 'capture digest mismatch');
      if (!stored.has(digest)) fs.writeFileSync(path.join(images, digest + '.png'), bytes, {flag: 'wx'});
      stored.add(digest);
      verified.set(file, digest);
    }
    assert.equal(verified.get(file), expected, 'capture digest mismatch');
    return {caption, sha256: expected, src: 'images/' + expected + '.png'};
  };
  const render = (card, scale) => `<figure><img width="${325 * scale}" height="${530 * scale}" src="${card.src}"><figcaption>${escape(card.caption)}<br><code>${escape(card.sha256)}</code></figcaption></figure>`;
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>R003F private contact sheet</title>' +
    '<style>body{font:14px system-ui}section{display:flex;gap:12px;overflow-x:auto}figure{margin:0}img{image-rendering:pixelated}figcaption{max-width:325px;overflow-wrap:anywhere}</style>' +
    `<h1>${strips.some(s => s.missing.length) ? 'Incomplete' : 'Complete'} · R003F owner strips</h1>` +
    strips.filter(strip => strip.entries.some(e => e.sample)).map(strip => {
      const label = `${strip.cell} · ${strip.engine} · DPR ${strip.dpr}`;
      const cards = strip.entries.filter(e => e.sample).map(({label: arm, sample}) =>
        card(path.join(runs[sample.run].dir, sample.cell, sample.file), sample.pixelSha256, `${arm} · ${sample.version}`));
      return `<h2>${escape(label)}</h2><p>${strip.missing.length ? 'Missing ' + escape(strip.missing.join(', ')) : 'All comparators captured'}</p>` +
        [1, 3].map(scale => `<h3>${scale}×</h3><section>${cards.map(c => render(c, scale * strip.dpr)).join('')}</section>`).join('');
    }).join('') + '</html>\n';
}

function main(argv) {
  const {values, positionals} = parseArgs({args: argv, allowPositionals: true,
    options: {out: {type: 'string'}, sheet: {type: 'boolean'}}});
  assert.ok(values.out && positionals.length, '--out <fresh directory> <run directory> ...');
  const runs = positionals.map(dir => ({dir, records: L.read(dir)}));
  const report = summarize(runs, {stepBlend: mainStepBlendIdentity()});
  fs.mkdirSync(values.out);
  if (values.sheet) {
    const strips = ownerStrips(runs);
    report.ownerSheet = {status: strips.some(s => s.missing.length) ? 'INCOMPLETE' : 'COMPLETE',
      strips: strips.map(({entries, ...strip}) => strip)};
    fs.writeFileSync(path.join(values.out, 'private-sheet.html'), sheet(runs, strips, values.out));
  }
  fs.writeFileSync(path.join(values.out, 'comparison.json'), JSON.stringify(report, null, 2) + '\n');
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = {main, summarize, ownerStrips};
