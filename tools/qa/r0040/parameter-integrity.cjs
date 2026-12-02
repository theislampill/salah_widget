'use strict';
// Arithmetic and custody checks only. No physical or perceptual qualification.
const crypto = require('node:crypto');
const allowed = ['physicalAlpha', 'gain', 'alphaCap', 'widthFactor', 'strokeRescale', 'sunKernel', 'moonKernel', 'sigmaPerM', 'pathM'];
function gainReport(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('invalid gain input');
  if (Object.keys(input).some(key => !allowed.includes(key))) throw Error('undeclared gain input');
  if (allowed.some(key => !Object.hasOwn(input, key) || !Number.isFinite(input[key]))) throw Error('invalid number');
  const {physicalAlpha, gain, alphaCap, widthFactor, strokeRescale, sunKernel, moonKernel, sigmaPerM, pathM} = input;
  if (physicalAlpha < 0 || physicalAlpha > 1 || gain <= 0 || alphaCap < 0 || alphaCap > 1 || sigmaPerM < 0 || pathM < 0)
    throw Error('invalid parameter range');
  if (widthFactor !== 1 || strokeRescale !== 1 || sunKernel !== 0 || moonKernel !== 0)
    throw Error('unsupported enhancement: width, rescale or invented light');
  const preCapAlpha = physicalAlpha * gain;
  const displayAlpha = Math.min(alphaCap, preCapAlpha);
  const postCapEffectiveGain = physicalAlpha === 0 ? null : displayAlpha / physicalAlpha;
  const equal = postCapEffectiveGain === null ? null : Math.abs(postCapEffectiveGain - gain) <= 1e-10;
  return {preCapGain: gain, preCapAlpha, displayAlpha, postCapEffectiveGain,
    extinctionAlpha: -Math.expm1(-sigmaPerM * pathM), extinctionGain: 1,
    literalPostCapEqualsDeclaredGain: equal, ownerDecisionNeeded: equal === false ? 'C1 gain semantics' : null,
    scope: 'arithmetic-only; no renderer, empirical calibration, native capture or owner acceptance'};
}
function validateLedger(ledger, source) {
  if (ledger?.schema !== 'r0040-parameter-ledger-v1' || !Array.isArray(ledger.entries) || ledger.entries.length !== 40)
    throw Error('ledger must contain exactly forty filed rows');
  const hash = crypto.createHash('sha256').update(source).digest('hex');
  if (ledger.currentMain?.sourceSha256 !== hash) throw Error('current source hash does not match ledger');
  const fs=require('node:fs'),path=require('node:path');
  const body=fs.readFileSync(path.resolve(__dirname,'../../../docs/state-contracts/evidence/R0040/round8/issue-body-source.md'));
  if(crypto.createHash('sha256').update(body).digest('hex')!=='2bbc299e7154cf3dea755a266510fbae7e6ee1b37e91507edcd8b1880cdc167e')
    throw Error('filed table body identity changed; explicit reconciliation required');
  const section=body.toString('utf8').split('### D.3 Parameter integrity')[1]?.split('### D.4')[0];
  const filed=section?.split('\n').filter(line=>line.startsWith('|')).slice(2);
  if(filed?.length!==40||crypto.createHash('sha256').update(filed.join('\n')+'\n').digest('hex')!==ledger.filedTableSha256)
    throw Error('filed table hash differs from the pinned issue body');
  const fields=['parameter','filedValue','unit','filedDerivation','filedClass','owner'];
  const ids = new Set();
  for (const [index, row] of ledger.entries.entries()) {
    if (ids.has(row.id)) throw Error('duplicate parameter row');
    ids.add(row.id);
    if (row.id !== 'R40-PARAM-' + String(index + 1).padStart(2, '0')) throw Error('parameter order differs from filed table');
    for (const key of ['parameter', 'filedValue', 'unit', 'filedDerivation', 'filedClass', 'owner', 'currentValue', 'currentEvidence', 'limitation'])
      if (typeof row[key] !== 'string' || !row[key].trim()) throw Error('incomplete parameter field: ' + key);
    if (!['retained-in-part', 'superseded-by-recorded-gate', 'research-only-absent', 'excluded-research-effect'].includes(row.currentDisposition))
      throw Error('unsupported current disposition');
    const values=filed[index].slice(1,-1).split('|').map(s=>s.trim());
    if(values.length!==fields.length||fields.some((key,i)=>row[key]!==values[i]))
      throw Error('filed table tuple changed at '+row.id);
  }
  return {status: 'PASS_LEDGER_COVERAGE_ONLY', rows: 40, sourceSha256: hash, prototypeQualified: false,
    remaining: ['source inventory of each future candidate', 'physical derivations and raster controls', 'C1 owner semantics', 'native and human qualification']};
}
if (require.main === module) {
  const fs = require('node:fs'), path = require('node:path');
  const root = path.resolve(__dirname, '../../..');
  const ledger = JSON.parse(fs.readFileSync(path.join(__dirname, 'parameter-ledger.json'), 'utf8'));
  const {execFileSync} = require('node:child_process');
  const source = execFileSync('git', ['show', '7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3:src/native/index.html'], {cwd: root});
  process.stdout.write(JSON.stringify(validateLedger(ledger, source), null, 2) + '\n');
}
module.exports = {gainReport, validateLedger};
