'use strict';
// Experimental policies only; all product files are read-only. The 90-second
// envelope uses the deterministic future capture fractions of this replay, so
// it is a scheduler feasibility experiment, not a production forecasting proof.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {drive}=require('./replay.cjs');
const reference=JSON.parse(fs.readFileSync(path.join(__dirname,'reference-slopes.json'),'utf8'));
const rows=[];
for(const window of reference.windows) {
  assert.ok(Array.isArray(window.fraction)&&window.fraction.length>=7561,'exact-instant fractions and forecast extension required');
  const base={referenceSlopes:window.derivativePerDay,taperScalePerDay:0.01};
  const variants=[
    {name:'baseline-native-direction'},
    {...base,name:'analytic-reference-sign-only'},
    {...base,name:'compact-C1-taper-existing-scheduler',taper:true},
    {...base,name:'compact-C1-taper-capture-quarter',taper:true,captureAnchor:true},
    {...base,name:'compact-C1-taper-90s-envelope',taper:true,envelopeSeconds:90},
    {...base,name:'compact-C1-taper-90s-envelope-inside-band',taper:true,envelopeSeconds:90,preserveOutside:true},
    {...base,name:'coherent-fraction-and-rate-full-lead',referenceFractions:window.fraction},
    {...base,name:'coherent-fraction-and-rate-taper-90s-envelope-inside-band',referenceFractions:window.fraction,taper:true,envelopeSeconds:90,preserveOutside:true}
  ];
  for(const variant of variants) {
    const row=drive({startISO:window.startISO,variant});
    rows.push(row);
    console.log(JSON.stringify({startISO:window.startISO,variant:row.variant,...row.summary,
      submissionSeconds:row.requests.map(r=>r.elapsedMs/1000),
      adoptionSeconds:row.completionEvents.filter(r=>r.adopted).map(r=>r.elapsedMs/1000)}));
  }
}
const control=rows.filter(r=>r.fixture.startISO==='2026-11-18T16:30:00Z');
const baseline=control.find(r=>r.variant==='baseline-native-direction');
const hybrid=control.find(r=>r.variant==='compact-C1-taper-90s-envelope-inside-band');
const project=r=>r.requests.map(({elapsedMs,capturedFraction,sceneFraction,sceneAlpha})=>({elapsedMs,capturedFraction,sceneFraction,sceneAlpha}));
assert.deepEqual(project(hybrid),project(baseline),'hybrid control request times and numeric scene targets must remain identical');
const output={evidenceClass:'Node VM scheduling feasibility; analytic direction/taper evaluated at each exact 250ms instant; geometry source is stated per row (minute-held native or exact-instant independent model); zero-filled fake worker responses; no browser or real refinement execution',
  taper:'h(x)=1.5*x-0.5*x^3 for |x|<1, sign(x) otherwise; x=f_prime_reference/(0.01/day); alpha_render=alpha_capture−(2B/Dmax)*(1−1e−9)*h(x); capture fraction source is stated per row',
  envelope:'Deterministic future replay capture fractions over [now,now+90sec], including every minute boundary for native-held rows or every250ms for independent-model rows; request if any exceeds original absolute .0416px bound. One current pending job coalesced by existing matches; completion guard unchanged. The 90-second lookahead with 70-second fake jobs gives a nominal 20-second reserve, not a general timing guarantee; polling, geometry evolution, delivery, and forecast-error bounds remain unqualified.',
  explicitLimits:['The slope scale0.01/day is an experimental design parameter.','The 90sec envelope is derived from known replay inputs, not a certified production ephemeris bound.','A job taking longer than forecast validity still must be rejected by the existing absolute matches guard.','The half-amplitude experiments in replay.json are separate widened-scope controls.','The hybrid selects by the current taper signal, and all measured windows stay within or outside its support. Taper support-boundary crossings and record-policy handoff are untested.','Refined-gap-after-first is vacuous if adopted=0; those rows never reached refined.'],
  normalControlExactNumericSceneSequence: true,
  rows};
fs.writeFileSync(path.join(__dirname,'cache-policy.json'),JSON.stringify(output,null,2)+'\n');
