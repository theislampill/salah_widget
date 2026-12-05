// Research-only recovery validation against the unchanged independent Python.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {phaseMeeusAtUtcMs} from './meeus-analytic.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const meta=JSON.parse(fs.readFileSync(path.join(here,'independent-comparison.json')));
const raw=zlib.gunzipSync(fs.readFileSync(path.join(here,meta.hourlyGrid.filename)));
const hourly={samples:meta.hourlyGrid.rows,maxFractionDifference:0,maxRateDifferencePerDay:0,maxSecondDifferencePerDay2:0};
function measure(out,ms,f,r,dd){const s=phaseMeeusAtUtcMs(ms);out.maxFractionDifference=Math.max(out.maxFractionDifference,Math.abs(s.fraction-f));out.maxRateDifferencePerDay=Math.max(out.maxRateDifferencePerDay,Math.abs(s.ratePerDay-r));out.maxSecondDifferencePerDay2=Math.max(out.maxSecondDifferencePerDay2,Math.abs(s.secondPerDay2-dd));}
for(let i=0;i<hourly.samples;i++){const o=i*7*8;measure(hourly,raw.readDoubleLE(o),raw.readDoubleLE(o+32),raw.readDoubleLE(o+40),raw.readDoubleLE(o+48));}
const points=JSON.parse(fs.readFileSync(path.join(here,'meeus-python-checkpoints.json'))).checkpoints;
const fractional={samples:points.length,maxFractionDifference:0,maxRateDifferencePerDay:0,maxSecondDifferencePerDay2:0};
for(const p of points)measure(fractional,p.utcMs,p.fraction,p.ratePerDay,p.secondPerDay2);
assert.ok(hourly.maxFractionDifference<1e-11&&hourly.maxRateDifferencePerDay<1e-11&&hourly.maxSecondDifferencePerDay2<1e-11);
assert.ok(fractional.maxFractionDifference<1e-11&&fractional.maxRateDifferencePerDay<1e-11&&fractional.maxSecondDifferencePerDay2<1e-11);
const files=['meeus-analytic.mjs','meeus-coefficients.mjs','meeus-coefficients.bin','independent-comparison.json','meeus-python-checkpoints.json'];
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(here,f))).digest('hex');
assert.equal(hash('meeus-coefficients.bin'),'a69844e643784555373ee03f58bb6061180a1d4f3366b278ee14d980e8a967fa');
const result={scope:'Research JS recovery port of unchanged Python independent model, not a production integration',hourly,fractional,coefficientIdentity:'bit-identical packed decoded coefficients to original research binary',sourceHashes:Object.fromEntries(files.map(f=>[f,hash(f)])),node:process.version};
fs.writeFileSync(path.join(here,'meeus-port-validation.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
